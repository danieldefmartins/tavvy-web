/** Home: search first, then kinds, places near you, and the rest of Tavvy in pictures. */
import React, { useEffect, useRef, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useTranslation } from 'next-i18next';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { FiChevronRight, FiHeart, FiMapPin, FiNavigation, FiSearch, FiX } from 'react-icons/fi';
import { IoBed, IoBeer, IoBonfire, IoCafe, IoCarSport, IoCard, IoAddCircle, IoLocationSharp, IoRestaurant, IoStorefront } from 'react-icons/io5';
import AppLayout from '../../components/AppLayout';
import discovery from '../../config/discovery.json';
import { useThemeContext } from '../../contexts/ThemeContext';
import { useCatalogCopy } from '../../hooks/useCatalogCopy';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { categoryName } from '../../lib/categoryName';
import { DEMO_RESTAURANT_HREF, matchesDemoRestaurantQuery } from '../../lib/demoPlace';
import { distanceUnit } from '../../lib/distanceUnit';
import { formatPlaceDistance } from '../../lib/placeDistance';
import { categoryImageForPlace, realPlacePhotos } from '../../lib/placePreviewImage';
import { fetchPlacesInBounds, PlaceCard } from '../../lib/placeService';
import { parseSearchQuery } from '../../lib/smartQueryParser';

const KINDS = [['restaurants', 'Restaurants', IoRestaurant], ['cafes', 'Cafes', IoCafe], ['bars', 'Bars', IoBeer], ['hotels', 'Hotels', IoBed], ['shopping', 'Shopping', IoStorefront], ['gas', 'Gas', IoCarSport]] as const;
const WORLDS = [['universes', 'Universes', '/app/universes'], ['rides', 'Rides', '/app/rides'], ['cities', 'Cities', '/app/cities'], ['atlas', 'Atlas', '/app/atlas'], ['rv-camping', 'RV & Camping', '/app/rv-camping'], ['pros', 'Pros', '/app/pros']] as const;
const SEARCHABLE_CATEGORIES = [{ name: 'Restaurants', icon: 'restaurant' }, { name: 'Cafes', icon: 'cafe' }, { name: 'Bars', icon: 'beer' }, { name: 'Gas', icon: 'car' }, { name: 'Shopping', icon: 'shopping' }, { name: 'Hotels', icon: 'bed' }, { name: 'RV & Camping', icon: 'bonfire' }];
const ICONS: Record<string, typeof IoBed> = { restaurant: IoRestaurant, cafe: IoCafe, beer: IoBeer, car: IoCarSport, shopping: IoStorefront, bed: IoBed, bonfire: IoBonfire, location: IoLocationSharp };
interface SearchSuggestion { id: string; type: 'place' | 'category' | 'demo'; title: string; subtitle: string; icon: string; data?: any }

