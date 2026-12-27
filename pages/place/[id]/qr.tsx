/** The QR code for a restaurant's menu: print it or save the picture. It opens /menu, which shows whichever menu the owner chose. */
import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import RestaurantOwnerLayout from '../../../components/RestaurantOwnerLayout';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
import { supabase } from '../../../lib/supabaseClient';

export default function QRCodePage() {
  const copy = useReleaseCopy(), router = useRouter(), id = typeof router.query.id === 'string' ? router.query.id : '';
  const [placeName, setPlaceName] = useState(''), [includeLogo, setIncludeLogo] = useState(true), [ready, setReady] = useState(false), [problem, setProblem] = useState('');
  const holder = useRef<HTMLDivElement>(null), code = useRef<any>(null);
  useEffect(() => {
    let live = true; if (!id) return; setPlaceName('');
    supabase.from('places').select('name').eq('id', id).maybeSingle().then(({ data, error }) => { if (error) console.error('[QRPage]', error); if (live && data) setPlaceName(data.name || ''); });
    return () => { live = false; };
  }, [id]);
  useEffect(() => {
    let live = true; if (!id) return; setReady(false);
    import('qr-code-styling').then(({ default: QRCode }) => {
      if (!live || !holder.current) return; holder.current.innerHTML = '';
      code.current = new QRCode({ width: 1000, height: 1000, margin: 40, type: 'svg', data: `https://tavvy.com/place/${id}/menu`, qrOptions: { errorCorrectionLevel: includeLogo ? 'H' : 'M' }, ...(includeLogo ? { image: '/tavvy-logo-dark.png', imageOptions: { imageSize: 0.3, margin: 16, hideBackgroundDots: true } } : {}) });
      code.current.append(holder.current); setReady(true); setProblem('');
    }).catch(error => { console.error('[QRPage]', error); if (live) setProblem('The QR code could not load. Refresh the page.'); });
    return () => { live = false; };
  }, [id, includeLogo]);
  const download = async () => { setProblem(''); try { await code.current.download({ name: `${placeName || 'menu'}-qr-code`, extension: 'png' }); } catch (error) { console.error('[QRPage] Download error:', error); setProblem('The picture was not saved. Please try again.'); } };
  return <RestaurantOwnerLayout title={copy('Menu QR code')} back={`/app/business/${id}`} hideTabBar>
    <h1 className="no-print">{copy('Menu QR code')}</h1><p className="lead no-print">{copy('Print it, so guests can open your menu on their phone.')}</p>
    <div className="sheet"><h2>{placeName}</h2><div className="qr" ref={holder} role="img" aria-label={`${copy('Menu QR code')}: ${placeName}`} /><p>{copy('Scan for the menu')}</p><small><img src="/tavvy-logo-dark.png" alt="Tavvy" />tavvy.com</small></div>
    <div className="no-print"><button type="button" role="switch" aria-checked={includeLogo} className="switch" onClick={() => setIncludeLogo(!includeLogo)}><span><b>{copy('Tavvy logo in the middle')}</b></span><i className={includeLogo ? 'on' : ''} /></button>
      {problem && <p className="note" role="alert">{copy(problem)}</p>}
      <button type="button" className="main" disabled={!ready} onClick={() => window.print()}>{copy('Print')}</button><button type="button" className="main soft" disabled={!ready} onClick={() => void download()}>{copy('Save as a picture')}</button></div>
    <style jsx global>{`.ask .own .sheet{margin:0 0 14px;padding:28px 20px 22px;border-radius:22px;background:#fff;color:#202124;text-align:center}.ask .own .sheet h2{margin:0 0 12px;min-height:32px;font-size:26px;line-height:1.2;letter-spacing:-.02em;overflow-wrap:anywhere}.ask .own .sheet .qr{width:min(100%,320px);aspect-ratio:1;margin:0 auto}.ask .own .sheet .qr svg{display:block;width:100%;height:100%}.ask .own .sheet p{margin:10px 0 0;font-size:20px;font-weight:600}.ask .own .sheet small{display:flex;align-items:center;justify-content:center;gap:8px;margin-top:22px;font-size:15px;color:#596170}.ask .own .sheet small img{height:18px;width:auto}
@media print{.ask header,.ask .no-print{display:none!important}html,body,.ask,.app-layout{background:#fff!important}.ask .own .sheet{border-radius:0}.ask .own .sheet .qr{width:min(100%,360px)}}`}</style>
  </RestaurantOwnerLayout>;
}
export const getServerSideProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
