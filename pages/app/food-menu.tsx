/** Find a dish, or a restaurant that has its menu on Tavvy. */
import React, { useEffect, useRef, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoLocationOutline, IoNavigateOutline, IoRestaurantOutline, IoSearch } from 'react-icons/io5';
import AppLayout from '../../components/AppLayout';
import StepForm from '../../components/StepForm';
import ToolHeader from '../../components/ToolHeader';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { FoodMenuPlace, FoodMenuResult, FoodMenuSearch, searchFoodMenuPlaces, searchFoodMenus } from '../../lib/foodMenu';

type MenuMode = 'dishes' | 'restaurants';
type Center = { latitude: number; longitude: number };
const DISTANCES = [5, 10, 25, 50, 100];
export default function FoodMenuPage() {
  const copy = useReleaseCopy(), router = useRouter(), locale = router.locale || 'en';
  const [query, setQuery] = useState(''), [city, setCity] = useState(''), [center, setCenter] = useState<Center>(), [radius, setRadius] = useState(25);
  const [items, setItems] = useState<FoodMenuResult[]>([]), [places, setPlaces] = useState<FoodMenuPlace[]>([]), [more, setMore] = useState(false);
  const [mode, setMode] = useState<MenuMode>('dishes'), [error, setError] = useState(''), [notShared, setNotShared] = useState(false), [loading, setLoading] = useState(true);
  const modeRef = useRef<MenuMode>('dishes'), request = useRef(0), activeSearch = useRef<FoodMenuSearch>({});
  async function search(append = false, coordinates = center, nextMode = modeRef.current, radiusKm = radius) {
    const current = ++request.current;
    const options = append ? activeSearch.current : { query, city: coordinates ? '' : city, ...coordinates, radiusKm };
    if (!append) { activeSearch.current = options; setItems([]); setPlaces([]); setMore(false); }
    setLoading(true); setError('');
    try {
      if (nextMode === 'restaurants') {
        const rows = await searchFoodMenuPlaces({ ...options, offset: append ? places.length : 0 });
        if (current !== request.current) return;
        setPlaces(old => append ? [...old, ...rows] : rows); setMore(rows.length === 30);
      } else {
        const rows = await searchFoodMenus({ ...options, offset: append ? items.length : 0 });
        if (current !== request.current) return;
        setItems(old => append ? [...old, ...rows] : rows); setMore(rows.length === 30);
      }
    } catch (failure) { if (current === request.current) setError((failure as Error).message); }
    finally { if (current === request.current) setLoading(false); }
  }
  // ?mode=restaurants opens the Restaurants tab directly (links from other pages).
  useEffect(() => {
    if (!router.isReady) return;
    const wanted: MenuMode = router.query.mode === 'restaurants' ? 'restaurants' : 'dishes';
    modeRef.current = wanted; setMode(wanted); void search(false, center, wanted);
    return () => { request.current++; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router.isReady]);
  const switchMode = (next: MenuMode) => { if (next === mode) return; modeRef.current = next; setMode(next); void search(false, center, next); };
  const nearby = () => {
    if (!navigator.geolocation) { setNotShared(true); return; }
    navigator.geolocation.getCurrentPosition(at => { const next = { latitude: at.coords.latitude, longitude: at.coords.longitude }; setNotShared(false); setCenter(next); setCity(''); void search(false, next); }, () => setNotShared(true), { timeout: 10000, maximumAge: 600000 });
  };
  const far = (km: number) => new Intl.NumberFormat(locale, { style: 'unit', unit: 'kilometer', maximumFractionDigits: 1 }).format(km);
  const spot = (row: { city: string | null; state: string | null; distance_km: number | null }) => [[row.city, row.state].filter(Boolean).join(', '), row.distance_km != null && far(row.distance_km)].filter(Boolean).join(' · ');
  const picture = (url: string | null) => <span className="pic">{url ? <img src={url} alt="" loading="lazy" /> : <IoRestaurantOutline size={26} aria-hidden />}</span>;
  const dishes = mode === 'dishes', empty = !loading && !error && !(dishes ? items.length : places.length);
  return <AppLayout><Head><title>{`${copy('Food Menu')} | Tavvy`}</title></Head><ToolHeader title="Food Menu" />
    <StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section className="food">
      <form onSubmit={event => { event.preventDefault(); void search(); }}>
        <div className="chips" role="group" aria-label={copy('What are you looking for?')}>{([['dishes', 'Dishes'], ['restaurants', 'Restaurants']] as [MenuMode, string][]).map(([key, label]) => <button key={key} type="button" aria-pressed={mode === key} className={mode === key ? 'chip on' : 'chip'} onClick={() => switchMode(key)}>{copy(label)}</button>)}</div>
        <label className="search"><IoSearch size={20} aria-hidden /><input type="search" enterKeyHint="search" maxLength={120} aria-label={copy(dishes ? 'What would you like to eat?' : 'Restaurant or dish')} placeholder={copy(dishes ? 'What would you like to eat?' : 'Restaurant or dish')} value={query} onChange={event => setQuery(event.target.value)} /></label>
        <label className="search"><IoLocationOutline size={20} aria-hidden /><input maxLength={120} aria-label={copy('Town or ZIP code')} placeholder={copy(center ? 'Near you' : 'Town or ZIP code')} value={city} onChange={event => { setCity(event.target.value); setCenter(undefined); }} />{!center && <button type="button" className="near" aria-label={copy('Use my location')} title={copy('Use my location')} onClick={nearby}><IoNavigateOutline size={21} aria-hidden /></button>}</label>
        {notShared && <p className="note" role="alert">{copy('Your browser is not sharing your location. Type a town instead.')}</p>}
        {center && <div className="chips" role="group" aria-label={copy('How far?')}>{DISTANCES.map(km => <button key={km} type="button" aria-pressed={radius === km} className={radius === km ? 'chip on' : 'chip'} onClick={() => { setRadius(km); void search(false, center, mode, km); }}>{far(km)}</button>)}</div>}
        <button type="submit" className="main" disabled={loading}>{copy('Search')}</button>
      </form>
      <div aria-live="polite">{loading && <p className="hint">{copy('Loading…')}</p>}{empty && <p className="note">{copy(dishes ? 'We found no dishes. Try another dish or town.' : 'We found no menus here yet. Try another town.')}</p>}</div>
      {error && <p className="note" role="alert">{copy('Search is not working right now. Please try again.')} <button type="button" className="text" onClick={() => void search()}>{copy('Try again')}</button></p>}
      <div className="events">{dishes ? items.map(item => <Link key={item.id} href={`/place/${item.place_id}/menu?dish=${item.id}`}>{picture(item.image_url)}<span className="tx"><b>{item.item_name}</b>{(item.price_label || item.price != null) && <em>{item.price_label || `$${Number(item.price).toFixed(2)}`}</em>}<small>{[item.place_name, item.dish_type !== item.item_name && item.dish_type].filter(Boolean).join(' · ')}</small>{item.description && <small className="says">{item.description}</small>}<small>{spot(item)}</small></span></Link>)
        : places.map(place => <Link key={place.place_id} href={`/place/${place.place_id}/menu`}>{picture(place.cover_image_url)}<span className="tx"><b>{place.place_name}</b><small>{spot(place)}</small>{!!place.sample_dishes.length && <small className="says">{place.sample_dishes.join(' · ')}</small>}</span></Link>)}</div>
      {more && <button type="button" className="main soft" onClick={() => void search(true)} disabled={loading}>{copy('Show more')}</button>}
      <p className="hint gap">{copy('Menus come from the restaurants. Ask them about ingredients, allergies and prices.')}</p>
    </section><style jsx global>{`.ask section.food{max-width:1080px}.ask .food form{max-width:600px;margin:0 auto 24px}.ask .food form .chips{margin-bottom:14px}.ask .food .search{margin-bottom:10px;padding-inline-end:6px}.ask .food .near{flex:none;width:44px;height:44px;border:0;border-radius:50%;background:none;color:var(--link);display:grid;place-items:center;cursor:pointer}.ask .food form .main{margin-top:4px}.ask .food form .note{margin:0 0 12px}.ask .food .events{grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr));margin-top:0}.ask .food .events>*{align-items:flex-start}.ask .food .events small{display:block;line-height:1.4;overflow-wrap:anywhere}.ask .food .events em{display:block}.ask .food .events small.says{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.ask .food .soft{display:block;max-width:600px;margin:20px auto 0}`}</style></StepForm></AppLayout>;
}
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale || 'en', ['common'])) } });
