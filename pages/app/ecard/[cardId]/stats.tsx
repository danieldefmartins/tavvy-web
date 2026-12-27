/** Visits and messages for one card: /app/ecard/[cardId]/stats */
import React, { useCallback, useEffect, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { IoChevronBack, IoCreateOutline, IoShareOutline } from 'react-icons/io5';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { useThemeContext } from '../../../../contexts/ThemeContext';
import { useAuth } from '../../../../contexts/AuthContext';
import { useReleaseCopy } from '../../../../hooks/useReleaseCopy';
import { supabase } from '../../../../lib/supabaseClient';
import AppLayout from '../../../../components/AppLayout';
import CardMessages from '../../../../components/ecard/CardMessages';
import ShareCardSheet from '../../../../components/ecard/ShareCardSheet';
import GeoAnalyticsDashboard from '../../../../components/GeoAnalyticsDashboard';

interface Card { id: string; full_name?: string; slug?: string; is_published?: boolean; view_count?: number; tap_count?: number; template_id?: string }
export default function ECardStatsPage() {
  const router = useRouter(), { locale } = router, copy = useReleaseCopy();
  const { isDark } = useThemeContext(), { user, loading: authLoading } = useAuth();
  const [card, setCard] = useState<Card | null>(null), [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading'), [sharing, setSharing] = useState(false);
  const cardId = typeof router.query.cardId === 'string' ? router.query.cardId : '';
  const load = useCallback(async () => {
    if (!user || !cardId) return;
    setState('loading');
    const { data, error } = await supabase.from('digital_cards').select('id, full_name, slug, is_published, view_count, tap_count, template_id').eq('id', cardId).eq('user_id', user.id).maybeSingle();
    setCard(data); setState(error ? 'error' : data ? 'ready' : 'missing');
  }, [user?.id, cardId]);
  useEffect(() => {
    if (!router.isReady || authLoading) return;
    if (!user) { void router.replace(`/app/login?redirect=${encodeURIComponent(router.asPath)}`); return; }
    void load();
  }, [router.isReady, authLoading, user?.id, load]);
  const civic = !!card?.template_id && (card.template_id.startsWith('civic-') || card.template_id === 'politician-generic');
  const number = (value?: number) => new Intl.NumberFormat(locale).format(value || 0), visits = card?.view_count || 0;
  return <><Head><title>{`${copy('Visits and messages')} | Tavvy`}</title></Head>
    <AppLayout hideTabBar><main className={`stats ${isDark ? 'dark' : ''}`}>
      <header><button type="button" className="round" aria-label={copy('Back')} onClick={() => void router.push('/app/ecard', undefined, { locale })}><IoChevronBack size={24} aria-hidden="true"/></button><h1>{card?.full_name || copy('Visits and messages')}</h1>
        {card ? <button type="button" className="round" aria-label={copy('Edit your card')} onClick={() => void router.push(`/app/ecard/${card.id}/edit`, undefined, { locale })}><IoCreateOutline size={22} aria-hidden="true"/></button> : <span className="round" aria-hidden="true"/>}</header>
      {state === 'loading' ? <p role="status" className="plain">{copy('Loading…')}</p>
        : state !== 'ready' || !card ? <div role="alert" className="plain"><p>{copy(state === 'missing' ? 'This card is not in your account.' : 'Your card could not load. Check your connection and try again.')}</p><button type="button" className="share" onClick={() => state === 'missing' ? void router.push('/app/ecard', undefined, { locale }) : void load()}>{copy(state === 'missing' ? 'My eCards' : 'Try again')}</button></div>
        : <><section className="numbers" aria-label={copy('Visits')}>
            <p className="hero"><strong>{number(visits)}</strong><span>{copy(visits === 1 ? 'visit to your card' : 'visits to your card')}</span></p>
            {!!card.tap_count && <p className="also"><strong>{number(card.tap_count)}</strong> {copy(card.tap_count === 1 ? 'endorsement' : 'endorsements')}</p>}
            <p className="fine">{copy(card.is_published ? 'Your own visits are not counted.' : 'Only you can see this card until you publish it.')}</p>
            <button type="button" className="share" onClick={() => card.is_published ? setSharing(true) : void router.push(`/app/ecard/${card.id}/edit`, undefined, { locale })}>{card.is_published && <IoShareOutline size={21} aria-hidden="true"/>}{copy(card.is_published ? 'Share your card' : 'Finish and publish')}</button>
          </section>
          <CardMessages cardId={card.id} isDark={isDark} civic={civic}/>
          {civic && <details className="places"><summary>{copy('Where your support comes from')}</summary><GeoAnalyticsDashboard cardId={card.id} isDark={isDark}/></details>}</>}
      {sharing && card && <ShareCardSheet card={card} isDark={isDark} onClose={() => setSharing(false)}/>}
    </main></AppLayout>
    <style jsx>{`
      .stats{--bg:#f6f5f8;--panel:#fff;--text:#202124;--muted:#5f6673;box-sizing:border-box;min-height:100vh;padding:0 20px 60px;background:var(--bg);color:var(--text)}.dark{--bg:#121017;--panel:#1d1a26;--text:#f5f3f7;--muted:#b8b1c3}
      .stats>:global(*){max-width:640px;margin-left:auto;margin-right:auto}
      header{display:flex;align-items:center;gap:12px;padding:max(14px,env(safe-area-inset-top)) 0 14px}h1{flex:1;margin:0;overflow:hidden;text-align:center;text-overflow:ellipsis;white-space:nowrap;font-size:18px;letter-spacing:-.01em}:global([dir=rtl]) header .round:first-child :global(svg){transform:scaleX(-1)}.round{display:flex;align-items:center;justify-content:center;flex:none;width:46px;height:46px;border:0;border-radius:23px;background:var(--panel);color:inherit;cursor:pointer}span.round{background:none}
      .numbers{margin-bottom:34px;padding:26px 22px 22px;border-radius:28px;background:var(--panel)}.numbers p{margin:0}.hero strong{display:block;font-size:68px;font-weight:300;line-height:1;letter-spacing:-.05em}.hero span{display:block;margin-top:10px;font-size:18px;font-weight:600}.numbers .also{margin-top:6px;font-size:16px;color:var(--muted)}.also strong{color:var(--text)}.numbers .fine{margin:8px 0 20px;color:var(--muted);font-size:15px;line-height:1.45}
      .share{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:54px;border:0;border-radius:17px;background:#6c2496;color:#fff;font:inherit;font-size:17px;font-weight:650;cursor:pointer}.dark .share{background:#8d48b8}
      .plain{padding:40px 0;text-align:center;font-size:17px;line-height:1.5;color:var(--muted)}.places{margin-top:30px}.places summary{min-height:44px;font-size:18px;font-weight:650;cursor:pointer}
    `}</style></>;
}
export const getServerSideProps = async ({ locale }: { locale?: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
