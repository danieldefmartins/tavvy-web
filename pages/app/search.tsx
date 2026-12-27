/** Search results. Works without your location: it just looks everywhere and offers "Near me". */
import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { FiMapPin, FiNavigation, FiSearch, FiX } from 'react-icons/fi';
import AppLayout from '../../components/AppLayout';
import PlaceCard from '../../components/PlaceCard';
import StepForm from '../../components/StepForm';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { DEMO_RESTAURANT_HREF, matchesDemoRestaurantQuery, shouldOfferDemoRestaurant } from '../../lib/demoPlace';
import { DINING_NEEDS } from '../../lib/discoveryEvidence';
import { isDiningSearch } from '../../lib/searchIntent';
import { parseSearchQuery } from '../../lib/smartQueryParser';

interface Place {
  id: string;
  name: string;
  slug?: string;
  category?: string;
  address?: string;
  city?: string;
  photo_url?: string;
  rating?: number;
  tavvy_category?: string;
  matchReason?: string;
  matchScore?: number;
  isDemo?: boolean;
}

const IDEAS = ['Restaurants', 'Cafes', 'Bars', 'Pizza', 'Sushi', 'Breakfast', 'Hotels', 'Shopping'];

export default function SearchScreen() {
  const copy = useReleaseCopy();
  const router = useRouter();
  const { locale } = router;
  const { q, category } = router.query;

  const [searchQuery, setSearchQuery] = useState('');
  const [locationInput, setLocationInput] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [locationLabel, setLocationLabel] = useState('Any location');
  const [dining, setDining] = useState(false);
  const [diningNeed, setDiningNeed] = useState('');
  const [checkingReviews, setCheckingReviews] = useState(false);
  const requestIdRef = useRef(0);
  const scrollKey = () => `tavvy:search-scroll:${router.asPath}`;

  useEffect(() => {
    const remember = () => { try { sessionStorage.setItem(scrollKey(), String(window.scrollY)); } catch {} };
    router.events.on('routeChangeStart', remember);
    return () => router.events.off('routeChangeStart', remember);
  }, [router.asPath]);

  useEffect(() => {
    if (!router.isReady) return;
    const query = typeof router.query.q === 'string' ? router.query.q : typeof category === 'string' ? category : '';
    const where = typeof router.query.where === 'string' ? router.query.where : '';
    const need = typeof router.query.need === 'string' ? router.query.need : '';
    setSearchQuery(query); setLocationInput(where); setDiningNeed(need);
    if (query) void performSearch(query, where, need);
    else { requestIdRef.current++; setResults([]); setHasSearched(false); setLoading(false); setCheckingReviews(false); setSearchError(''); }
  }, [router.isReady, router.query.q, router.query.where, router.query.need, router.query.location, router.query.lat, router.query.lng, category]);

  const performSearch = async (query: string, where = '', need = '') => {
    const requestId = ++requestIdRef.current;
    const illustrativeDemo: Place = { id: 'demo-restaurant', name: 'Trattoria Tavvy', category: 'Italian restaurant', city: 'Winter Park', photo_url: '/images/demo-trattoria/pasta.jpg', isDemo: true };
    let demoResult: Place[] = matchesDemoRestaurantQuery(query) ? [illustrativeDemo] : [];
    setLoading(true); setCheckingReviews(false); setSearchError(''); setHasSearched(true);
    const params = new URLSearchParams({ q: query, limit: '50', evidence: 'defer', ...(where ? { where } : {}), ...(need ? { need } : {}) });
    for (const [key, apiKey] of [["location","location"],['lat','userLat'],['lng','userLng'],['minLat','minLat'],['maxLat','maxLat'],['minLng','minLng'],['maxLng','maxLng']]) {
      const value = router.query[key]; if (typeof value === 'string') params.set(apiKey, value);
    }
    const parsed = parseSearchQuery(query);
    const wantsHere = parsed.useCurrentLocation || params.get('location') === 'current';
    if (!parsed.city && !where && !params.has('userLat') && (wantsHere || !params.has('location'))) {
      // Use the location only when the person asked for it, or already said yes before.
      const allowed = wantsHere || await navigator.permissions?.query({ name: 'geolocation' }).then(answer => answer.state === 'granted').catch(() => false);
      const spot = allowed && navigator.geolocation ? await new Promise<GeolocationPosition | null>(resolve => navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), { timeout: 10000 })) : null;
      if (requestId !== requestIdRef.current) return;
      if (spot) { params.set('location', 'current'); params.set('userLat', String(spot.coords.latitude)); params.set('userLng', String(spot.coords.longitude)); }
      else if (wantsHere) { setSearchError('We could not find where you are. Type a town with your search.'); setLocationLabel(''); setResults([]); setDining(isDiningSearch(query)); setLoading(false); return; }
      else params.set('location', 'anywhere');
    }
    try {
      const response = await fetch(`/api/search?${params}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'unavailable');
      if (!Array.isArray(payload.suggestions)) throw new Error('unavailable');
      if (requestId !== requestIdRef.current) return;
      if (shouldOfferDemoRestaurant(query, payload.suggestions, payload.partial)) demoResult = [illustrativeDemo];
      setResults([...demoResult, ...payload.suggestions]);
      setDining(!!payload.dining || isDiningSearch(query));
      setLocationLabel(payload.location?.label || 'Any location');
      requestAnimationFrame(() => { try { window.scrollTo(0, Number(sessionStorage.getItem(scrollKey())) || 0); } catch {} });
      setLoading(false);
      if (payload.evidencePending) {
        setCheckingReviews(true);
        params.set('evidence', 'full');
        try {
          const enrichedResponse = await fetch(`/api/search?${params}`);
          const enriched = await enrichedResponse.json();
          if (!enrichedResponse.ok || !Array.isArray(enriched.suggestions)) throw new Error('Guest reports unavailable');
          if (requestId === requestIdRef.current) {
            const byId = new Map(enriched.suggestions.map((place: any) => [place.id, place]));
            const merged = payload.suggestions.map((place: any) => byId.get(place.id) || { ...place, evidenceStatus: 'unavailable', reviewSummary: undefined });
            if (need) merged.sort((a: any,b: any) => (b.matchScore ?? -1) - (a.matchScore ?? -1));
            setResults([...demoResult, ...merged]);
          }
        } catch {
          if (requestId === requestIdRef.current) setResults(previous => previous.map(place => ({ ...place, evidenceStatus: 'unavailable', reviewSummary: undefined })));
        } finally { if (requestId === requestIdRef.current) setCheckingReviews(false); }
      }
    } catch (error) {
      if (requestId === requestIdRef.current) { console.error('[search]', error); setSearchError('We could not load this. Check your internet and try again.'); setResults(demoResult); }
    } finally { if (requestId === requestIdRef.current) setLoading(false); }
  };
  const navigateSearch = (query: string, where = '', need = diningNeed, extra: Record<string,string> = {}) => {
    const parsed = parseSearchQuery(query);
    const text = query.trim();
    if (parsed.city || parsed.useCurrentLocation) where = '';
    const previousScope: Record<string,string> = {};
    if (parsed.useCurrentLocation || extra.location === 'current') {
      for (const key of ['minLat','maxLat','minLng','maxLng']) delete previousScope[key];
      previousScope.location = 'current';
    }
    void router.push({ pathname: '/app/search', query: { q: text, ...(where.trim() ? { where: where.trim() } : {}), ...(need ? { need } : {}), ...previousScope, ...extra } }, undefined, { shallow: true });
  };
  const handleSearch = (e: React.FormEvent) => { e.preventDefault(); if (searchQuery.trim()) navigateSearch(searchQuery); };
  const handleClear = () => { setLocationInput(''); setDiningNeed(''); void router.push('/app/search', undefined, { shallow: true, locale }); };
  const handlePopularSearch = (term: string) => navigateSearch(term);
  const useLocation = () => {
    if (!navigator.geolocation) { setSearchError('We could not find where you are. Type a town with your search.'); return; }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(position => {
      setLocationInput('');
      navigateSearch(parseSearchQuery(searchQuery || "restaurants").placeName, '', diningNeed, { location: 'current', lat: String(position.coords.latitude), lng: String(position.coords.longitude) });
    }, () => { setLoading(false); setSearchError('We could not find where you are. Type a town with your search.'); }, { timeout: 10000 });
  };

  const scope = Object.fromEntries(['location', 'lat', 'lng'].flatMap(key => typeof router.query[key] === 'string' ? [[key, router.query[key] as string]] : []));
  return <AppLayout><Head><title>{`${searchQuery || copy('Search')} | Tavvy`}</title><meta name="description" content="Search for places on Tavvy" /></Head>
    <div className="seek"><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section>
      <h1>{copy('Find a place')}</h1>
      <form className="top" role="search" onSubmit={handleSearch}><label className="search"><FiSearch size={20} aria-hidden="true" /><input type="search" enterKeyHint="search" autoFocus={!q && !category} aria-label={copy('Search')} placeholder={copy('Type a name, a kind of food or a town.')} value={searchQuery} onChange={event => setSearchQuery(event.target.value)} />{searchQuery && <button type="button" aria-label={copy('Clear')} onClick={handleClear}><FiX size={20} /></button>}</label></form>
      <div className="chips"><button type="button" className={`chip ${locationLabel === 'Near you' ? 'on' : ''}`} onClick={useLocation}><FiNavigation size={16} aria-hidden="true" />{copy('Near me')}</button>{hasSearched && results.length > 0 && <Link className="chip" href={{ pathname: '/app/map', query: router.query }} locale={locale}><FiMapPin size={16} aria-hidden="true" />{copy('Map')}</Link>}</div>
      {(dining || isDiningSearch(searchQuery)) && <><h2>{copy('What matters for this meal?')}</h2><div className="chips strip" role="group" aria-label={copy('What matters for this meal?')}>{DINING_NEEDS.map(need => <button key={need.id} type="button" className={`chip ${diningNeed === need.id ? 'on' : ''}`} aria-pressed={diningNeed === need.id} onClick={() => { const next = diningNeed === need.id ? '' : need.id; if (searchQuery.trim()) navigateSearch(searchQuery, '', next, scope); else setDiningNeed(next); }}>{copy(need.label)}</button>)}</div></>}
      {!hasSearched ? <><h2>{copy('Some ideas')}</h2><div className="chips">{IDEAS.map(idea => <button type="button" key={idea} className="chip" onClick={() => navigateSearch(copy(idea))}>{copy(idea)}</button>)}</div></>
        : loading ? <p className="hint" role="status">{copy('Searching…')}</p>
        : <>{searchError && <><p className="note" role="alert">{copy(searchError)}</p><button type="button" className="text" onClick={() => void performSearch(searchQuery, locationInput, diningNeed)}>{copy('Try again')}</button></>}
          {!searchError && !results.length && <><p className="note">{copy('Nothing matches that. Try another word.')}</p><Link className="main" href="/app/add" locale={locale}>{copy('Add a place')}</Link></>}
          {results.length > 0 && <p className="hint" role="status">{[locationLabel && copy(locationLabel), checkingReviews && copy('Looking for reviews…')].filter(Boolean).join(' · ')}</p>}
          <div className="found">{results.map(place => place.isDemo ? <Link key={place.id} href={DEMO_RESTAURANT_HREF} locale={locale} className="demo"><img src={place.photo_url} alt="" /><span><b>{place.name}</b><small>{copy('An example of a full page')}</small></span></Link> : <PlaceCard key={place.id} place={place} showReviewSummary />)}</div></>}
    </section></StepForm></div>
    <style jsx global>{`
.seek .ask section{max-width:1080px}.seek .search,.seek .note,.seek .main{max-width:600px;box-sizing:border-box}.seek .top{margin:0 0 14px}.seek .search button{flex:none;width:44px;height:44px;border:0;background:none;color:var(--muted);display:grid;place-items:center;cursor:pointer}.seek input[type=search]::-webkit-search-cancel-button{display:none}
.seek .chip{display:inline-flex;align-items:center;gap:8px;text-decoration:none}.seek .strip{flex-wrap:nowrap;overflow-x:auto;margin-inline:-20px;padding:2px 20px;scrollbar-width:none}.seek .strip::-webkit-scrollbar{display:none}.seek .strip .chip{flex:none}
.seek .found{display:grid;gap:14px;margin-top:10px}.seek .demo{display:flex;align-items:center;gap:14px;padding:12px;border-radius:20px;background:var(--panel);color:var(--text);text-decoration:none;align-self:start}.seek .demo img{width:76px;height:76px;border-radius:14px;object-fit:cover}.seek .demo b{display:block;font-size:17px}.seek .demo small{display:block;font-size:15px;color:var(--muted);margin-top:3px}
@media(min-width:760px){.seek .found{grid-template-columns:repeat(auto-fill,minmax(320px,1fr))}.seek .strip{flex-wrap:wrap;margin-inline:0;padding-inline:0}}
    `}</style></AppLayout>;
}
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale, ['common'])) } });
