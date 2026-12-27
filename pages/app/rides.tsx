/** Theme park rides and shows: search by ride or by park, or pick a kind. */
import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoSearch, IoTrainOutline } from 'react-icons/io5';
import AppLayout from '../../components/AppLayout';
import StepForm from '../../components/StepForm';
import ToolHeader from '../../components/ToolHeader';
import { useCatalogCopy } from '../../hooks/useCatalogCopy';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { categoryName } from '../../lib/categoryName';
import { orderRides, RIDE_TYPES } from '../../lib/rides';
import { supabase } from '../../lib/supabaseClient';

type Ride = { id: string; name: string; subcategory?: string; park: string; cover_image_url?: string; thrill?: string; inches?: number };
const PAGE = 24;
const THRILL: Record<string, string> = { mild: 'Gentle', moderate: 'Moderate', thrilling: 'Thrilling', extreme: 'Extreme' };
const toRide = (place: any, park = ''): Ride => ({ id: place.id, name: place.name, subcategory: place.tavvy_subcategory, park: place.park_name || park || place.city || '', cover_image_url: place.cover_image_url || undefined, thrill: place.thrill_level || undefined, inches: Number(place.min_height_inches) || undefined });
const rideQuery = (types: string[]) => supabase.from('places').select('id,name,tavvy_subcategory,city,cover_image_url,park_name,thrill_level,min_height_inches').eq('tavvy_category', 'attraction').in('tavvy_subcategory', types);
/** A park name brings all of its rides; anything else is looked for in ride names. */
async function findRides(text: string, kind: string): Promise<{ rides: Ride[]; park: string }> {
  const types = kind ? [kind] : RIDE_TYPES, like = `%${text.replace(/[\\%_]/g, '\\$&')}%`;
  if (text) {
    const parks = await supabase.from('atlas_universes').select('id, name').ilike('name', like).limit(1); if (parks.error) throw parks.error;
    const park = parks.data?.[0];
    if (park) {
      const links = await supabase.from('atlas_universe_places').select('place_id').eq('universe_id', park.id).limit(200); if (links.error) throw links.error;
      const ids = (links.data || []).map((link: any) => link.place_id);
      if (ids.length) { const { data, error } = await rideQuery(types).in('id', ids).order('name'); if (error) throw error; if (data?.length) return { rides: data.map((place: any) => toRide(place, park.name)), park: park.name }; }
    }
  }
  const { data, error } = await (text ? rideQuery(types).ilike('name', like) : rideQuery(types)).order('name').limit(1000); if (error) throw error;
  return { rides: (data || []).map((place: any) => toRide(place)), park: '' };
}

export default function RidesPage() {
  const copy = useReleaseCopy(), word = useCatalogCopy();
  const [typed, setTyped] = useState(''), [text, setText] = useState(''), [kind, setKind] = useState(''), [found, setFound] = useState<{ rides: Ride[]; park: string } | null>(null), [failed, setFailed] = useState(false), [retry, setRetry] = useState(0), [count, setCount] = useState(PAGE);
  useEffect(() => { const next = typed.trim(), timer = setTimeout(() => setText(next.length > 1 ? next : ''), 300); return () => clearTimeout(timer); }, [typed]);
  useEffect(() => {
    let live = true; setFound(null); setFailed(false); setCount(PAGE);
    findRides(text, kind).then(result => { if (live) setFound(result); }).catch(error => { console.error('[rides]', error); if (live) setFailed(true); });
    return () => { live = false; };
  }, [text, kind, retry]);
  const rides = orderRides(found?.rides || []);
  const line = (ride: Ride) => [!kind && ride.subcategory && word(categoryName(ride.subcategory)), ride.thrill && THRILL[ride.thrill] && copy(THRILL[ride.thrill]), !found?.park && ride.park].filter(Boolean).join(' · ');
  const height = (inches: number) => copy('At least {{inches}} inches ({{cm}} cm)').replace('{{inches}}', String(inches)).replace('{{cm}}', String(Math.ceil(inches * 2.54)));
  return <AppLayout><Head><title>{`${copy('Rides & Attractions')} | Tavvy`}</title><meta name="description" content="Browse theme park rides and attractions on Tavvy" /></Head><ToolHeader title="Rides" />
    <div className="rides"><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section>
      <h1>{copy('Theme park rides')}</h1>
      <label className="search"><IoSearch size={20} /><input type="search" aria-label={copy('Ride or park name')} placeholder={copy('Ride or park name')} value={typed} onChange={event => setTyped(event.target.value)} /></label>
      <div className="chips strip" role="group" aria-label={copy('Category')}>{RIDE_TYPES.map(id => <button type="button" key={id} className={`chip ${kind === id ? 'on' : ''}`} aria-pressed={kind === id} onClick={() => setKind(kind === id ? '' : id)}>{word(categoryName(id))}</button>)}</div>
      {!!found?.park && <h2>{copy('Rides at {{park}}').replace('{{park}}', () => found.park)}</h2>}
      {failed ? <><p className="note" role="alert">{copy('We could not load this. Check your internet and try again.')}</p><button type="button" className="text" onClick={() => setRetry(retry + 1)}>{copy('Try again')}</button></> : !found ? <p className="hint" role="status">{copy('Loading…')}</p>
        : !rides.length ? (text || kind ? <><p className="note">{copy('Nothing matches that. Try another word.')}</p><button type="button" className="main" onClick={() => { setTyped(''); setText(''); setKind(''); }}>{copy('Show all rides')}</button></> : <p className="note">{copy('There are no rides here yet.')}</p>)
        : <><div className="events">{rides.slice(0, count).map(ride => <Link key={ride.id} href={`/app/ride/${ride.id}${ride.park ? `?park=${encodeURIComponent(ride.park)}` : ''}`}><span className="pic">{ride.cover_image_url ? <img src={ride.cover_image_url} alt="" loading="lazy" /> : <IoTrainOutline size={28} />}</span><span className="tx"><b>{ride.name}</b><small>{line(ride)}</small>{ride.inches && <small>{height(ride.inches)}</small>}</span></Link>)}</div>
          {rides.length > count && <button type="button" className="main soft" onClick={() => setCount(count + PAGE)}>{copy('Show more')}</button>}</>}
      {found && <button type="button" className="text skip" onClick={() => setRetry(retry + 1)}>{copy('Refresh rides')}</button>}
    </section></StepForm></div>
    <style jsx global>{`
.rides .ask section{max-width:1080px}
.rides .search,.rides .main,.rides .note{max-width:600px;box-sizing:border-box}.rides .main{display:block;margin-inline:auto}
.rides .events{margin-top:16px}.rides .events small{display:block;line-height:1.4}
.rides .strip{flex-wrap:nowrap;overflow-x:auto;margin:14px -20px 0;padding:2px 20px;scrollbar-width:none}.rides .strip::-webkit-scrollbar{display:none}.rides .strip .chip{flex:none}
.rides a:focus-visible{outline:3px solid var(--link);outline-offset:2px}
@media(min-width:760px){.rides .events{grid-template-columns:repeat(auto-fill,minmax(310px,1fr))}.rides .strip{flex-wrap:wrap;margin-inline:0;padding-inline:0}}
    `}</style></AppLayout>;
}
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
