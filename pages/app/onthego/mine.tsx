/** For food trucks and mobile services: go live, plan stops, fix the details. One thing per screen. */
import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoCalendarOutline, IoChevronForward, IoCreateOutline, IoStorefrontOutline } from 'react-icons/io5';
import AddressPick from '../../../components/AddressPick';
import AppLayout from '../../../components/AppLayout';
import StepForm from '../../../components/StepForm';
import ToolHeader from '../../../components/ToolHeader';
import { useCatalogCopy } from '../../../hooks/useCatalogCopy';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
import { FoundAddress } from '../../../lib/geoSearch';
import { safeBusinessUrl } from '../../../lib/onthego';
import { fetchMobileDetails, MOBILE_PROFILE_FIELDS, saveMobileBusinessProfile } from '../../../lib/onthegoDetails';
import { clockWords, dayWords, localDay, stopTimes, stopWords } from '../../../lib/onthegoWords';
import { OWNER_CATEGORIES, useOnTheGoOwner } from '../../../lib/useOnTheGoOwner';
import { useOnTheGoSchedule } from '../../../lib/useOnTheGoSchedule';

type View = '' | 'live' | 'length' | 'stop' | 'time' | 'edit' | 'new';
const FIRST = ['name', 'service_area', 'phone', 'website', 'description'];
export default function MyMobileBusiness() {
  const copy = useReleaseCopy(), word = useCatalogCopy(), router = useRouter(), locale = router.locale || 'en', owner = useOnTheGoOwner();
  const [view, setView] = useState<View>(''), [spot, setSpot] = useState<FoundAddress | null>(null), [hours, setHours] = useState(4), [note, setNote] = useState(''), [ask, setAsk] = useState(''), [ending, setEnding] = useState(false);
  const [name, setName] = useState(''), [category, setCategory] = useState(''), [area, setArea] = useState(''), [step, setStep] = useState(1), [day, setDay] = useState(localDay(1)), [from, setFrom] = useState('11:00'), [to, setTo] = useState('15:00'), [problem, setProblem] = useState('');
  const schedule = useOnTheGoSchedule(owner.placeId, owner.scheduleVersion), place = owner.places.find(item => item.id === owner.placeId), session = owner.session, live = !!session && owner.confirmed;
  useEffect(() => { setView(''); setSpot(null); setNote(''); setProblem(''); setEnding(false); setAsk(''); }, [owner.placeId, owner.signedIn]);
  useEffect(() => { window.scrollTo(0, 0); }, [view, step]);
  const go = (next: View) => { setProblem(''); setView(next); }, back = () => view === 'length' ? go('live') : view === 'time' ? go('stop') : view === 'new' && step > 1 ? setStep(step - 1) : view ? go('') : !place && step > 1 ? setStep(step - 1) : void router.push('/app/onthego');
  const said = problem || owner.message, trouble = !!said && <p className="note" role="alert">{copy(said)}</p>;
  const where = (address: FoundAddress) => address.place && !address.label.startsWith(address.place) ? `${address.place}, ${address.label}` : address.label;
  const start = async () => { if (spot && await owner.goLive(spot.latitude, spot.longitude, where(spot), hours, note.trim())) go(''); };
  const addStop = async () => { const times = stopTimes(day, from, to); if (!spot || !times) return; if (Date.parse(times.start) <= Date.now()) { setProblem('Pick a time that has not passed yet.'); return; } if (await owner.schedule(spot.place || spot.line1 || spot.city, spot.label, spot.latitude, spot.longitude, times.start, times.end)) go(''); };
  const register = async () => { if (await owner.register(name, category, area)) { setName(''); setCategory(''); setArea(''); setStep(1); go(''); } };
  const adding = view === 'new' || !place;
  const body = owner.busy && !owner.signedIn && !place ? <p className="hint" role="status">{copy('Loading…')}</p>
    : !owner.signedIn ? <><h1>{copy('Tell people where you are today')}</h1><p className="lead">{copy('Food trucks, coffee carts, mobile groomers, mechanics: share your spot and people nearby will find you.')}</p><Link className="main" href={`/app/login?returnUrl=${encodeURIComponent('/app/onthego/mine')}`}>{copy('Sign in')}</Link></>
    : adding ? step === 1 ? <><h1>{copy('What is your business called?')}</h1><input className="field" autoFocus aria-label={copy('Business name')} placeholder={copy('Business name')} maxLength={120} value={name} onChange={event => setName(event.target.value)} /><button type="button" className="main" disabled={!name.trim()} onClick={() => setStep(2)}>{copy('Continue')}</button></>
      : step === 2 ? <><h1>{copy('What do you do?')}</h1><div className="list">{OWNER_CATEGORIES.map(item => <button type="button" key={item} className={`row ${category === item ? 'on' : ''}`} onClick={() => { setCategory(item); setStep(3); }}>{word(item)}<IoChevronForward size={18} aria-hidden /></button>)}</div></>
      : <><h1>{copy('Which area do you cover?')}</h1><input className="field" autoFocus aria-label={copy('Town or neighborhood')} placeholder={copy('Town or neighborhood')} maxLength={160} value={area} onChange={event => setArea(event.target.value)} />{trouble}<button type="button" className="main" disabled={!area.trim() || owner.busy} onClick={() => void register()}>{copy(owner.busy ? 'Saving…' : 'Create my page')}</button></>
    : view === 'live' ? <><h1>{copy('Where are you?')}</h1><AddressPick onPick={address => { setSpot(address); if (session) setNote(session.today_note || ''); go('length'); }} /></>
    : view === 'length' && spot ? <><h1>{copy(live ? 'Move your pin here?' : session ? 'Go live' : 'How long will you be here?')}</h1><p className="lead">{where(spot)}</p>{!session && <div className="chips">{[2, 4, 6, 8].map(value => <button type="button" key={value} className={`chip ${hours === value ? 'on' : ''}`} aria-pressed={hours === value} onClick={() => setHours(value)}>{copy('Until {{time}}').replace('{{time}}', clockWords(Date.now() + value * 3600000, locale))}</button>)}</div>}<label className="gap">{copy('A note for today (optional)')}<input className="field" maxLength={280} placeholder={copy('Two tacos for five dollars until noon')} value={note} onChange={event => setNote(event.target.value)} /></label>{trouble}<button type="button" className="main" disabled={owner.busy} onClick={() => void start()}>{copy(owner.busy ? 'Saving…' : live ? 'Move my pin' : 'Go live')}</button><p className="hint center">{copy('Everyone can see this spot while you are live. You can stop at any time.')}</p></>
    : view === 'stop' ? <><h1>{copy('Where will you be?')}</h1><AddressPick onPick={address => { setSpot(address); go('time'); }} /></>
    : view === 'time' && spot ? <><h1>{copy('When will you be there?')}</h1><p className="lead">{where(spot)}</p><label>{copy('Day')}<input className="field" type="date" min={localDay()} value={day} onChange={event => setDay(event.target.value)} /></label><div className="pair"><label>{copy('From')}<input className="field" type="time" value={from} onChange={event => setFrom(event.target.value)} /></label><label>{copy('To')}<input className="field" type="time" value={to} onChange={event => setTo(event.target.value)} /></label></div>{trouble}<button type="button" className="main" disabled={owner.busy || !stopTimes(day, from, to)} onClick={() => void addStop()}>{copy(owner.busy ? 'Saving…' : 'Add this stop')}</button></>
    : view === 'edit' ? <Details key={owner.placeId} placeId={owner.placeId} onSaved={() => { void owner.recover(); go(''); }} />
    : <><h1>{place!.name}</h1>
      {live ? <><p className="live"><i aria-hidden="true" />{copy('Live until {{time}}').replace('{{time}}', clockWords(session!.scheduled_end_at, locale))}</p><p className="lead">{session!.session_address}{session!.today_note ? ` · ${session!.today_note}` : ''}</p>
        {ending ? <><p className="note">{copy('Take your pin off the map now?')}</p><div className="chips gap"><button type="button" className="chip on" disabled={owner.busy} onClick={async () => { if (await owner.end()) setEnding(false); }}>{copy('Stop now')}</button><button type="button" className="chip" onClick={() => setEnding(false)}>{copy('Keep going')}</button></div></> : <><button type="button" className="main" onClick={() => go('live')}>{copy('I moved')}</button><button type="button" className="text skip" onClick={() => setEnding(true)}>{copy('I am done for today')}</button></>}</>
        : <button type="button" className="main first" onClick={() => go('live')}>{copy(session ? 'Finish sharing your spot' : 'Go live now')}</button>}
      {trouble}
      <h2>{copy('Coming stops')}</h2>
      {schedule.error && <p className="note" role="alert">{copy('We could not load this. Check your internet and try again.')} <button type="button" className="text" onClick={() => void schedule.refresh()}>{copy('Try again')}</button></p>}
      <div className="list">{schedule.stops.map(stop => <div className="stop" key={stop.id}><p><b>{stop.event_title || stop.location_name}</b><small>{stopWords(stop.scheduled_start, stop.scheduled_end, copy, locale)}</small></p>{ask === stop.id ? <div className="chips"><button type="button" className="chip on" disabled={!!schedule.cancelling} onClick={async () => { if (await schedule.cancel(stop.id)) setAsk(''); }}>{copy('Cancel this stop')}</button><button type="button" className="chip" onClick={() => setAsk('')}>{copy('Keep it')}</button></div> : <button type="button" className="text" onClick={() => setAsk(stop.id)}>{copy('Cancel')}</button>}</div>)}
        <button type="button" className="row" onClick={() => go('stop')}><span><IoCalendarOutline size={20} />{copy('Add a stop')}</span><IoChevronForward size={18} aria-hidden /></button></div>
      {schedule.nextOffset !== null && <button type="button" className="text skip" onClick={() => void schedule.loadMore()}>{copy('Show more')}</button>}
      <h2>{copy('Your page')}</h2><div className="list">
        <button type="button" className="row" disabled={owner.busy} onClick={async () => { const id = await owner.enableDetails(); if (id) void router.push(`/app/place/${id}?mobile=${owner.placeId}`); }}><span><IoStorefrontOutline size={20} />{copy('See it like a customer')}</span><IoChevronForward size={18} aria-hidden /></button>
        <button type="button" className="row" onClick={() => go('edit')}><span><IoCreateOutline size={20} />{copy('Edit the details')}</span><IoChevronForward size={18} aria-hidden /></button></div>
      {owner.places.length > 1 && <><h2>{copy('Your other businesses')}</h2><div className="list">{owner.places.filter(item => item.id !== owner.placeId).map(item => <button type="button" className="row" key={item.id} onClick={() => owner.selectPlace(item.id)}>{item.name}<IoChevronForward size={18} aria-hidden /></button>)}</div></>}
      <button type="button" className="text skip" onClick={() => { setStep(1); go('new'); }}>{copy('Add another business')}</button></>;
  return <AppLayout><Head><title>{`${copy('My mobile business')} | Tavvy`}</title></Head><ToolHeader title="My mobile business" onBack={back} /><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section className="on">{body}</section></StepForm></AppLayout>;
}
function Details({ placeId, onSaved }: { placeId: string; onSaved: () => void }) {
  const copy = useReleaseCopy(), [draft, setDraft] = useState<Record<string, string> | null>(null), [problem, setProblem] = useState(''), [busy, setBusy] = useState(false), [retry, setRetry] = useState(0);
  useEffect(() => { let active = true; setProblem(''); fetchMobileDetails({ tavvyPlaceId: placeId }).then(data => { if (!active) return; if (!data) throw new Error(); setDraft(Object.fromEntries(MOBILE_PROFILE_FIELDS.map(([key]) => [key, String((data.place as any)[key] || '')]))); }).catch(() => { if (active) setProblem('We could not load this. Check your internet and try again.'); }); return () => { active = false; }; }, [placeId, retry]);
  const save = async () => { if (!draft || busy) return; const values = { ...draft }; for (const key of ['website', 'instagram', 'facebook', 'twitter', 'tiktok']) if (values[key]?.trim()) { const url = safeBusinessUrl(values[key]); if (!url) { setProblem('That link does not look right. Check it and try again.'); return; } values[key] = url; } setBusy(true); setProblem(''); try { await saveMobileBusinessProfile(placeId, values); onSaved(); } catch { setProblem('That did not save. Check your internet and try again.'); } finally { setBusy(false); } };
  const field = ([key, label]: readonly [string, string]) => <label key={key}>{copy(label)}{key === 'description' || key === 'hours_display' ? <textarea className="field" rows={3} value={draft![key]} onChange={event => setDraft({ ...draft!, [key]: event.target.value })} /> : <input className="field" type={key === 'email' ? 'email' : key === 'phone' ? 'tel' : 'text'} value={draft![key]} onChange={event => setDraft({ ...draft!, [key]: event.target.value })} />}</label>;
  return <><h1>{copy('Edit the details')}</h1>{draft ? <>{MOBILE_PROFILE_FIELDS.filter(([key]) => FIRST.includes(key)).map(field)}<details><summary>{copy('More details')}</summary>{MOBILE_PROFILE_FIELDS.filter(([key]) => !FIRST.includes(key)).map(field)}</details></> : !problem && <p className="hint">{copy('Loading…')}</p>}{problem && <p className="note" role="alert">{copy(problem)}</p>}{draft ? <button type="button" className="main" disabled={busy || !draft.name?.trim()} onClick={() => void save()}>{copy(busy ? 'Saving…' : 'Save')}</button> : problem && <button type="button" className="main" onClick={() => setRetry(retry + 1)}>{copy('Try again')}</button>}</>;
}
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
