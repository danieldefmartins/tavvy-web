/**
 * Ordering from the table. Guests get here from the code on their table: /place/<id>/order?table=5.
 * Choose dishes, look at the order, send it. The restaurant sees it on /place/<id>/dashboard and moves it along;
 * this page follows it. No payment here: guests pay the restaurant.
 */
import React, { useState, useEffect, useCallback, useRef } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoAdd, IoCheckmark, IoQrCodeOutline, IoRemove } from 'react-icons/io5';
import AppLayout from '../../../components/AppLayout';
import DemoBanner from '../../../components/demo/DemoBanner';
import StepForm from '../../../components/StepForm';
import ToolHeader from '../../../components/ToolHeader';
import { canGoBackInApp } from '../../../hooks/useAppNavigationHistory';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
import { DEMO_GUIDE, DEMO_HOME, DEMO_ORDER_KEY, isDemoRestaurant, recordDemoEvent } from '../../../lib/demoRestaurant';
import { isStockPhoto } from '../../../lib/dishIllustration';
import { GuestDish as MenuItem, GuestSection, inPeriod, loadGuestMenu, money, periodsOf } from '../../../lib/guestMenu';
import { getOrder, getOrderingContext, orderEstimate, OrderingContext, orderRequestKey, parseTableQR, submitOrder } from '../../../lib/orderService';
import { supabase } from '../../../lib/supabaseClient';

type CartItem = { menuItem: MenuItem; quantity: number; notes: string };
type Order = { id: string; order_number: string; status: string; created_at: string; total: number; table_number?: string; cancel_reason?: string | null };
type StatusUpdate = { status: string; timestamp: string };

const ORDER_STATUSES = ['pending', 'confirmed', 'preparing', 'ready', 'served'];
const STATUS_LABELS: Record<string, string> = { pending: 'Sent', confirmed: 'Accepted', preparing: 'Cooking', ready: 'Ready', served: 'Served' };

/** Plain words for what the server says. Sending again is safe: the same order has the same key, so it is never saved twice. */
function orderProblem(error: unknown): string {
  const text = error instanceof Error ? error.message : '';
  if (/menu or tax changed/i.test(text)) return 'A price changed. Check the prices again before you send it.';
  if (/dish is unavailable/i.test(text)) return 'One of your dishes is not available now. Check the prices again.';
  if (/table (QR|number)|active table/i.test(text) && !/^Type|^We do/.test(text)) return 'We do not know that table. Check the number, or ask the staff.';
  if (/^(Type|We do not|This restaurant is not taking|Choose between|Use 1|Shorten|Sign in|Ordering is not)/.test(text)) return text;
  return 'We are not sure your order was sent. Try again. It will not be sent twice.';
}

