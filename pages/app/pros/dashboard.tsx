/** A pro's home: customer requests first, then the few things a pro comes here to change. */
import React, { useCallback, useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoCardOutline, IoChevronBack, IoChevronForward, IoCreateOutline, IoHelpCircleOutline, IoLocationOutline } from 'react-icons/io5';
import AppLayout from '../../../components/AppLayout';
import StepForm from '../../../components/StepForm';
import { useAuth } from '../../../contexts/AuthContext';
import { useProSubscription } from '../../../hooks/useProSubscription';
import { useRoles } from '../../../hooks/useRoles';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
import { supabase } from '../../../lib/supabaseClient';

const PROFILE = ['business_name', 'phone', 'email', 'location', 'description', 'trade_category', 'years_in_business'];
export default function ProDashboardScreen() {
  const copy = useReleaseCopy(), router = useRouter(), auth = useAuth(), { isPro } = useRoles();
  const { subscription, provider, loading, error, isActivePro, isTrialing, isPastDue, initiateCheckout } = useProSubscription();
  const [leads, setLeads] = useState<any[]>([]), [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading'), [open, setOpen] = useState('');
  const [amount, setAmount] = useState(''), [detail, setDetail] = useState(''), [busy, setBusy] = useState(false), [problem, setProblem] = useState(''), [paying, setPaying] = useState(false), [payProblem, setPayProblem] = useState(false);
  const load = useCallback(async () => {
    if (!provider?.id) return; setState('loading');
    const { data, error: failure } = await supabase.from('pro_request_matches').select('*, project_request:project_requests(*)').eq('pro_id', provider.id).order('created_at', { ascending: false });
    if (failure) { console.error('[pro requests]', failure); setState('failed'); return; } setLeads(data || []); setState('ready');
  }, [provider?.id]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (auth.loading) return; if (!auth.user) void router.replace('/app/login?returnUrl=/app/pros/dashboard'); else if (!loading && !provider && !error) void router.replace('/app/pros/register'); }, [auth.loading, auth.user, loading, provider, error, router]);
  const show = (lead: any) => { setProblem(''); setOpen(open === lead.id ? '' : lead.id); setAmount(lead.quote_amount_cents ? String(lead.quote_amount_cents / 100) : ''); setDetail(lead.quote_description || ''); };
  const quote = async (event: React.FormEvent, id: string) => {
    event.preventDefault(); const cents = Math.round(Number(amount) * 100); if (busy || !provider || !Number.isSafeInteger(cents) || cents <= 0 || cents > 2147483647 || !detail.trim()) return;
    setBusy(true); setProblem(''); const now = new Date().toISOString();
    const change = { pro_status: 'quoted', quote_amount_cents: cents, quote_description: detail.trim(), pro_responded_at: now, updated_at: now, quote_valid_until: new Date(Date.now() + 7 * 86400000).toISOString() };
    const { error: failure } = await supabase.from('pro_request_matches').update(change).eq('id', id).eq('pro_id', provider.id).select('id').single();
    setBusy(false); if (failure) { console.error('[pro quote]', failure); setProblem('Your quote was not sent. Please try again.'); return; }
    setLeads(list => list.map(lead => lead.id === id ? { ...lead, ...change } : lead)); setOpen('');
  };
  const subscribe = async () => { setPaying(true); setPayProblem(false); const session = await initiateCheckout(); if (session) { window.location.href = `https://checkout.stripe.com/c/pay/${session}`; return; } setPayProblem(true); setPaying(false); };
  const canQuote = isPro || isActivePro || isTrialing;
  const planButton = <><button type="button" className="main" style={{ marginTop: 0 }} disabled={paying} onClick={() => void subscribe()}>{copy(paying ? 'Loading…' : 'Subscribe for $99 a year')}</button>{payProblem && <p className="note" role="alert">{copy('Payment could not open. Nothing was charged.')}</p>}</>;
  const missing = provider ? PROFILE.filter(key => !String((provider as any)[key] ?? '').trim()).length : 0;
  const date = (value: string) => new Date(value).toLocaleDateString(router.locale, { month: 'short', day: 'numeric' }), money = (cents: number) => new Intl.NumberFormat(router.locale, { style: 'currency', currency: 'USD', maximumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);

  return <AppLayout><Head><title>{provider?.business_name || 'Tavvy Pros'} | Tavvy Pros</title></Head><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}>
    <header><button type="button" className="round" aria-label={copy('Back')} onClick={() => void router.push('/app/pros')}><IoChevronBack size={22} /></button></header>
    <section><h1>{provider?.business_name || copy('Your business')}</h1>
      {error && !provider && <p className="note" role="alert">{copy('Your business could not load.')} <button type="button" className="text" onClick={() => window.location.reload()}>{copy('Try again')}</button></p>}
      {missing > 0 && <Link href="/app/pros/profile" className="kind"><span className="sq"><IoCreateOutline size={22} aria-hidden /></span><span className="tx"><b>{copy('Finish your profile')}</b><small>{PROFILE.length - missing} / {PROFILE.length}</small></span><IoChevronForward size={18} aria-hidden /></Link>}
      <h2>{copy('Customer requests')}</h2>
      {provider && state === 'loading' && <p className="hint" role="status">{copy('Loading…')}</p>}
      {state === 'failed' && <p className="note" role="alert">{copy('Requests could not load.')} <button type="button" className="text" onClick={() => void load()}>{copy('Try again')}</button></p>}
      {state === 'ready' && !leads.length && <div className="note" style={{ marginTop: 0 }}><b>{copy('No requests yet')}</b><br /><span className="hint">{copy('They will show up here. A complete profile helps customers choose you.')}</span></div>}
      <div className="list">{leads.map(lead => { const job = lead.project_request || {}, quoted = lead.pro_status === 'quoted'; return <article key={lead.id} className="lead"><button type="button" className="kind" aria-expanded={open === lead.id} onClick={() => show(lead)}><span className="tx"><b>{job.customer_name || copy('Customer')}</b>{open !== lead.id && <small className="two">{job.description}</small>}<small>{[[job.city, job.state].filter(Boolean).join(', '), lead.created_at && date(lead.created_at)].filter(Boolean).join(' · ')}</small></span>{quoted ? <em>{copy('Quote sent')}{lead.quote_amount_cents ? ` · ${money(lead.quote_amount_cents)}` : ''}</em> : <IoChevronForward size={18} aria-hidden />}</button>
        {open === lead.id && <div className="answer"><p>{job.description}</p>{(job.city || job.zip_code) && <p className="hint"><IoLocationOutline size={16} aria-hidden /> {[job.city, job.state, job.zip_code].filter(Boolean).join(', ')}</p>}
          {canQuote ? <form onSubmit={event => void quote(event, lead.id)}><label>{copy('Your price in dollars')}<input className="field" type="number" inputMode="decimal" min="0.01" step="0.01" required value={amount} onChange={event => setAmount(event.target.value)} /></label><label>{copy('What is included?')}<textarea className="field" rows={3} required maxLength={2000} value={detail} onChange={event => setDetail(event.target.value)} /></label>
          {!!problem && <p className="note" role="alert">{copy(problem)}</p>}<button type="submit" className="main" disabled={busy || !(Number(amount) > 0) || !detail.trim()}>{copy(busy ? 'Sending…' : 'Send a quote')}</button></form> : <><p>{copy('Subscribe to send your price.')}</p>{planButton}</>}</div>}</article>; })}</div>
      <h2>{copy('Your business')}</h2><div className="list">
        <Link href="/app/pros/profile" className="row"><span><IoCreateOutline size={20} aria-hidden />{copy('Edit your business')}</span><IoChevronForward size={18} aria-hidden /></Link>
        <Link href="/app/ecard" className="row"><span><IoCardOutline size={20} aria-hidden />{copy('My eCards')}</span><IoChevronForward size={18} aria-hidden /></Link>
        <a href="mailto:support@tavvy.com" className="row"><span><IoHelpCircleOutline size={20} aria-hidden />{copy('Get help')}</span><IoChevronForward size={18} aria-hidden /></a></div>
      {provider && <><h2>{copy('Your plan')}</h2>{subscription ? <div className="row" style={{ cursor: 'default' }}><span>{copy(isActivePro ? 'Active' : isTrialing ? 'Trial' : isPastDue ? 'Payment due' : 'Not active')}</span><span>{subscription.price_per_year ? money(subscription.price_per_year * 100) : ''}{subscription.end_date ? ` · ${date(subscription.end_date)}` : ''}</span></div> : isPro ? <div className="row" style={{ cursor: 'default' }}>{copy('Active')}</div>: planButton}</>}
    </section><style jsx global>{`.ask a.kind,.ask a.row{text-decoration:none;box-sizing:border-box}.ask .lead{background:var(--panel);border-radius:18px;overflow:hidden}.ask .lead em{font-style:normal;font-size:14px;font-weight:600;color:var(--link);text-align:end;max-width:110px}.ask .lead small{overflow-wrap:anywhere}.ask .two{display:-webkit-box!important;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.ask .answer{padding:0 16px 18px}.ask .answer p{font-size:16px;line-height:1.5;white-space:pre-wrap}`}</style>
  </StepForm></AppLayout>;
}
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
