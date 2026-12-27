/** One city: what it is like, the places in it, and its photos. */
import React, { useEffect, useMemo, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoLocationOutline, IoSearch } from 'react-icons/io5';
import AppLayout from '../../../components/AppLayout';
import StepForm from '../../../components/StepForm';
import ToolHeader from '../../../components/ToolHeader';
import { canGoBackInApp } from '../../../hooks/useAppNavigationHistory';
import { useCatalogCopy } from '../../../hooks/useCatalogCopy';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
import { categoryName } from '../../../lib/categoryName';
import { CityRecord, cityPhotos, loadCity, loadCityPlaces } from '../../../lib/cities';
import { placeSummary } from '../../../lib/savedPlaces';
import { supabase } from '../../../lib/supabaseClient';

type Tab = 'About' | 'Places' | 'Photos';
const PAGE = 24;

export default function CityPage() {
  const copy = useReleaseCopy(), word = useCatalogCopy(), router = useRouter(), slug = typeof router.query.slug === 'string' ? router.query.slug : '';
  const [city, setCity] = useState<CityRecord | null>(null), [state, setState] = useState<'loading' | 'ready' | 'error'>('loading'), [places, setPlaces] = useState<any[] | null>(null), [placesFailed, setPlacesFailed] = useState(false), [retry, setRetry] = useState(0), [placesRetry, setPlacesRetry] = useState(0);
  const [tab, setTab] = useState<Tab>('About'), [text, setText] = useState(''), [kind, setKind] = useState(''), [count, setCount] = useState(PAGE), [shared, setShared] = useState('');
  useEffect(() => {
    if (!router.isReady) return;
    let live = true; setState('loading'); setCity(null); setText(''); setKind(''); setTab('About'); setShared('');
    (slug ? loadCity(supabase, slug) : Promise.resolve(null)).then(record => { if (!live) return; setCity(record); if (record && !record.description && !record.culture && !record.history) setTab('Places'); setState('ready'); }).catch(() => { if (live) setState('error'); });
    return () => { live = false; };
  }, [slug, router.isReady, retry]);
  useEffect(() => {
    let live = true; setPlaces(null); setPlacesFailed(false); setCount(PAGE); if (!city) return;
    loadCityPlaces(supabase, city).then(rows => { if (live) setPlaces(rows); }).catch(() => { if (live) setPlacesFailed(true); });
    return () => { live = false; };
  }, [city, placesRetry]);
  // The kinds this city really has, most common first.
  const kinds = useMemo(() => { const seen = new Map<string, number>(); for (const place of places || []) if (place.tavvy_category) seen.set(place.tavvy_category, (seen.get(place.tavvy_category) || 0) + 1); return Array.from(seen).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name]) => name); }, [places]);
  const query = text.trim().toLowerCase(), shown = (places || []).filter(place => (!kind || place.tavvy_category === kind) && (!query || `${place.name} ${place.street || ''}`.toLowerCase().includes(query)));
  const photos = city ? cityPhotos(city) : [], tabs: Tab[] = photos.length > 1 ? ['About', 'Places', 'Photos'] : ['About', 'Places'];
  const about = city ? ([['What it is like', city.culture], ['History', city.history], ['Best time to visit', city.best_time_to_visit], ['Weather', city.weather_summary], ['Time zone', city.timezone]] as [string, string | undefined][]).filter(([, value]) => !!value) : [];
  const share = async () => {
    if (!city) return; const url = `${window.location.origin}/app/city/${city.slug || city.id}`; setShared('');
    try { if (navigator.share) await navigator.share({ title: city.name, url }); else { await navigator.clipboard.writeText(url); setShared('Link copied'); } } catch (error) { if ((error as Error).name !== 'AbortError') setShared('The link could not be shared. Please try again.'); }
  };
  return <AppLayout hideTabBar><Head><title>{`${city?.name || copy('City')} | Tavvy`}</title><meta name="description" content={city ? city.description || `Explore ${city.name} on Tavvy` : 'Explore cities on Tavvy'} /></Head>
    <ToolHeader title="Cities" onBack={() => { if (canGoBackInApp()) router.back(); else void router.push('/app/cities'); }} />
    <div className="city"><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section>
      {state === 'loading' ? <p className="hint" role="status">{copy('Loading…')}</p> : state === 'error' ? <><p className="note" role="alert">{copy('We could not load this. Check your internet and try again.')}</p><button type="button" className="text" onClick={() => setRetry(retry + 1)}>{copy('Try again')}</button></>
        : !city ? <><h1>{copy('This city is no longer listed')}</h1><button type="button" className="main" onClick={() => void router.push('/app/cities')}>{copy('See other cities')}</button></>
        : <>{!!photos.length && <img className="cover" src={photos[0]} alt="" />}
          <p className="kicker">{Array.from(new Set([city.state || city.region, city.country].filter(Boolean))).join(', ')}</p><h1>{city.name}</h1>
          <div className="chips">{tabs.map(name => <button type="button" key={name} className={`chip ${tab === name ? 'on' : ''}`} aria-pressed={tab === name} onClick={() => setTab(name)}>{copy(name)}</button>)}<button type="button" className="chip" onClick={() => void share()}>{copy('Share')}</button></div>
          {shared && <p className="note" role="status">{copy(shared)}</p>}
          {tab === 'About' && <div className="read">{city.description && <p>{city.description}</p>}{city.population != null && <p>{copy('{{count}} people live here').replace('{{count}}', city.population.toLocaleString(router.locale || 'en'))}</p>}
            {about.map(([label, value]) => <div key={label}><h2>{copy(label)}</h2><p>{value}</p></div>)}
            {!city.description && !about.length && <p className="note">{copy('We have not written about this city yet. You can still look at its places.')}</p>}
            <button type="button" className="main" onClick={() => setTab('Places')}>{copy('See places here')}</button></div>}
          {tab === 'Places' && <div className="gap">{placesFailed ? <><p className="note" role="alert">{copy('We could not load this. Check your internet and try again.')}</p><button type="button" className="text" onClick={() => setPlacesRetry(placesRetry + 1)}>{copy('Try again')}</button></>
            : !places ? <p className="hint" role="status">{copy('Loading…')}</p>
            : !places.length ? <><p className="note">{copy('No places in this city yet.')}</p><button type="button" className="main" onClick={() => void router.push('/app/add')}>{copy('Add a place')}</button></>
            : <>{places.length > 6 && <label className="search"><IoSearch size={20} /><input type="search" aria-label={copy('Search')} placeholder={copy('Search')} value={text} onChange={event => { setText(event.target.value); setCount(PAGE); }} /></label>}
              {kinds.length > 1 && <div className="chips strip" role="group" aria-label={copy('Category')}>{kinds.map(name => <button type="button" key={name} className={`chip ${kind === name ? 'on' : ''}`} aria-pressed={kind === name} onClick={() => { setKind(kind === name ? '' : name); setCount(PAGE); }}>{word(categoryName(name))}</button>)}</div>}
              {shown.length ? <div className="events">{shown.slice(0, count).map(place => { const photo = placeSummary(place).photo; return <Link key={place.id} href={`/app/place/${encodeURIComponent(place.slug || place.id)}`}><span className="pic">{photo ? <img src={photo} alt="" loading="lazy" /> : <IoLocationOutline size={26} />}</span><span className="tx"><b>{place.name}</b><small>{[place.tavvy_category && word(categoryName(place.tavvy_category)), place.street].filter(Boolean).join(' · ')}</small></span></Link>; })}</div> : <p className="note">{copy('Nothing matches that. Try another word.')}</p>}
              {shown.length > count && <button type="button" className="main soft" onClick={() => setCount(count + PAGE)}>{copy('Show more')}</button>}</>}</div>}
          {tab === 'Photos' && <div className="shots">{photos.slice(1).map(url => <img key={url} src={url} alt={city.name} loading="lazy" />)}</div>}</>}
    </section></StepForm></div>
    <style jsx global>{`
.city .ask section{max-width:1080px}
.city .search,.city .main,.city .note{max-width:600px;box-sizing:border-box}.city .main{display:block;margin-inline:auto}
.city .events{margin-top:16px}.city .events small{display:block;line-height:1.4}
.city .strip{flex-wrap:nowrap;overflow-x:auto;margin:14px -20px 0;padding:2px 20px;scrollbar-width:none}.city .strip::-webkit-scrollbar{display:none}.city .strip .chip{flex:none}
.city a:focus-visible{outline:3px solid var(--link);outline-offset:2px}
@media(min-width:760px){.city .events{grid-template-columns:repeat(auto-fill,minmax(310px,1fr))}.city .strip{flex-wrap:wrap;margin-inline:0;padding-inline:0}}
.city .cover{display:block;height:220px}.city h1{margin-bottom:16px}
.city .read{max-width:680px;margin-top:20px}.city .read p:not(.note){font-size:17px;line-height:1.55;margin:0 0 12px;white-space:pre-line}
.city .shots{display:grid;gap:12px;margin-top:20px;grid-template-columns:repeat(auto-fill,minmax(280px,1fr))}.city .shots img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:20px}
@media(min-width:760px){.city .cover{height:340px;max-height:none}}
    `}</style></AppLayout>;
}
export const getServerSideProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