export default function OrderPage() {
  const copy = useReleaseCopy(), router = useRouter(), locale = router.locale || 'en';
  const { id, table } = router.query;
  const isDemo = isDemoRestaurant(id);
  const placeHref = isDemo ? DEMO_HOME : `/app/place/${id}`;
  const [tableNumber, setTableNumber] = useState('');
  useEffect(() => { if (typeof table === 'string') setTableNumber(table); }, [table]);
  const [orderingContext, setOrderingContext] = useState<OrderingContext | null>(null);
  const [orderError, setOrderError] = useState('');
  const [signedIn, setSignedIn] = useState(false);
  const requestRef = useRef<{ fingerprint: string; key: string } | null>(null);
  const postingRef = useRef(false);

  // Menu state
  const [placeName, setPlaceName] = useState('');
  const [categories, setCategories] = useState<GuestSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [activePeriod, setActivePeriod] = useState('');

  // Cart state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartHydrated,setCartHydrated]=useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [specialRequests, setSpecialRequests] = useState('');
  const [customerName, setCustomerName] = useState('');

  // Order state
  const [placingOrder, setPlacingOrder] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  const [statusHistory, setStatusHistory] = useState<StatusUpdate[]>([]);
  const [orderView, setOrderView] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false), [scanNote, setScanNote] = useState(''), [canScan, setCanScan] = useState(false);
  // Phones that cannot read codes from the camera only get the table number box.
  useEffect(() => { setCanScan('BarcodeDetector' in window && !!navigator.mediaDevices); }, []);
  const [showQrScan, setShowQrScan] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Realtime subscription ref
  const subscriptionRef = useRef<any>(null);

  // ─── Load Menu ──────────────────────────────────────────────────────────────

  useEffect(() => {
    if (id) loadMenu(id as string);
  }, [id]);

  const loadMenu = async (placeId: string) => {
    setLoading(true);setLoadFailed(false);setCartHydrated(false);setCart([]);setOrderError('');
    if (isDemoRestaurant(placeId)) {
      const demo = await loadGuestMenu(placeId);
      setPlaceName(demo.placeName); setCategories(demo.sections); setOrderingContext({enabled:true,configured:true,ready:true,tableValid:true,tableNumber:'7',taxBasisPoints:0}); setLoading(false); return;
    }
    try {
      const { data: { user } } = await supabase.auth.getUser(); setSignedIn(!!user);
      // Existing order tracking remains available even when new ordering is paused.
      try { const orderId=sessionStorage.getItem(`tavvy:active-order:${placeId}`);if(orderId&&user){const savedOrder=await getOrder(orderId);setOrder(savedOrder);setOrderView(true);subscribeToOrder(savedOrder.id)} } catch {}
      const context = await getOrderingContext(placeId, typeof table === 'string' ? table : undefined); setOrderingContext(context);
      // Only dishes from the restaurant's own menu, with a price, can be ordered.
      const guest = await loadGuestMenu(placeId); setPlaceName(guest.placeName);
      const itemsData = guest.ours ? [] : guest.sections.flatMap(section => section.items).filter(item => item.price !== null);
      if (itemsData.length) {
        setCategories(guest.sections.map(section => ({ ...section, items: section.items.filter(item => item.price !== null) })));
        try {
          const saved = JSON.parse(sessionStorage.getItem(`tavvy:order-cart:${placeId}`) || 'null');
          if (Array.isArray(saved?.cart)) setCart(saved.cart.flatMap((line:any) => { const item=(itemsData||[]).find((row:any)=>row.id===line.menuItem?.id); return item ? [{ menuItem:item,quantity:Math.min(20,Math.max(1,Number(line.quantity)||1)),notes:String(line.notes||'').slice(0,500) }] : []; }));
          if (saved?.specialRequests) setSpecialRequests(String(saved.specialRequests).slice(0,1000));
          if(saved?.tableNumber && !table)setTableNumber(String(saved.tableNumber).slice(0,32));
          if(saved?.customerName)setCustomerName(String(saved.customerName).slice(0,80));
        } catch {}
        setCartHydrated(true);

      }
    } catch (error) {
      console.error('[OrderPage]', error); setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  };

  // ─── Cart Operations ────────────────────────────────────────────────────────

  const addToCart = useCallback((item: MenuItem) => {
    setCart(prev => {
      const existing = prev.find(ci => ci.menuItem.id === item.id);
      if (existing) {
        return prev.map(ci =>
          ci.menuItem.id === item.id
            ? { ...ci, quantity: Math.min(20,ci.quantity + 1) }
            : ci
        );
      }
      return [...prev, { menuItem: item, quantity: 1, notes: '' }];
    });
  }, []);

  const updateQuantity = useCallback((itemId: string, delta: number) => {
    setCart(prev => {
      const updated = prev.map(ci => {
        if (ci.menuItem.id === itemId) {
          const newQty = Math.min(20,ci.quantity + delta);
          return newQty <= 0 ? null : { ...ci, quantity: newQty };
        }
        return ci;
      }).filter(Boolean) as CartItem[];
      return updated;
    });
  }, []);

  const updateItemNotes = useCallback((itemId: string, notes: string) => {
    setCart(prev =>
      prev.map(ci =>
        ci.menuItem.id === itemId ? { ...ci, notes } : ci
      )
    );
  }, []);

  const estimate = orderEstimate(cart.map(ci => ({ price:ci.menuItem.price,quantity:ci.quantity })), orderingContext?.taxBasisPoints ?? null);
  const cartTotal = estimate.subtotal;
  const cartCount = cart.reduce((sum, ci) => sum + ci.quantity, 0);
  const taxAmount = estimate.tax ?? 0;
  const orderTotal = estimate.total ?? cartTotal;
  useEffect(() => { if (cartHydrated && !isDemo && id && !loading) { try { sessionStorage.setItem(`tavvy:order-cart:${id}`,JSON.stringify({cart,specialRequests,tableNumber,customerName})); } catch {} } }, [cart,specialRequests,tableNumber,customerName,cartHydrated,id,isDemo,loading]);

  // ─── QR Scan Verification ───────────────────────────────────────────────────

  const stopCamera = () => {
    if (videoRef.current?.srcObject) {
      const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
      tracks.forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
  };

  useEffect(() => {
    if (!showQrScan) return;
    setScanNote('');

    let scanning = true, camera: MediaStream | null = null;
    const startCamera = async () => {
      try {
        const stream = camera = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' }
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        // The camera can start after the guest has closed the scanner. Turn it off again.
        if (!scanning) { stream.getTracks().forEach(track => track.stop()); return; }

        // Simple QR detection via canvas polling
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');

        const checkQR = () => {
          if (!scanning || !videoRef.current || !ctx) return;
          canvas.width = videoRef.current.videoWidth;
          canvas.height = videoRef.current.videoHeight;
          if (canvas.width === 0) { requestAnimationFrame(checkQR); return; }

          ctx.drawImage(videoRef.current, 0, 0);

          // Use BarcodeDetector API if available (Chrome, Safari)
          if ('BarcodeDetector' in window) {
            const detector = new (window as any).BarcodeDetector({ formats: ['qr_code'] });
            detector.detect(canvas).then((codes: any[]) => {
              if (codes.length > 0) {
                const url = codes[0].rawValue;
                // Verify it contains our place ID or table route
                const scannedTable = parseTableQR(url, String(id));
                if (scannedTable) {
                  setTableNumber(scannedTable);
                  scanning = false;
                  stopCamera();
                  setShowQrScan(false);
                  setOrderError('');
                } else if (scanning) { setScanNote('That code is not for a table here. Try the code on your table.'); requestAnimationFrame(checkQR); }
              } else if (scanning) {
                requestAnimationFrame(checkQR);
              }
            }).catch(() => { if (scanning) requestAnimationFrame(checkQR); });
          } else { setOrderError('We could not use your camera. Type your table number instead.'); setShowQrScan(false); scanning=false;stopCamera(); }

        };

        requestAnimationFrame(checkQR);
      } catch (err) { setShowQrScan(false); setOrderError('We could not use your camera. Type your table number instead.'); }
    };

    startCamera();
    return () => { scanning = false; camera?.getTracks().forEach(track => track.stop()); };
  }, [showQrScan]);

  // ─── Place Order ────────────────────────────────────────────────────────────

  const placeOrder = async () => {
    if (cart.length === 0 || !id || postingRef.current) return;
    postingRef.current=true; setPlacingOrder(true); setOrderError('');
    if (isDemo) {
      recordDemoEvent('orders');
      const demoOrder = { id: 'demo-order', order_number: 'TAVVY-007', status: 'pending', created_at: new Date().toISOString(), total: orderTotal };
      try { localStorage.setItem(DEMO_ORDER_KEY, JSON.stringify({ ...demoOrder, items: cart.map(c => ({ name: c.menuItem.name, quantity: c.quantity, notes: c.notes })), specialRequests, customerName })); } catch {}
      setOrder(demoOrder); setStatusHistory([{ status: 'pending', timestamp: demoOrder.created_at }]);
      setOrderView(true); setCartOpen(false); setCart([]); setSpecialRequests(''); setPlacingOrder(false); postingRef.current=false; return;
    }
    try {
      if (!signedIn) { void router.push(`/app/login?returnUrl=${encodeURIComponent(router.asPath)}`); return; }
      const selectedTable=tableNumber.trim();
      if (!selectedTable) throw new Error('Type your table number first.');
      const context=await getOrderingContext(String(id),selectedTable);setOrderingContext(context);
      if (!context.ready || !context.tableValid) throw new Error(context.ready ? 'We do not know that table. Check the number, or ask the staff.' : 'This restaurant is not taking orders here right now. Please order with the staff.');
      const draft={placeId:String(id),tableNumber:selectedTable,items:cart.map(ci=>({menu_item_id:ci.menuItem.id,quantity:ci.quantity,notes:ci.notes})),notes:specialRequests,customerName,expectedTotal:orderTotal};
      const fingerprint=JSON.stringify(draft);
      if (requestRef.current?.fingerprint!==fingerprint) {
        let saved:any=null;try{saved=JSON.parse(sessionStorage.getItem(`tavvy:order-request:${id}`)||'null')}catch{}
        requestRef.current=saved?.fingerprint===fingerprint?saved:{fingerprint,key:orderRequestKey()};
        try{sessionStorage.setItem(`tavvy:order-request:${id}`,JSON.stringify(requestRef.current))}catch{}
      }
      const orderData=await submitOrder(draft,requestRef.current!.key);
      try{sessionStorage.setItem(`tavvy:active-order:${id}`,orderData.id);sessionStorage.removeItem(`tavvy:order-request:${id}`)}catch{}
      requestRef.current=null;
      // Set order and switch to confirmation view
      setOrder(orderData);
      setStatusHistory([{ status: 'pending', timestamp: orderData.created_at }]);
      setOrderView(true);
      setCartOpen(false);
      setCart([]);
      setSpecialRequests('');

      // Subscribe to realtime updates
      subscribeToOrder(orderData.id);
    } catch (error) {
      console.error('[OrderPage] Error placing order:', error);
      setOrderError(orderProblem(error));
    } finally {
      setPlacingOrder(false);postingRef.current=false;
    }
  };

  // ─── Realtime Subscription ──────────────────────────────────────────────────

  const subscribeToOrder = (orderId: string) => {
    if (subscriptionRef.current) {
      supabase.removeChannel(subscriptionRef.current);
    }

    const channel = supabase
      .channel(`order-${orderId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'orders',
          filter: `id=eq.${orderId}`,
        },
        (payload: any) => {
          const newStatus = payload.new.status;
          setOrder(prev => prev ? { ...prev, status: newStatus, cancel_reason: payload.new.cancel_reason } : prev);
          setStatusHistory(prev => {
            if (prev.find(s => s.status === newStatus)) return prev;
            return [...prev, { status: newStatus, timestamp: new Date().toISOString() }];
          });
        }
      )
      .subscribe();

    subscriptionRef.current = channel;
  };

  // Cleanup subscription on unmount
  useEffect(() => {
    return () => {
      if (subscriptionRef.current) {
        supabase.removeChannel(subscriptionRef.current);
      }
    };
  }, []);

  useEffect(() => { if (isDemo || !order?.id) return; const timer=setInterval(()=>{getOrder(order.id).then(next=>{setOrder(next);setOrderError('');}).catch(()=>setOrderError('We could not check your order. We will keep trying.'));},15000); return ()=>clearInterval(timer); }, [isDemo,order?.id]);

  const periods = periodsOf(categories), sections = categories.filter(section => section.items.length && inPeriod(section, activePeriod));
  const goTo = (open: boolean) => { setCartOpen(open); setOrderError(''); window.scrollTo(0, 0); }, title = order && orderView ? 'Your order' : cartOpen ? 'Your order' : 'Order';
  const back = () => { if (cartOpen) goTo(false); else if (canGoBackInApp()) router.back(); else void router.push(placeHref); };
  const step = order ? ORDER_STATUSES.indexOf(order.status) : -1, table_ = order?.table_number || tableNumber;
  const forget = () => { setOrderView(false); setOrder(null); setOrderError(''); if (subscriptionRef.current) { supabase.removeChannel(subscriptionRef.current); subscriptionRef.current = null; } try { sessionStorage.removeItem(`tavvy:active-order:${id}`); } catch {} };
  const next = () => {
    if (!order) return; const status = ORDER_STATUSES[step + 1];
    setOrder({ ...order, status }); setStatusHistory(prev => [...prev, { status, timestamp: new Date().toISOString() }]);
    try { const stored = JSON.parse(localStorage.getItem(DEMO_ORDER_KEY) || '{}'); localStorage.setItem(DEMO_ORDER_KEY, JSON.stringify({ ...stored, status })); } catch {}
  };
  const amount = (ci: CartItem) => <div className="order-qty"><button type="button" aria-label={`${copy('Remove one')}: ${ci.menuItem.name}`} onClick={() => updateQuantity(ci.menuItem.id, -1)}><IoRemove size={22} aria-hidden /></button><b aria-live="polite">{ci.quantity}</b><button type="button" className="order-add-btn" aria-label={`${copy('Add one')}: ${ci.menuItem.name}`} disabled={ci.quantity >= 20} onClick={() => updateQuantity(ci.menuItem.id, 1)}><IoAdd size={22} aria-hidden /></button></div>;
  const seeMenu = <Link href={isDemo ? placeHref : `/place/${id}/menu`} className="main link">{copy('See the menu')}</Link>, problem = orderError && <p className="note" role="alert">{copy(orderError)}</p>;

  return <AppLayout hideTabBar><Head>{isDemo && <meta name="robots" content="noindex,nofollow" />}<title>{`${placeName ? `Order at ${placeName}` : copy('Order')} | Tavvy`}</title></Head><ToolHeader title={title} onBack={back} />{isDemo && <DemoBanner />}
    <div className="order-page"><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}>{loading ? <section><p className="hint" role="status">{copy('Loading…')}</p></section>
      : orderView && order ? <section className="small"><h1>{copy(isDemo ? 'Your demo order is ready to follow' : order.status === 'cancelled' ? 'The restaurant cancelled your order' : step >= 4 ? 'Enjoy your food' : step > 0 ? 'The restaurant has your order' : 'Your order was sent')}</h1>
          {!isDemo && <p className="lead">{order.status === 'cancelled' ? order.cancel_reason : copy(step > 0 ? 'You pay the restaurant, not Tavvy.' : 'Wait until the restaurant accepts it. If it takes long, tell the staff. You pay the restaurant, not Tavvy.')}</p>}{!isDemo && problem}
          {order.status !== 'cancelled' && <ol className="order-steps">{ORDER_STATUSES.map((status, index) => { const time = statusHistory.find(row => row.status === status)?.timestamp || (index === 0 ? order.created_at : ''); return <li key={status} className={index <= step ? 'past' : ''} aria-current={index === step ? 'step' : undefined}><i>{index <= step && <IoCheckmark size={18} aria-hidden />}</i><b>{copy(STATUS_LABELS[status])}</b>{index <= step && time && <span>{new Date(time).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' })}</span>}</li>; })}</ol>}
          <div className="order-sums">{table_ && <p><span>{copy('Table')}</span><span>{table_}</span></p>}<p><span>{copy('Order number')}</span><span>{order.order_number}</span></p><p className="all"><span>{copy('Total')}</span><span>{money(order.total, locale)}</span></p></div>
          {isDemo && <><p className="hint">{copy('This is a demo. No order or payment is sent.')}</p>{step < ORDER_STATUSES.length - 1 && <button type="button" className="main" onClick={next}>{`${copy('Show next step')}: ${copy(STATUS_LABELS[ORDER_STATUSES[step + 1]])}`}</button>}</>}
          <button type="button" className={isDemo ? 'main soft' : 'main'} onClick={forget}>{copy('Order something else')}</button>{isDemo && <Link className="text skip link" href={DEMO_GUIDE}>{copy('See what the restaurant sees')}</Link>}</section>
      : loadFailed ? <section className="small"><p className="note" role="alert">{copy('This menu could not load. Check your internet and try again.')}</p><button type="button" className="main" onClick={() => void loadMenu(String(id))}>{copy('Try again')}</button></section>
      : !orderingContext?.ready || !categories.some(section => section.items.length) ? <section className="small"><h1>{copy('You cannot order here yet')}</h1><p className="lead">{copy('This restaurant is not taking orders here right now. Please order with the staff.')}</p>{seeMenu}</section>
      : cartOpen ? <section className="small order-cart-drawer"><h1>{copy('Your order')}</h1>
          {!cart.length ? <p className="note">{copy('Your order is empty.')}</p> : cart.map(ci => <div key={ci.menuItem.id} className="order-line"><div className="order-top"><b>{ci.menuItem.name}</b><span>{money((ci.menuItem.price || 0) * ci.quantity, locale)}</span></div>{amount(ci)}<input className="field order-cart-item-notes" aria-label={`${copy('Note')}: ${ci.menuItem.name}`} placeholder={copy('Note, like “no onions”')} maxLength={500} value={ci.notes} onChange={event => updateItemNotes(ci.menuItem.id, event.target.value)} /></div>)}
          {!!cart.length && <>{!isDemo && <><label>{copy('Table number or name')}<input className="field" maxLength={32} value={tableNumber} onChange={event => setTableNumber(event.target.value)} /></label>{canScan && !showQrScan && <button type="button" className="text order-scan" onClick={() => setShowQrScan(true)}><IoQrCodeOutline size={20} aria-hidden />{copy('Scan the code on your table')}</button>}
            {showQrScan && <div className="order-camera"><video ref={videoRef} autoPlay playsInline muted /><p className="hint" role="status">{copy(scanNote || 'Point your camera at the code on your table.')}</p><button type="button" className="text" onClick={() => { setShowQrScan(false); stopCamera(); }}>{copy('Close')}</button></div>}</>}
            <label>{copy('Anything the kitchen should know? (optional)')}<textarea className="field order-special-requests" maxLength={1000} rows={2} value={specialRequests} onChange={event => setSpecialRequests(event.target.value)} /></label>
            <label>{copy('Your name (optional)')}<input className="field order-customer-name" maxLength={80} autoComplete="given-name" value={customerName} onChange={event => setCustomerName(event.target.value)} /></label>
            <div className="order-sums"><p><span>{copy('Food and drinks')}</span><span>{money(cartTotal, locale)}</span></p>{!!taxAmount && <p><span>{copy('Tax')}</span><span>{money(taxAmount, locale)}</span></p>}<p className="all"><span>{copy('Total')}</span><span>{money(orderTotal, locale)}</span></p></div>
            <p className="hint">{copy(isDemo ? 'This is a demo. No order or payment is sent.' : 'You pay the restaurant, not Tavvy.')}</p>
            {orderError && <div className="note" role="alert">{copy(orderError)}{!isDemo && <> <button type="button" className="text" onClick={() => void loadMenu(String(id))}>{copy('Check the prices again')}</button></>}</div>}
            <button type="button" className="main order-place-btn" disabled={placingOrder} onClick={() => void placeOrder()}>{copy(placingOrder ? 'Sending…' : !isDemo && !signedIn ? 'Sign in to send your order' : 'Send my order')}</button></>}
          <button type="button" className={cart.length ? 'text skip' : 'main'} onClick={() => goTo(false)}>{copy('Add more dishes')}</button></section>
      : <section><h1>{placeName}</h1>{tableNumber && <p className="kicker">{`${copy('Table')} ${tableNumber}`}</p>}{problem}
          {periods.length > 1 && <div className="chips" role="group" aria-label={copy('Menu sections')}>{[['', 'All'], ...periods].map(([key, label]) => <button type="button" key={key} className={`chip ${activePeriod === key ? 'on' : ''}`} aria-pressed={activePeriod === key} onClick={() => setActivePeriod(key)}>{copy(label)}</button>)}</div>}
          {sections.map(section => <div key={section.id}><h2>{section.name}</h2>{section.description && <p className="hint">{section.description}</p>}<div className="order-items">{section.items.map(item => { const inCart = cart.find(ci => ci.menuItem.id === item.id), notes = [item.is_popular && copy('Popular'), item.is_new && copy('New'), item.calories && `${item.calories} kcal`].filter(Boolean).join(' · ');
            return <div key={item.id} className="order-item">{item.image_url && !isStockPhoto(item.image_url) && <img src={item.image_url} alt="" loading="lazy" />}<div className="tx"><b>{item.name}</b>{item.description && <small>{item.description}</small>}{notes && <small>{notes}</small>}<div className="order-foot"><span>{money(item.price || 0, locale)}</span>{inCart ? amount(inCart) : <button type="button" className="order-add-btn one" aria-label={`${copy('Add')}: ${item.name}`} onClick={() => addToCart(item)}><IoAdd size={24} aria-hidden /></button>}</div></div></div>; })}</div></div>)}
          {!!cartCount && <button type="button" className="main order-cart-fab" onClick={() => goTo(true)}><span>{copy('See my order')}</span><span>{cartCount} · {money(cartTotal, locale)}</span></button>}</section>}
    </StepForm></div>
    <style jsx global>{`
.order-page .ask section{max-width:1080px}.order-page .ask section.small{max-width:600px}.order-page .ask h1{overflow-wrap:anywhere;margin-bottom:14px}.order-page .ask h2{font-size:22px;margin:30px 0 4px;overflow-wrap:anywhere}.order-page .ask h2+.hint{margin:0 0 12px;line-height:1.4}.order-page .kicker{margin:-6px 0 16px;font-size:17px}
.order-page .link{display:flex;align-items:center;justify-content:center;text-decoration:none}
.order-items{display:grid;gap:10px;margin-top:12px}.order-item{display:flex;align-items:flex-start;gap:14px;padding:14px;border-radius:20px;background:var(--panel)}.order-item img{flex:none;width:72px;height:72px;border-radius:14px;object-fit:cover}.order-item .tx{flex:1;min-width:0;overflow-wrap:anywhere}.order-item b{display:block;font-size:17px;line-height:1.3;font-weight:600}.order-item small{display:block;margin-top:3px;font-size:15px;line-height:1.4;color:var(--muted)}.order-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:4px;font-size:17px;font-weight:600}
.order-page .order-add-btn.one,.order-qty button{flex:none;width:44px;height:44px;padding:0;border:0;border-radius:50%;background:var(--tint);color:var(--link);display:grid;place-items:center;cursor:pointer}.order-qty button:disabled{opacity:.4;cursor:default}.order-qty{flex:none;display:flex;align-items:center;gap:4px}.order-qty b{min-width:28px;text-align:center;font-size:18px}
.order-page .ask .order-cart-fab{position:sticky;bottom:calc(16px + env(safe-area-inset-bottom));z-index:30;display:flex;align-items:center;justify-content:space-between;gap:12px;max-width:600px;margin:24px auto 0;padding:0 20px}
.order-line{display:grid;gap:10px;margin-bottom:12px;padding:16px;border-radius:20px;background:var(--panel)}.order-line .order-qty{justify-self:start}.order-top{display:flex;justify-content:space-between;gap:14px;font-size:17px;line-height:1.35}.order-top b{font-weight:600;min-width:0;overflow-wrap:anywhere}.order-page .order-line .field{background:var(--bg)}.order-page .order-line+label,.order-page .order-line+.order-scan{margin-top:24px}
.order-page .order-scan{display:flex;align-items:center;gap:9px;margin:-8px 0 14px;padding:0;font-size:16px}.order-camera{margin-bottom:18px}.order-camera video{display:block;width:100%;height:280px;border-radius:20px;object-fit:cover;background:#111018}.order-camera .text{padding:0;font-size:16px}
.order-sums{margin-top:18px;padding:8px 18px;border-radius:20px;background:var(--panel)}.order-sums p{display:flex;justify-content:space-between;gap:14px;margin:0;padding:9px 0;font-size:17px;overflow-wrap:anywhere}.order-sums .all{font-weight:700;font-size:19px}
.order-steps{list-style:none;margin:20px 0 0;padding:8px 18px;border-radius:20px;background:var(--panel)}.order-steps li{display:flex;align-items:center;gap:14px;min-height:52px;font-size:17px;color:var(--muted)}.order-steps b{flex:1;font-weight:400}.order-steps .past{color:var(--text)}.order-steps .past b{font-weight:600}.order-steps i{flex:none;width:28px;height:28px;border-radius:50%;background:var(--line);display:grid;place-items:center}.order-steps .past i{background:var(--accent);color:#fff}.order-steps span{font-size:16px;color:var(--muted)}
.order-page a:focus-visible{outline:3px solid var(--link);outline-offset:2px}
@media(min-width:900px){.order-items{grid-template-columns:repeat(2,minmax(0,1fr))}}
    `}</style></AppLayout>;
}
export const getServerSideProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