const placeHref = (place: any) => `/app/place/${encodeURIComponent(place.source === 'fsq_raw' ? `fsq:${place.source_id || place.id}` : place.id)}`;
export default function HomeScreen() {
  const copy = useReleaseCopy(), word = useCatalogCopy();
  const { isDark } = useThemeContext();
  const { t } = useTranslation('common');
  const router = useRouter(), { locale } = router;
  const [searchQuery, setSearchQuery] = useState('');
  const [surprise] = useState(() => Math.floor(Math.random() * 1000)), [open, setOpen] = useState(false);
  const [searchSuggestions, setSearchSuggestions] = useState<SearchSuggestion[]>([]);
  const searchDebounceRef = useRef<NodeJS.Timeout | null>(null);
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null);
  const [near, setNear] = useState<{ state: 'ask' | 'loading' | 'ready' | 'denied' | 'failed'; places: PlaceCard[] }>({ state: 'ask', places: [] });

  const findNear = (point: [number, number]) => {
    setUserLocation(point); setNear({ state: 'loading', places: [] });
    fetchPlacesInBounds({ ne: [point[0] + 0.1, point[1] + 0.1], sw: [point[0] - 0.1, point[1] - 0.1] }, point)
      .then(found => setNear({ state: 'ready', places: found.slice(0, 10) }))
      .catch(() => setNear({ state: 'failed', places: [] }));
  };
  const locate = () => {
    if (userLocation) { findNear(userLocation); return; }
    if (!navigator.geolocation) { setNear({ state: 'denied', places: [] }); return; }
    setNear({ state: 'loading', places: [] });
    navigator.geolocation.getCurrentPosition(position => findNear([position.coords.longitude, position.coords.latitude]), () => setNear({ state: 'denied', places: [] }), { timeout: 8000, maximumAge: 300000 });
  };
  // Nobody is asked for their location until they tap. If they already said yes, the places are simply there.
  useEffect(() => { navigator.permissions?.query({ name: 'geolocation' }).then(permission => { if (permission.state === 'granted') locate(); }).catch(() => {}); }, []);

  // Handle search with debouncing and autocomplete
  useEffect(() => {
    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
    }

    if (!searchQuery.trim()) {
      setSearchSuggestions([]);
      return;
    }

    let cancelled = false;
    // Debounce search by 300ms
    searchDebounceRef.current = setTimeout(async () => {
      const suggestions: SearchSuggestion[] = [];
      const query = searchQuery.toLowerCase();
      if (matchesDemoRestaurantQuery(searchQuery)) {
        suggestions.push({ id: 'demo-restaurant', type: 'demo', title: 'Trattoria Tavvy', subtitle: copy('An example of a full page'), icon: "location" });
      }

      // Search for matching categories
      const matchingCategories = SEARCHABLE_CATEGORIES
        .filter(c => c.name.toLowerCase().includes(query))
        .slice(0, 2);
      
      matchingCategories.forEach(cat => {
        suggestions.push({
          id: `category-${cat.name}`,
          type: "category",
          title: copy(cat.name),
          subtitle: t('search.category'),
          icon: cat.icon,
          data: cat,
        });
      });

      // Use the same search endpoint as the results page and map.
      try {
        const params = new URLSearchParams({ q: searchQuery, limit: '5', evidence: 'defer' });
        if (userLocation) {
          params.set('userLat', String(userLocation[1]));
          params.set('userLng', String(userLocation[0]));
        }
        const response = await fetch(`/api/search?${params}`);
        if (!response.ok) throw new Error(`Search failed: ${response.status}`);
        const payload = await response.json();
        (payload.suggestions || []).forEach((place: any) => {
          suggestions.push({
            id: `place-${place.id}`,
            type: "place",
            title: place.name,
            subtitle: `${word(categoryName(place.category)) || t('search.place')} · ${place.city || t('search.nearby')}`,
            icon: "location",
            data: place,
          });
        });
      } catch { /* The kinds above still help. */
      }

      if (!cancelled) setSearchSuggestions(suggestions);
    }, 180);

    return () => {
      cancelled = true;
      if (searchDebounceRef.current) {
        clearTimeout(searchDebounceRef.current);
      }
    };
  }, [searchQuery, userLocation]);

  // Handle search submission
  const handleSearch = (query = searchQuery) => {
    if (!query.trim()) return;
    const hasNamedDestination = !!parseSearchQuery(query).city;
    router.push({ pathname: '/app/search', query: { q: query.trim(), ...(!hasNamedDestination && userLocation ? { location: 'current', lat: String(userLocation[1]), lng: String(userLocation[0]) } : {}) } }, undefined, { locale });
  };

  const handleSuggestionSelect = (suggestion: SearchSuggestion) => {
    setOpen(false); setSearchSuggestions([]);
    if (suggestion.type === 'demo') void router.push(DEMO_RESTAURANT_HREF, undefined, { locale });
    else if (suggestion.type === 'place') void router.push(`/app/place/${encodeURIComponent(suggestion.data.id || `fsq:${suggestion.data.fsq_place_id}`)}`, undefined, { locale });
    else void router.push(suggestion.title === copy('RV & Camping') ? '/app/rv-camping' : `/app/map?category=${encodeURIComponent(suggestion.data.name.toLowerCase())}`, undefined, { locale });
  };

  return <AppLayout>
    <Head><title>{`Tavvy | ${copy(discovery.title)}`}</title></Head>
    <main className="hm">
      <img className="logo" src={isDark ? '/tavvy-logo-white.png' : '/tavvy-logo-dark.png'} alt="Tavvy" />
      <h1>{copy(discovery.title)} <span>{copy(discovery.subtitle)}</span></h1>
      <form className="find" role="search" onSubmit={event => { event.preventDefault(); handleSearch(); }}>
        <FiSearch size={21} aria-hidden="true" />
        <input type="search" enterKeyHint="search" aria-label={t('home.searchPlaceholder')} placeholder={t('home.searchPlaceholder')} value={searchQuery} onChange={event => { setSearchQuery(event.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 200)} />
        {searchQuery && <button type="button" aria-label={copy('Clear')} onClick={() => { setSearchQuery(''); setSearchSuggestions([]); }}><FiX size={20} /></button>}
        {open && searchSuggestions.length > 0 && <div className="found">{searchSuggestions.map(suggestion => { const Icon = ICONS[suggestion.icon] || IoLocationSharp; return <button type="button" key={suggestion.id} onMouseDown={event => event.preventDefault()} onClick={() => handleSuggestionSelect(suggestion)}><Icon size={21} aria-hidden="true" /><span><b>{suggestion.title}</b><small>{suggestion.subtitle}</small></span></button>; })}</div>}
      </form>
      <nav className="kinds" aria-label={copy('Kinds of places')}>
        <Link href="/app/map" locale={locale}><FiMapPin size={18} aria-hidden="true" />{copy('Map')}</Link>
        {KINDS.map(([id, label, Icon]) => <Link key={id} href={`/app/map?category=${id}`} locale={locale}><Icon size={18} aria-hidden="true" />{copy(label)}</Link>)}
      </nav>

      <section>
        <div className="head"><h2>{copy('Near you')}</h2>{near.places.length > 2 && <Link href={placeHref(near.places[surprise % near.places.length])} locale={locale}>{copy('Surprise me')}</Link>}</div>
        {near.places.length > 0 ? <div className="near">{near.places.map(place => {
          const photo = realPlacePhotos(place as any)[0], away = formatPlaceDistance(place.distance, distanceUnit());
          return <Link key={place.id} href={placeHref(place)} locale={locale}>
            <span className="pic"><img src={photo || categoryImageForPlace(place as any)} alt="" loading="lazy" onError={event => { const fallback = categoryImageForPlace(place as any); if (!event.currentTarget.src.endsWith(fallback)) event.currentTarget.src = fallback; }} />{!photo && <i>{copy('Illustration')}</i>}</span>
            <b>{place.name}</b><small>{[word(categoryName(place.subcategory || place.category)), away === 'Nearby' ? copy(away) : away].filter(Boolean).join(' · ')}</small>
          </Link>; })}</div>
          : near.state === 'loading' ? <p className="calm" role="status">{copy('Looking for places…')}</p>
          : <button type="button" className="row" onClick={near.state === 'denied' ? () => void router.push('/app/map', undefined, { locale }) : locate}><FiNavigation size={22} aria-hidden="true" /><span><b>{copy(near.state === 'denied' ? 'Choose a place on the map' : near.state === 'ready' ? 'No places here yet' : near.state === 'failed' ? 'We could not load places' : 'See places near you')}</b><small>{copy(near.state === 'denied' ? 'We could not find where you are.' : near.state === 'failed' || near.state === 'ready' ? 'Tap to try again.' : 'Tavvy uses your location only to find them.')}</small></span><FiChevronRight size={21} aria-hidden="true" /></button>}
      </section>

      <section>
        <div className="head"><h2>{copy('More to explore')}</h2><Link href="/app/apps" locale={locale}>{copy('See everything')}</Link></div>
        <div className="worlds">{WORLDS.map(([id, label, href]) => <Link key={id} href={href} locale={locale}><img src={`/images/features-v2/${id}.jpg`} alt="" loading="lazy" /><b>{copy(label)}</b></Link>)}</div>
      </section>

      <section className="rows">
        <Link className="row" href="/app/ecard" locale={locale}><IoCard size={23} aria-hidden="true" /><span><b>{copy('Your eCard')}</b><small>{copy('One link with everything about you. Free to make.')}</small></span><FiChevronRight size={21} aria-hidden="true" /></Link>
        <Link className="row" href="/app/add" locale={locale}><IoAddCircle size={24} aria-hidden="true" /><span><b>{copy('Add a place')}</b><small>{copy('A restaurant, a ride, even a public restroom.')}</small></span><FiChevronRight size={21} aria-hidden="true" /></Link>
        <Link className="row" href="/app/help" locale={locale}><FiHeart size={22} aria-hidden="true" /><span><b>{copy('How Tavvy works')}</b><small>{copy('No stars. People tap what was good, how it felt and what to know first.')}</small></span><FiChevronRight size={21} aria-hidden="true" /></Link>
      </section>
    </main>
    <style jsx global>{`
.hm{--panel:${isDark ? '#1d1a26' : '#fff'};--soft:${isDark ? '#2a2535' : '#f1eef5'};--mut:${isDark ? '#bcc5d3' : '#596170'};--link:${isDark ? '#d9a8f5' : '#6c2496'};max-width:1080px;margin:0 auto;padding:max(26px,env(safe-area-inset-top)) 20px 60px;color:${isDark ? '#f8fafc' : '#202124'};font-size:17px;line-height:1.4}
.hm a{color:inherit;text-decoration:none}.hm button{font:inherit;color:inherit;cursor:pointer;border:0;background:none;text-align:start}.hm a:focus-visible,.hm button:focus-visible{outline:3px solid var(--link);outline-offset:3px;border-radius:18px}
.hm .logo{display:block;height:32px;width:auto}
.hm h1{font-size:clamp(33px,5vw,46px);line-height:1.12;letter-spacing:-.035em;font-weight:700;margin:26px 0 22px;max-width:680px;text-wrap:balance}.hm h1 span{color:var(--mut);font-weight:500}
.hm .find{position:relative;display:flex;align-items:center;gap:12px;height:58px;padding:0 8px 0 19px;border-radius:29px;background:var(--panel);max-width:680px;margin:0}.hm .find:focus-within{box-shadow:0 0 0 2px var(--link)}.hm .find>svg{flex:none;color:var(--mut)}
.hm .find input{flex:1;min-width:0;height:100%;border:0;outline:0;background:none;color:inherit;font:inherit;appearance:none}.hm .find input::-webkit-search-cancel-button{display:none}.hm .find input::placeholder{color:var(--mut);opacity:1}.hm .find>button{flex:none;width:44px;height:44px;display:grid;place-items:center}
.hm .found{position:absolute;inset:66px 0 auto;z-index:20;background:var(--panel);border-radius:22px;padding:7px;box-shadow:0 14px 40px #0004;max-height:380px;overflow-y:auto}.hm .found button{display:flex;align-items:center;gap:14px;width:100%;min-height:58px;padding:8px 13px;border-radius:16px}.hm .found button:hover{background:var(--soft)}.hm .found svg{flex:none;color:var(--link)}.hm .found span{min-width:0}
.hm b{display:block;font-weight:600;line-height:1.3}.hm small{display:block;font-size:15px;line-height:1.38;color:var(--mut);margin-top:2px}
.hm .kinds{display:flex;gap:9px;overflow-x:auto;scrollbar-width:none;margin:18px -20px 0;padding:0 20px 2px}.hm .kinds::-webkit-scrollbar{display:none}.hm .kinds a{flex:none;display:flex;align-items:center;gap:8px;min-height:46px;padding:0 18px;border-radius:23px;background:var(--panel)}.hm .kinds svg{color:var(--link)}
.hm section{margin-top:38px}.hm h2{font-size:23px;line-height:1.2;letter-spacing:-.025em;font-weight:700;margin:0 0 15px}.hm .head{display:flex;align-items:baseline;justify-content:space-between;gap:14px}.hm .head a{color:var(--link);font-size:16px;font-weight:600;padding:8px 0}
.hm .near{display:flex;gap:14px;overflow-x:auto;scroll-snap-type:x proximity;scroll-padding:0 20px;scrollbar-width:none;margin:0 -20px;padding:0 20px}.hm .near::-webkit-scrollbar{display:none}.hm .near a{flex:none;width:236px;scroll-snap-align:start}.hm .near .pic{position:relative;display:block;margin-bottom:11px}.hm .near img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:20px;background:var(--soft)}.hm .near i{position:absolute;inset:auto auto 10px 10px;padding:3px 9px;border-radius:10px;background:#000a;color:#fff;font-style:normal;font-size:13px}.hm .near b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hm .worlds{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px 13px}.hm .worlds img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:20px;background:var(--soft);margin-bottom:9px}
.hm .row{display:flex;align-items:center;gap:15px;width:100%;box-sizing:border-box;min-height:76px;padding:14px 17px;border-radius:20px;background:var(--panel)}.hm .row>svg:first-child{flex:none;color:var(--link)}.hm .row>svg:last-child{flex:none;color:var(--mut)}.hm .row span{flex:1;min-width:0}.hm .rows{display:grid;gap:10px}.hm .calm{margin:0;color:var(--mut)}
[dir=rtl] .hm .row>svg:last-child{transform:scaleX(-1)}
@media(min-width:760px){.hm .worlds{grid-template-columns:repeat(3,minmax(0,1fr));gap:26px 18px}.hm .rows{grid-template-columns:repeat(3,minmax(0,1fr))}.hm .rows .row{align-items:flex-start}.hm .rows .row>svg:last-child{display:none}.hm>section>.row{max-width:680px}}
    `}</style>
  </AppLayout>;
}

export async function getStaticProps({ locale }: { locale: string }) { return { props: { ...(await serverSideTranslations(locale, ['common'])) } }; }
