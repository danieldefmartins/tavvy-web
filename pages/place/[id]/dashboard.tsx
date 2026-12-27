/** Orders from the tables, oldest first. One big button moves an order to its next step. */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import RestaurantOwnerLayout from '../../../components/RestaurantOwnerLayout';
import { useAuth } from '../../../contexts/AuthContext';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
import { getKitchenOrders, NEXT_ORDER_STATUS, OrderStatus, RestaurantOrder, transitionOrder } from '../../../lib/orderService';
import { supabase } from '../../../lib/supabaseClient';

const labels: Record<string, string> = { pending: 'New', confirmed: 'Accepted', preparing: 'Cooking', ready: 'Ready', served: 'Served', cancelled: 'Cancelled' };
const actions: Record<string, string> = { pending: 'Accept', confirmed: 'Start cooking', preparing: 'It is ready', ready: 'It is served' };
export default function OrderDashboard() {
    const router = useRouter(), id = typeof router.query.id === 'string' ? router.query.id : '';
    const copy = useReleaseCopy(), locale = router.locale || 'en', { user } = useAuth(), shown = useRef(0);
    const [orders, setOrders] = useState<RestaurantOrder[]>([]), [error, setError] = useState(''), [loading, setLoading] = useState(true), [busy, setBusy] = useState(''), [history, setHistory] = useState(false), [ticket, setTicket] = useState<RestaurantOrder | null>(null), [cancelling, setCancelling] = useState(''), [reason, setReason] = useState(''), [denied, setDenied] = useState(false);
    const refresh = useCallback(async () => { if (!id)
        return; try {
        const rows = await getKitchenOrders(id);
        setOrders(rows); shown.current = rows.length;
        setError(''); setDenied(false);
    }
    catch (e) {
        // A failed check looks the same as no access. If orders are already on the kitchen screen, a short connection problem must not wipe them.
        const text = e instanceof Error ? e.message : '', out = text.startsWith('Sign in') && !shown.current;
        setError(out ? text : 'Orders could not be loaded. Please retry.'); setDenied(out);
    }
    finally {
        setLoading(false);
    } }, [id]);
    useEffect(() => { shown.current = 0; setOrders([]); setTicket(null); setLoading(true); if (!id)
        return; void refresh(); const channel = supabase.channel(`kitchen-${id}`).on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `place_id=eq.${id}` }, () => void refresh()).subscribe(); const timer = setInterval(refresh, 15000); return () => { clearInterval(timer); void supabase.removeChannel(channel); }; }, [id, user?.id, refresh]);
    const change = async (order: RestaurantOrder, next: OrderStatus, why?: string) => { if (busy) return; setBusy(order.id); try {
        const updated = await transitionOrder(order, next, why);
        setOrders(previous => previous.map(row => row.id === updated.id ? updated : row));
        setCancelling(''); setReason(''); if (next === 'confirmed') setTicket(updated);
        setError('');
    }
    catch (e) {
        await refresh();
        setError(e instanceof Error ? e.message : 'That did not work. Please try again.');
    }
    finally {
        setBusy('');
    } };
    useEffect(() => { if (!ticket) return; const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setTicket(null); }; window.addEventListener('keydown', close); return () => window.removeEventListener('keydown', close); }, [ticket]);
    const money = (value: number) => new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' }).format(value), ended = (status: string) => ['served', 'cancelled'].includes(status);
    const visible = orders.filter(order => history === ended(order.status));
    const when = (value: string) => new Date(value).toLocaleString(locale, history ? { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' } : { hour: 'numeric', minute: '2-digit' });
    return <RestaurantOwnerLayout title={copy('Kitchen orders')} back={`/app/business/${id}`} wide hideTabBar><div className="kitchen"><h1>{copy('Kitchen orders')}</h1>
      {!denied && <div className="chips" role="group" aria-label={copy('Kitchen orders')}><button type="button" className={history ? 'chip' : 'chip on'} aria-pressed={!history} onClick={() => setHistory(false)}>{copy('Now')}</button><button type="button" className={history ? 'chip on' : 'chip'} aria-pressed={history} onClick={() => setHistory(true)}>{copy('Finished')}</button></div>}
      {error && <div className="note" role="alert">{copy(error)} {denied ? <Link className="text" href={`/app/login?returnUrl=${encodeURIComponent(router.asPath)}`}>{copy('Sign in')}</Link> : <button type="button" className="text" onClick={() => void refresh()}>{copy('Try again')}</button>}</div>}
      {loading ? <p className="hint" role="status">{copy('Loading…')}</p> : !denied && !(error && !orders.length) && !visible.length && <><p className="note">{copy(history ? 'No finished orders yet.' : 'No orders right now. New ones show up here by themselves.')}</p>{!history && <Link className="text" href={`/place/${id}/ordering-settings`}>{copy('Table ordering')}</Link>}</>}
      <div className="orders">{visible.map(order => <article key={order.id} className="box"><div className="top"><h2>{copy('Table')} {order.table_number}</h2><b>{copy(labels[order.status])}</b></div><p className="hint">#{order.order_number} · {when(order.created_at)}{order.customer_name ? ` · ${order.customer_name}` : ''}</p>
        <ul>{order.items.map(item => <li key={item.id}><span><b>{item.quantity} × {item.name}</b>{item.notes && <em>{item.notes}</em>}</span><span>{money(item.price * item.quantity)}</span></li>)}</ul>
        {order.notes && <p><b>{copy('Note')}:</b> {order.notes}</p>}{order.cancel_reason && <p><b>{copy('Why it was cancelled')}:</b> {order.cancel_reason}</p>}
        <p className="sum"><b>{money(order.total)}</b><span className="hint">{copy('Tax')} {money(order.tax)}</span></p>
        {NEXT_ORDER_STATUS[order.status] && cancelling !== order.id && <button type="button" className="main" disabled={busy === order.id} onClick={() => void change(order, NEXT_ORDER_STATUS[order.status]!)}>{copy(actions[order.status])}</button>}
        {cancelling === order.id ? <form onSubmit={event => { event.preventDefault(); if (reason.trim()) void change(order, 'cancelled', reason.trim()); }}><label>{copy('Why are you cancelling it?')}<input className="field" autoFocus required maxLength={300} value={reason} onChange={event => setReason(event.target.value)} /></label><button type="submit" className="main" style={{ marginTop: 0 }} disabled={busy === order.id || !reason.trim()}>{copy('Cancel this order')}</button><button type="button" className="text skip" onClick={() => setCancelling('')}>{copy('Keep it')}</button></form>
          : <div className="after"><button type="button" className="text" onClick={() => setTicket(order)}>{copy('Kitchen ticket')}</button>{!ended(order.status) && <button type="button" className="text" disabled={busy === order.id} onClick={() => { setReason(''); setCancelling(order.id); }}>{copy('Cancel order')}</button>}</div>}</article>)}</div>
      {!denied && !!visible.length && <p className="hint">{copy('Guests pay your restaurant. Tavvy does not take the payment.')}</p>}</div>
      {ticket && <div className="over" onClick={() => setTicket(null)}><div className="ticket" role="dialog" aria-modal="true" aria-label={copy('Kitchen ticket')} onClick={event => event.stopPropagation()}><h2>{copy('Table')} {ticket.table_number}</h2><p>#{ticket.order_number}</p>{ticket.items.map(item => <div key={item.id}><b>{item.quantity} × {item.name}</b>{item.notes && <p>{item.notes}</p>}</div>)}{ticket.notes && <p>{ticket.notes}</p>}<button type="button" className="main" autoFocus onClick={() => window.print()}>{copy('Print')}</button><button type="button" className="text skip" onClick={() => setTicket(null)}>{copy('Close')}</button></div></div>}
      <style jsx global>{`.ask .orders{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,310px),1fr));align-items:start;gap:14px;margin:18px 0}.ask .own .orders .box{margin:0}.ask .orders .top{display:flex;align-items:baseline;justify-content:space-between;gap:12px}.ask .orders .top h2{font-size:22px;margin:0 0 2px}.ask .orders .top b{color:var(--link);font-size:16px}.ask .orders ul{list-style:none;margin:0 0 12px;padding:0}.ask .orders li{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-top:1px solid var(--line);font-size:17px;line-height:1.35}.ask .orders li b{font-weight:600}.ask .orders li em{display:block;font-style:normal;font-size:16px;color:var(--muted)}.ask .orders .sum{display:flex;justify-content:space-between;align-items:baseline;margin-top:10px}.ask .orders .sum b{font-size:20px!important}.ask .own .orders .sum .hint{margin:0}.ask .orders .main{margin-top:14px}.ask .orders form{margin-top:14px}.ask .orders .after{display:flex;justify-content:space-between;margin-top:6px}
.ask .over{position:fixed;inset:0;z-index:200;display:grid;place-items:center;padding:20px;background:#0008;overflow:auto}.ask .ticket{width:100%;max-width:400px;padding:24px;border-radius:22px;background:#fff;color:#111;font-size:18px;line-height:1.4}.ask .ticket h2{margin:0;font-size:26px}.ask .ticket>div{margin:14px 0}
@media print{.ask header,.ask .kitchen,.ask .ticket button{display:none!important}.ask,.app-layout{background:#fff!important}.ask .over{position:static;display:block;background:none;padding:0}.ask .ticket{border-radius:0;padding:0}}`}</style>
    </RestaurantOwnerLayout>;
}
export const getServerSideProps = async ({ locale }: { locale?: string }) => ({ props: { ...(await serverSideTranslations(locale || 'en', ['common'])) } });
