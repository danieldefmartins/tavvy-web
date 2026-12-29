/** What is on near a place: your location if you share it, or any town you type. */
import React, { useEffect, useRef, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoCalendarOutline, IoLocationOutline, IoNavigateOutline, IoOpenOutline } from 'react-icons/io5';
import AppLayout from '../../components/AppLayout';
import StepForm from '../../components/StepForm';
import ToolHeader from '../../components/ToolHeader';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { eventPrice } from '../../lib/eventDiscovery';
import { getHappeningNowEvents, TavvyEvent } from '../../lib/eventsService';
import { FoundAddress, searchArea } from '../../lib/geoSearch';

type Area = { lat: number; lng: number; name: string };
const AREA = 'tavvy-events-area', TIMES: [string, string][] = [['tonight', 'Tonight'], ['weekend', 'This Weekend'], ['week', 'This Week'], ['all', 'This month']];
const KINDS: [string, string][] = [['concerts', 'Concerts'], ['sports', 'Sports'], ['festivals', 'Festivals'], ['arts', 'Arts']];
export default function HappeningNowPage() {
  const copy = useReleaseCopy(), router = useRouter(), locale = router.locale || 'en';
  const [area, setArea] = useState<Area | null>(null), [asking, setAsking] = useState(false), [ready, setReady] = useState(false), [text, setText] = useState(''), [towns, setTowns] = useState<FoundAddress[]>([]), [refused, setRefused] = useState(false);
  const [time, setTime] = useState('week'), [kind, setKind] = useState(''), [events, setEvents] = useState<TavvyEvent[]>([]), [loading, setLoading] = useState(false), [failed, setFailed] = useState(false), [retry, setRetry] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const choose = (next: Area) => { setArea(next); setAsking(false); setText(''); setTowns([]); try { localStorage.setItem(AREA, JSON.stringify(next)); } catch { /* private window */ } };
  const locate = () => { if (!navigator.geolocation) { setRefused(true); return; } navigator.geolocation.getCurrentPosition(at => { setRefused(false); choose({ lat: at.coords.latitude, lng: at.coords.longitude, name: '' }); }, () => setRefused(true), { timeout: 10000, maximumAge: 600000 }); };
  useEffect(() => { let saved: any = null; try { saved = JSON.parse(localStorage.getItem(AREA) || 'null'); } catch { /* Ask again. */ } if (Number.isFinite(saved?.lat) && Number.isFinite(saved?.lng)) setArea(saved); setReady(true); }, []);
  useEffect(() => {
    if (text.trim().length < 2) { setTowns([]); return; }
    const control = new AbortController(), timer = setTimeout(() => { searchArea(text, control.signal).then(setTowns).catch(() => { if (!control.signal.aborted) setTowns([]); }); }, 300);
    return () => { clearTimeout(timer); control.abort(); };
  }, [text]);
  useEffect(() => {
    if (!area) return; let live = true; setLoading(true); setFailed(false);
    getHappeningNowEvents({ lat: area.lat, lng: area.lng, radiusMiles: 50, timeFilter: time as any }).then(rows => { if (live) setEvents(rows); }).catch(error => { console.error('[events]', error); if (live) { setEvents([]); setFailed(true); } }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [area, time, retry]);
  const kinds = KINDS.filter(([id]) => events.some(event => event.category === id)), shown = events.filter(event => !kind || event.category === kind);
  const when = (value: string, noTime?: boolean) => { const day = new Date(value), now = new Date(), next = new Date(now); next.setDate(now.getDate() + 1); const hour = day.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' }); return `${day.toDateString() === now.toDateString() ? copy('Today') : day.toDateString() === next.toDateString() ? copy('Tomorrow') : day.toLocaleDateString(locale, { weekday: 'short', month: 'short', day: 'numeric' })}${noTime ? '' : `, ${hour}`}`; };
  const picking = ready && (!area || asking);
  return <AppLayout><Head><title>{`${copy('Happening Now')} | Tavvy`}</title><meta name="description" content="Concerts, games, festivals and local events near you." /></Head><ToolHeader title="Happening Now" />
    <StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section className="on">
      {picking ? <><h1>{copy('Where should we look?')}</h1><label className="search"><IoLocationOutline size={20} /><input ref={input} aria-label={copy('Town or ZIP code')} placeholder={copy('Town or ZIP code')} value={text} onChange={event => setText(event.target.value)} /></label>
          {!!towns.length && <div className="list tight">{towns.map(town => <button type="button" className="row" key={town.label} onClick={() => choose({ lat: town.latitude, lng: town.longitude, name: town.city || town.label })}>{town.label}</button>)}</div>}
          <button type="button" className="main" onClick={locate}><IoNavigateOutline size={19} />{copy('Use my location')}</button>{refused && <p className="note" role="alert">{copy('Your browser is not sharing your location. Type a town instead.')}</p>}{area && <button type="button" className="text skip" onClick={() => setAsking(false)}>{copy('Cancel')}</button>}</>
        : area ? <><div className="chips"><button type="button" className="chip" onClick={() => setAsking(true)}><IoLocationOutline size={18} />{area.name || copy('Near you')}</button></div>
          <div className="chips" role="group" aria-label={copy('When')}>{TIMES.map(([id, label]) => <button type="button" key={id} className={`chip ${time === id ? 'on' : ''}`} aria-pressed={time === id} onClick={() => { setTime(id); setKind(''); }}>{copy(label)}</button>)}</div>
          {kinds.length > 1 && <div className="chips" role="group" aria-label={copy('Category')}>{kinds.map(([id, label]) => <button type="button" key={id} className={`chip ${kind === id ? 'on' : ''}`} aria-pressed={kind === id} onClick={() => setKind(kind === id ? '' : id)}>{copy(label)}</button>)}</div>}
          {loading ? <p className="hint" role="status">{copy('Loading…')}</p> : failed ? <><p className="note" role="alert">{copy('We could not load this. Check your internet and try again.')}</p><button type="button" className="main" onClick={() => setRetry(retry + 1)}>{copy('Try again')}</button></>
            : shown.length ? <><div className="events">{shown.map(event => { const body = <><span className="pic">{event.image_url ? <img src={event.image_url} alt="" loading="lazy" /> : <IoCalendarOutline size={26} />}</span><span className="tx"><em>{when(event.start_time, event.no_time)}</em><b>{event.title}</b><small>{[event.venue_name || event.address || event.city, event.price_min != null && copy(eventPrice(event))].filter(Boolean).join(' · ')}</small></span>{event.url && <IoOpenOutline size={18} aria-hidden />}</>; return event.url ? <a key={event.id} href={event.url} target="_blank" rel="noopener noreferrer">{body}</a> : <div key={event.id}>{body}</div>; })}</div><button type="button" className="text skip" onClick={() => void router.push('/app/add?kind=event')}>{copy('Add an event')}</button></>
            : <><h1 className="none">{copy('Nothing listed here yet')}</h1><p className="hint">{copy('Know about a market, a show or a game? Add it so people nearby can find it.')}</p><button type="button" className="main" onClick={() => void router.push('/app/add?kind=event')}>{copy('Add an event')}</button>{time !== 'all' && <button type="button" className="text skip" onClick={() => setTime('all')}>{copy('Look at the whole month')}</button>}</>}</>
        : <p className="hint" role="status">{copy('Loading…')}</p>}
    </section></StepForm></AppLayout>;
}
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
