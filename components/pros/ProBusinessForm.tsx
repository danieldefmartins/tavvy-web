/** Joining as a pro and editing the business are the same short form. */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { IoChevronForward, IoLocationOutline } from 'react-icons/io5';
import AppLayout from '../AppLayout';
import StepForm from '../StepForm';
import ServicePicker, { Service } from './ServicePicker';
import { useAuth } from '../../contexts/AuthContext';
import { useCatalogCopy } from '../../hooks/useCatalogCopy';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { FoundAddress, searchArea } from '../../lib/geoSearch';
import { supabase } from '../../lib/supabaseClient';

const DRAFT = '@tavvy_pro_join';
const EMPTY = { trade: '', tradeName: '', tradeId: '', business_name: '', phone: '', email: '', description: '', years: '', license: '', insured: false, radius: '25', specialties: [] as string[], area: null as FoundAddress | null, areaText: '' };

export default function ProBusinessForm({ mode }: { mode: 'join' | 'edit' }) {
  const copy = useReleaseCopy(), word = useCatalogCopy(), router = useRouter(), auth = useAuth(), user = auth.user;
  const [form, setForm] = useState(EMPTY), [step, setStep] = useState<'trade' | 'details'>(mode === 'join' ? 'trade' : 'details'), [providerId, setProviderId] = useState('');
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>(mode === 'join' ? 'ready' : 'loading'), [offers, setOffers] = useState<string[]>([]), [areas, setAreas] = useState<FoundAddress[]>([]);
  const [busy, setBusy] = useState(false), [saved, setSaved] = useState(false), [problem, setProblem] = useState(''), working = useRef(false), restored = useRef(false);
  const update = (change: Partial<typeof EMPTY>) => { setSaved(false); setForm(value => ({ ...value, ...change })); };

  const load = useCallback(async () => {
    if (!user) return; if (mode === 'edit') setState('loading');
    const { data, error } = await supabase.from('pro_providers').select('*').eq('user_id', user.id).limit(1).maybeSingle();
    if (error) { console.error('[pro business]', error); if (mode === 'edit') setState('failed'); return; }
    if (mode === 'join') { if (data) { void router.replace('/app/pros/profile'); return; } setForm(value => ({ ...value, email: value.email || user.email || '', phone: value.phone || user.phone || '' })); return; }
    if (!data) { void router.replace('/app/pros/register'); return; }
    const { data: trade } = data.trade_category ? await supabase.from('service_categories').select('id, name').eq('slug', data.trade_category).maybeSingle() : { data: null };
    setProviderId(data.id); setForm({ trade: data.trade_category || '', tradeName: trade?.name || data.trade_category || '', tradeId: trade?.id || '', business_name: data.business_name || '', phone: data.phone || '', email: data.email || '', description: data.description || '', years: data.years_in_business ? String(data.years_in_business) : '', license: data.license_number || '', insured: !!data.is_insured, radius: String(data.service_radius ?? 25), specialties: Array.isArray(data.specialties) ? data.specialties : [], area: null, areaText: data.location || [data.city, data.state].filter(Boolean).join(', ') });
    setState('ready');
  }, [user, mode, router]);
  useEffect(() => { if (auth.loading) return; if (!user && mode === 'edit') { void router.replace('/app/login?returnUrl=/app/pros/dashboard'); return; } void load();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.loading, user?.id]);
  useEffect(() => { if (mode !== 'join') return; try { const kept = JSON.parse(localStorage.getItem(DRAFT) || 'null'); if (kept?.trade) { setForm(value => ({ ...value, ...kept, email: kept.email || value.email, phone: kept.phone || value.phone })); setStep('details'); } } catch { /* Start fresh. */ } restored.current = true; }, [mode]);
  useEffect(() => { if (mode !== 'join' || !restored.current || !form.trade) return; try { localStorage.setItem(DRAFT, JSON.stringify(form)); } catch { /* A convenience only. */ } }, [form, mode]);
  useEffect(() => {
    if (!form.tradeId) { setOffers([]); return; }
    let active = true;
    supabase.from('service_category_questions').select('options').eq('category_id', form.tradeId).is('parent_question_id', null).limit(1).maybeSingle().then(({ data }) => { let list = data?.options; try { if (typeof list === 'string') list = JSON.parse(list); } catch { list = []; } if (active) setOffers(Array.isArray(list) ? list : []); });
    return () => { active = false; };
  }, [form.tradeId]);
  useEffect(() => {
    if (step !== 'details' || form.areaText.trim().length < 3 || !dirtyArea.current || form.areaText === form.area?.label) { setAreas([]); return; }
    const stop = new AbortController(), timer = setTimeout(() => { searchArea(form.areaText, stop.signal).then(setAreas).catch(() => {}); }, 350);
    return () => { clearTimeout(timer); stop.abort(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.areaText, form.area, step]);
  const dirtyArea = useRef(false);
  const pickTrade = (service: Service) => { update({ trade: service.slug || '', tradeName: service.name, tradeId: service.id, ...(service.slug === form.trade ? {} : { specialties: [] }) }); setStep('details'); window.scrollTo({ top: 0 }); };
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); if (working.current) return;
    if (!user) { void router.push('/app/login?returnUrl=/app/pros/register'); return; }
    working.current = true; setBusy(true); setProblem('');
    const area = form.area, record = { business_name: form.business_name.trim(), trade_category: form.trade || null, phone: form.phone.trim(), email: form.email.trim(), description: form.description.trim(), years_in_business: Number.parseInt(form.years, 10) || null, license_number: form.license.trim() || null, is_insured: form.insured, service_radius: Math.min(500, Math.max(1, Number.parseInt(form.radius, 10) || 25)), specialties: form.specialties, location: form.areaText.trim(), ...(area ? { city: area.city, state: area.state, zip_code: area.zip || null } : {}) };
    const { error } = mode === 'join' ? await supabase.from('pro_providers').insert({ ...record, user_id: user.id, provider_type: 'pro', is_active: true }) : await supabase.from('pro_providers').update({ ...record, updated_at: new Date().toISOString() }).eq('id', providerId).select('id').single();
    working.current = false; setBusy(false);
    if (error) { console.error('[pro business save]', error); setProblem('Your business was not saved. Everything you wrote is still here.'); return; }
    if (mode === 'join') { try { localStorage.removeItem(DRAFT); } catch { /* Saved already. */ } void router.push('/app/pros/dashboard'); } else setSaved(true);
  };
  const back = () => { if (step === 'trade' && mode === 'edit') setStep('details'); else if (step === 'details' && mode === 'join') setStep('trade'); else void router.push(mode === 'join' ? '/app/pros' : '/app/pros/dashboard'); };
  const complete = !!form.business_name.trim() && !!form.phone.trim() && !!form.email.trim() && !!form.areaText.trim() && (mode === 'edit' || (!!form.trade && !!form.area));

  return <AppLayout hideTabBar><Head><title>{copy(mode === 'join' ? 'Join Tavvy Pros' : 'Your business')} | Tavvy Pros</title></Head>
    <StepForm step={step === 'trade' ? 1 : 2} of={mode === 'join' ? 2 : 0} onBack={back} onClose={() => void router.push(mode === 'join' ? '/app/pros' : '/app/pros/dashboard')}>
      {state === 'failed' && <section><div className="note" role="alert">{copy('Your business could not load.')} <button type="button" className="text" onClick={() => void load()}>{copy('Try again')}</button></div></section>}
      {state === 'loading' && <section><p className="hint" role="status">{copy('Loading…')}</p></section>}
      {state === 'ready' && step === 'trade' && <section><h1>{copy('What do you do?')}</h1><ServicePicker value={form.tradeId} onPick={pickTrade} /></section>}
      {state === 'ready' && step === 'details' && <section><h1>{copy('Your business')}</h1><form onSubmit={event => void save(event)}>
        <button type="button" className="row" style={{ marginBottom: 18 }} onClick={() => setStep('trade')}>{form.tradeName ? word(form.tradeName) : copy('What do you do?')}<IoChevronForward size={18} aria-hidden /></button>
        <label>{copy('Business name')}<input className="field" autoComplete="organization" required maxLength={120} value={form.business_name} onChange={event => update({ business_name: event.target.value })} /></label>
        <label>{copy('Phone')}<input className="field" type="tel" autoComplete="tel" required maxLength={40} value={form.phone} onChange={event => update({ phone: event.target.value })} /></label>
        <label>{copy('Email')}<input className="field" type="email" autoComplete="email" required maxLength={200} value={form.email} onChange={event => update({ email: event.target.value })} /></label>
        <label>{copy('Where you work')}<input className="field" autoComplete="off" required placeholder={copy('City or ZIP code')} value={form.areaText} onChange={event => { dirtyArea.current = true; update({ areaText: event.target.value, area: null }); }} /></label>
        {!!areas.length && <div className="list tight" style={{ marginTop: -7 }}>{areas.map(item => <button key={item.label} type="button" className="row" onClick={() => { update({ area: item, areaText: item.label }); setAreas([]); }}><span><IoLocationOutline size={19} aria-hidden />{item.label}</span></button>)}</div>}
        {!!offers.length && <><h2>{copy('What you offer')}</h2><div className="chips">{offers.map(item => { const on = form.specialties.includes(item); return <button key={item} type="button" aria-pressed={on} className={on ? 'chip on' : 'chip'} onClick={() => update({ specialties: on ? form.specialties.filter(x => x !== item) : [...form.specialties, item] })}>{word(item)}</button>; })}</div></>}
        <details open={mode === 'edit'}><summary>{copy('More details (optional)')}</summary>
          <label>{copy('About your business')}<textarea className="field" rows={3} maxLength={2000} value={form.description} onChange={event => update({ description: event.target.value })} /></label>
          <label>{copy('Miles you travel')}<input className="field" type="number" min={1} max={500} inputMode="numeric" value={form.radius} onChange={event => update({ radius: event.target.value })} /></label>
          <label>{copy('Years in business')}<input className="field" type="number" min={0} max={200} inputMode="numeric" value={form.years} onChange={event => update({ years: event.target.value })} /></label>
          <label>{copy('License number')}<input className="field" maxLength={80} value={form.license} onChange={event => update({ license: event.target.value })} /></label>
          <button type="button" role="switch" aria-checked={form.insured} className="switch" onClick={() => update({ insured: !form.insured })}><span><b>{copy('I am insured')}</b></span><i className={form.insured ? 'on' : ''} /></button></details>
        {!!problem && <p className="note" role="alert">{copy(problem)}</p>}
        <button type="submit" className="main" disabled={busy || !complete}>{copy(busy ? 'Saving…' : mode === 'join' ? (user ? 'Join Tavvy Pros' : 'Sign in and join') : saved ? 'Saved' : 'Save')}</button>
        {mode === 'join' && <p className="hint center">{copy('By joining, you agree to the')} <Link href="/terms">{copy('Terms of Service')}</Link> · <Link href="/privacy">{copy('Privacy Policy')}</Link></p>}
      </form></section>}
    </StepForm></AppLayout>;
}
