/** Food trucks and other businesses that move around: who is out now, and who is coming. */
import React, { useMemo, useState } from 'react';
import Head from 'next/head';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoNavigateOutline, IoSearch, IoStorefrontOutline } from 'react-icons/io5';
import AppLayout from '../../components/AppLayout';
import StepForm from '../../components/StepForm';
import ToolHeader from '../../components/ToolHeader';
import { useThemeContext } from '../../contexts/ThemeContext';
import { useCatalogCopy } from '../../hooks/useCatalogCopy';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { formatDistance } from '../../lib/distanceUnit';
import { BUSINESS_FILTERS, businessDirections, businessPoint, distanceKm, matchesBusiness, MobileBusiness, safeBusinessUrl, selectBusinesses } from '../../lib/onthego';
import { clockWords, stopWords } from '../../lib/onthegoWords';
import { useOnTheGoDiscovery } from '../../lib/useOnTheGoDiscovery';
const BusinessMap = dynamic(() => import('../../components/OnTheGoMap'), { ssr: false });

export default function OnTheGoScreen() {
  const router = useRouter(), locale = router.locale || 'en', copy = useReleaseCopy(), word = useCatalogCopy(), { isDark } = useThemeContext();
  const discovery = useOnTheGoDiscovery(`${process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://scasgwrikoqdwlwlwcff.supabase.co'}/functions/v1/live-onthego-map-data?include_scheduled=true`), all = discovery.businesses;
  const [here, setHere] = useState<[number, number] | null>(null), [locating, setLocating] = useState(false), [refused, setRefused] = useState(false), [filter, setFilter] = useState('all'), [query, setQuery] = useState(''), [map, setMap] = useState(false), [shown, setShown] = useState(20);
  const locate = () => { if (here) { setHere(null); return; } setRefused(false); if (!navigator.geolocation) { setRefused(true); return; } setLocating(true); navigator.geolocation.getCurrentPosition(({ coords }) => { setHere([coords.latitude, coords.longitude]); setLocating(false); }, () => { setRefused(true); setLocating(false); }, { timeout: 12000, maximumAge: 60000 }); };
  const visible = useMemo(() => selectBusinesses(all, filter, query, here, !!here), [all, filter, query, here]);
  // Only offer kinds that are really out there.
  const kinds = useMemo(() => BUSINESS_FILTERS.filter(([id]) => !['all', 'live', 'scheduled'].includes(id) && all.some(item => matchesBusiness(item, id))), [all]);
  const open = (item: MobileBusiness) => void router.push(item.canonical_place_id ? `/app/place/${item.canonical_place_id}?mobile=${encodeURIComponent(item.tavvy_place_id)}` : `/app/onthego/${encodeURIComponent(item.tavvy_place_id)}`);
  const card = (item: MobileBusiness) => { const point = businessPoint(item), directions = businessDirections(item), phone = safeBusinessUrl(item.phone, 'phone'), stop = item.next_event; return <article key={item.tavvy_place_id}>
    <button type="button" className="kind" onClick={() => open(item)}><span className="sq">{item.cover_image_url ? <img src={item.cover_image_url} alt="" /> : <IoStorefrontOutline size={22} />}</span><span className="tx"><b>{item.place_name}</b><small>{[word(item.subcategory || item.category || 'Mobile Services'), here && point && formatDistance(distanceKm(here, point) * 1000)].filter(Boolean).join(' · ')}</small></span></button>
    <p className={item.is_live ? 'live' : 'soon'}>{item.is_live ? <><i aria-hidden="true" />{copy('Here until {{time}}').replace('{{time}}', clockWords(item.scheduled_end_at!, locale))}</> : stop && stopWords(stop.scheduled_start, stop.scheduled_end, copy, locale)}</p>
    <p className="spot">{item.is_live ? item.session_address || item.location_label : [stop?.location_address?.startsWith(stop.location_name) ? '' : stop?.location_name, stop?.location_address].filter(Boolean).join(', ')}</p>{item.today_note && <p className="spot">{item.today_note}</p>}
    <div className="chips">{directions && <a className="chip" href={directions} target="_blank" rel="noopener noreferrer">{copy('Directions')}</a>}{phone && <a className="chip" href={phone}>{copy('Call')}</a>}</div></article>; };
  const mine = <Link className={all.length ? 'row' : 'main'} href="/app/onthego/mine">{copy('Share where my business is')}</Link>;
  return <AppLayout><Head><title>{`${copy('On The Go')} | Tavvy`}</title><meta name="description" content="Find food trucks and mobile services near you, where they are now and where they will be next." /></Head><ToolHeader title="On The Go" /><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section className="on trucks">
    {discovery.loading ? <p className="hint" role="status">{copy('Loading…')}</p> : <>
      {discovery.error && <p className="note" role="alert">{copy('We could not load this. Check your internet and try again.')} <button type="button" className="text" disabled={discovery.refreshing} onClick={() => void discovery.refresh()}>{copy('Try again')}</button></p>}
      {!all.length ? !discovery.error && <><h1>{copy('No one is out right now')}</h1><p className="lead">{copy('When a food truck or mobile service shares its spot, it shows up here with the way to get there.')}</p></> : <>
        <h1>{copy('Who is out today')}</h1>
        {all.length > 6 && <label className="search"><IoSearch size={20} /><input type="search" aria-label={copy('Search')} placeholder={copy('Search')} value={query} onChange={event => setQuery(event.target.value)} /></label>}
        <div className="chips"><button type="button" className={`chip ${here ? 'on' : ''}`} aria-pressed={!!here} disabled={locating} onClick={locate}><IoNavigateOutline size={18} />{copy(locating ? 'Finding you…' : 'Near me')}</button><button type="button" className={`chip ${map ? 'on' : ''}`} aria-pressed={map} onClick={() => setMap(!map)}>{copy('Map')}</button>{kinds.length > 1 && kinds.map(([id, label]) => <button type="button" key={id} className={`chip ${filter === id ? 'on' : ''}`} aria-pressed={filter === id} onClick={() => setFilter(filter === id ? 'all' : id)}>{word(label)}</button>)}</div>
        {refused && <p className="note" role="alert">{copy('Your browser is not sharing your location. Everyone who is out is shown instead.')}</p>}
        {map && <div className="around"><BusinessMap businesses={visible} location={here} layer={isDark ? 'dark' : 'standard'} onSelect={open} /></div>}
        {visible.length ? <div className="out">{visible.slice(0, shown).map(card)}</div> : <><p className="note">{copy(here ? 'No one is out near you right now.' : 'Nothing matches that. Try another word.')}</p><button type="button" className="main" onClick={() => { setHere(null); setFilter('all'); setQuery(''); }}>{copy('Show everyone')}</button></>}
        {visible.length > shown && <button type="button" className="main soft" onClick={() => setShown(shown + 20)}>{copy('Show more')}</button>}</>}
      <div className="owner">{all.length > 0 && <h2>{copy('Do you have a food truck or mobile service?')}</h2>}{mine}</div></>}
  </section></StepForm></AppLayout>;
}
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
