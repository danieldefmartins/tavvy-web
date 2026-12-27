/** eCard Pro: what it adds, two prices, one button. Checkout happens on Stripe. */
import React, { useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoCheckmark, IoClose } from 'react-icons/io5';
import AppLayout from '../../../components/AppLayout';
import { useThemeContext } from '../../../contexts/ThemeContext';
import { useAuth } from '../../../contexts/AuthContext';
import { useECardPlan } from '../../../hooks/useECardPlan';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
import { TEMPLATES } from '../../../config/eCardTemplates';
import { fetchMyECardEntitlement } from '../../../lib/ecardEntitlement';
import { supabase } from '../../../lib/supabaseClient';

const EXTRAS = ['Pro designs', 'Photo galleries', 'Embedded videos', 'Contact forms', 'Professional credentials'];
const PRO_DESIGNS = TEMPLATES.filter(template => template.isPremium && !template.id.startsWith('civic')).slice(0, 8);
type Plan = 'annual' | 'monthly';

export default function ECardProPage() {
  const copy = useReleaseCopy(), router = useRouter(), { isDark } = useThemeContext(), { user } = useAuth(), status = useECardPlan();
  const [plan, setPlan] = useState<Plan>('annual'), [busy, setBusy] = useState<'' | 'pay' | 'check'>(''), [note, setNote] = useState(''), [confirmed, setConfirmed] = useState(false);
  const active = confirmed || (!!user && !status.loading && status.isPro);
  const money = (value: number) => new Intl.NumberFormat(router.locale, { style: 'currency', currency: 'USD' }).format(value);
  const signIn = () => void router.push('/app/login?returnUrl=%2Fapp%2Fecard%2Fpremium');

  const pay = async () => {
    if (busy) return;
    if (!user) { signIn(); return; }
    setBusy('pay'); setNote('');
    try {
      const { data, error } = await supabase.functions.invoke('ecard-stripe-create-checkout', { body: { plan_type: plan } });
      if (error || !data?.url) throw error || new Error('No checkout address');
      window.location.href = data.url;
    } catch (failure) { console.error('[ecard checkout]', failure); setNote('Checkout could not open. Nothing was charged. Please try again.'); setBusy(''); }
  };
  const check = async () => {
    if (busy) return;
    if (!user) { signIn(); return; }
    setBusy('check'); setNote('');
    try { if ((await fetchMyECardEntitlement()).is_pro) setConfirmed(true); else setNote('No payment found yet. If you just paid, wait a moment and check again.'); }
    catch (failure) { setNote((failure as Error).message); }
    finally { setBusy(''); }
  };
  const close = () => { if (window.history.length > 1) router.back(); else void router.push('/app/ecard'); };

  return <><Head><title>eCard Pro | Tavvy</title><meta name="robots" content="noindex" /></Head><AppLayout hideTabBar>
    <main className={`pro ${isDark ? 'dark' : ''}`}>
      <button type="button" className="close" aria-label={copy('Close')} onClick={close}><IoClose size={23} /></button>
      <div className="inner">
        <header><h1>{active ? copy('Pro is active') : copy('Make your card stand out')}</h1><p>{copy(active ? 'All designs and extras are ready to use on your cards.' : 'Every design and color, photo galleries, videos, contact forms and credentials.')}</p></header>
        <div className="designs" role="list" aria-label={copy('Pro designs')} tabIndex={0}>{PRO_DESIGNS.map(template => <img key={template.id} role="listitem" src={`/images/ecard-designs/${template.id}--${template.colorSchemes[0].id}.webp`} width={360} height={760} alt={copy(template.name)} loading="lazy" />)}</div>
        <div className="body">
          <ul>{EXTRAS.map(item => <li key={item}><IoCheckmark size={20} aria-hidden />{copy(item)}</li>)}</ul>
          {active ? <button type="button" className="main" onClick={() => void router.push('/app/ecard')}>{copy('My eCards')}</button> : <div>
            <div className="plans" role="radiogroup" aria-label="eCard Pro">
              {([['annual', 'Yearly', copy('{{price}} a year').replace('{{price}}', money(39.99)), copy('{{price}} a month').replace('{{price}}', money(3.33))], ['monthly', 'Monthly', copy('{{price}} a month').replace('{{price}}', money(4.99)), '']] as [Plan, string, string, string][]).map(([id, label, price, detail]) =>
                <button key={id} type="button" role="radio" aria-checked={plan === id} className={plan === id ? 'plan on' : 'plan'} onClick={() => setPlan(id)}><span className="dot" aria-hidden>{plan === id && <IoCheckmark size={15} />}</span><span className="label"><b>{copy(label)}</b>{id === 'annual' && <em>{copy('Save 33%')}</em>}</span><span className="price"><b>{price}</b>{detail && <small>{detail}</small>}</span></button>)}
            </div>
            {!!note && <p className="note" role="alert">{copy(note)}</p>}
            <button type="button" className="main" disabled={!!busy} onClick={() => void pay()}>{copy(busy === 'pay' ? 'Opening secure checkout…' : 'Get Pro')}</button>
            <p className="small">{copy('Renews automatically. Cancel any time.')}</p>
            <button type="button" className="quiet" disabled={!!busy} onClick={() => void check()}>{copy('Already paid? Check again')}</button>
            <p className="small"><a href="/terms">{copy('Terms of Service')}</a> · <a href="/privacy">{copy('Privacy Policy')}</a></p>
          </div>}
        </div>
      </div>
      <style jsx>{`
        .pro{--bg:#f7f7fa;--panel:#fff;--text:#202124;--muted:#596170;--line:#e3dfe9;--accent:#6c2496;--link:#6c2496;position:relative;min-height:100vh;background:var(--bg);color:var(--text);padding:calc(24px + env(safe-area-inset-top)) 0 calc(32px + env(safe-area-inset-bottom))}
        .pro.dark{--bg:#111018;--panel:#1d1a26;--text:#f8fafc;--muted:#bcc5d3;--line:#383344;--accent:#8a3bb8;--link:#d9a8f5}
        .close{position:absolute;top:calc(14px + env(safe-area-inset-top));inset-inline-end:16px;width:44px;height:44px;border:0;border-radius:50%;background:var(--panel);color:var(--text);display:grid;place-items:center;cursor:pointer;z-index:2}
        .inner{max-width:1080px;margin:0 auto}
        header{padding:44px 24px 24px;text-align:center}h1{font-size:clamp(30px,5vw,42px);line-height:1.1;letter-spacing:-.03em;margin:0 0 10px;font-weight:700;text-wrap:balance}header p{margin:0 auto;max-width:34em;font-size:17px;line-height:1.45;color:var(--muted);text-wrap:pretty}
        .designs{display:flex;gap:14px;overflow-x:auto;padding:4px 24px 20px;scrollbar-width:none;scroll-snap-type:x proximity}.designs::-webkit-scrollbar{display:none}.designs img{width:150px;height:auto;flex:none;border-radius:24px;border:4px solid #17151c;scroll-snap-align:center;background:var(--panel)}
        .body{max-width:480px;margin:0 auto;padding:8px 20px 0}
        ul{list-style:none;margin:0 0 24px;padding:0;display:grid;gap:12px}li{display:flex;align-items:center;gap:10px;font-size:17px;line-height:1.3}li :global(svg){color:var(--link);flex:none}
        .plans{display:grid;gap:10px;margin-bottom:16px}.plan{display:flex;align-items:center;gap:12px;width:100%;min-height:72px;padding:12px 18px;border:2px solid var(--line);border-radius:20px;background:var(--panel);color:var(--text);font:inherit;text-align:start;cursor:pointer}.plan.on{border-color:var(--link)}
        .dot{width:24px;height:24px;flex:none;border:2px solid var(--line);border-radius:50%;display:grid;place-items:center;color:#fff}.on .dot{background:var(--accent);border-color:var(--accent)}
        .label{flex:1;min-width:0;display:flex;flex-wrap:wrap;gap:2px 8px;align-items:baseline;font-size:17px}.label em{font-style:normal;font-size:14px;color:var(--link);font-weight:600}.price{text-align:end;font-size:16px;font-variant-numeric:tabular-nums}.price small{display:block;color:var(--muted);font-size:14px;margin-top:2px}
        .main{width:100%;min-height:54px;border:0;border-radius:17px;background:var(--accent);color:#fff;font-family:inherit;font-size:17px;font-weight:700;line-height:1.2;padding:10px 18px;cursor:pointer}.main:disabled{opacity:.6;cursor:default}
        .quiet{display:block;margin:4px auto;min-height:44px;border:0;background:none;color:var(--link);font-family:inherit;font-size:16px;font-weight:600;line-height:1.3;cursor:pointer}.small{margin:10px 0 0;text-align:center;font-size:14px;color:var(--muted)}.small a{color:inherit}.note{margin:0 0 14px;padding:12px 16px;border-radius:16px;background:var(--panel);font-size:16px;line-height:1.4}
        button:focus-visible,a:focus-visible,.designs:focus-visible{outline:3px solid var(--link);outline-offset:3px}
        @media(min-width:760px){.designs img{width:180px}}
      `}</style>
    </main></AppLayout></>;
}

export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
