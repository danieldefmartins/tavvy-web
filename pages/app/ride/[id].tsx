/** One ride: what it is like, who can go on it, and what people say. Only facts we really have are shown. */
import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import AppLayout from '../../../components/AppLayout';
import StepForm from '../../../components/StepForm';
import ToolHeader from '../../../components/ToolHeader';
import RideReviews from '../../../components/RideReviews';
import { useAuth } from '../../../contexts/AuthContext';
import { canGoBackInApp } from '../../../hooks/useAppNavigationHistory';
import { useCatalogCopy } from '../../../hooks/useCatalogCopy';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
import { categoryName } from '../../../lib/categoryName';
import { supabase } from '../../../lib/supabaseClient';

const FIELDS = 'id,name,tavvy_subcategory,city,park_name,cover_image_url,photos,description,duration_minutes,min_height_inches,thrill_level,gets_wet,single_rider,child_swap,lightning_lane,indoor_outdoor,accessibility,age_recommendation,motion_sickness';
const THRILL: Record<string, string> = { mild: 'Gentle', moderate: 'Moderate', thrilling: 'Thrilling', extreme: 'Extreme' };
const AGES: Record<string, string> = { all_ages: 'All ages', '3+': 'Ages 3 and up', '4+': 'Ages 4 and up', '6+': 'Ages 6 and up', '8+': 'Ages 8 and up', '10+': 'Ages 10 and up', 'teens+': 'Teens and adults' };
const WET: Record<string, string> = { light_splash: 'You may get splashed', soaked: 'You will get soaked' };
const WHERE: Record<string, string> = { indoor: 'Inside', outdoor: 'Outside', both: 'Inside and outside' };
const SICK: Record<string, string> = { low: 'Low risk', mild: 'Low risk', medium: 'Some risk', moderate: 'Some risk', high: 'High risk', severe: 'High risk' };
const LINE: Record<string, string> = { individual_ll: 'You can pay to skip the regular line on this ride', multi_pass: 'Part of the Lightning Lane Multi Pass', virtual_queue: 'Uses a virtual line', standby_only: 'Regular line only' };
const ACCESS: Record<string, string> = { fully_accessible: 'Fully accessible', wheelchair_accessible: 'Wheelchair accessible', ecv_to_wheelchair: 'You need to move from a scooter to a wheelchair', must_transfer: 'You need to move out of your wheelchair to ride' };
const photosOf = (place: any): string[] => Array.from(new Set<string>([place.cover_image_url, ...(Array.isArray(place.photos) ? place.photos : []).map((photo: any) => typeof photo === 'string' ? photo : photo?.url || photo?.photo_url)].filter((url: any) => typeof url === 'string' && /^https?:\/\//.test(url)))).slice(0, 8);

export default function RidePage() {
  const copy = useReleaseCopy(), word = useCatalogCopy(), router = useRouter(), { user } = useAuth();
  const id = typeof router.query.id === 'string' ? router.query.id : '', fromPark = typeof router.query.park === 'string' ? router.query.park : '';
  const [ride, setRide] = useState<any>(null), [state, setState] = useState<'loading' | 'ready' | 'error'>('loading'), [retry, setRetry] = useState(0), [picked, setPicked] = useState(''), [shared, setShared] = useState('');
  useEffect(() => {
    if (!router.isReady) return;
    let live = true; setRide(null); setPicked(''); setShared(''); setState('loading');
    void (async () => { try {
      const { data, error } = await supabase.from('places').select(FIELDS).eq('id', id).maybeSingle();
      if (error && error.code !== '22P02') throw error; // 22P02: the address is not a ride id at all.
      if (live) { setRide(data || null); setState('ready'); }
    } catch (error) { console.error('[ride]', error); if (live) setState('error'); } })();
    return () => { live = false; };
  }, [id, router.isReady, retry]);
  const review = () => { const to = `/app/add-review?${new URLSearchParams({ placeId: ride.id, placeName: ride.name, primaryCategory: 'attraction', ...(ride.tavvy_subcategory ? { subcategory: ride.tavvy_subcategory } : {}) })}`; void router.push(user ? to : `/app/login?redirect=${encodeURIComponent(to)}`); };
  const share = async () => {
    const url = `${window.location.origin}/app/ride/${ride.id}`; setShared('');
    try { if (navigator.share) await navigator.share({ title: ride.name, url }); else { await navigator.clipboard.writeText(url); setShared('Link copied'); } } catch (error) { if ((error as Error).name !== 'AbortError') setShared('The link could not be shared. Please try again.'); }
  };
  const known = (words: Record<string, string>, value?: string | null) => value && words[value] ? copy(words[value]) : '';
  const photos = ride ? photosOf(ride) : [], park = ride?.park_name || fromPark || ride?.city || '', inches = Number(ride?.min_height_inches) || 0, minutes = Number(ride?.duration_minutes) || 0, sick = ride?.motion_sickness && ride.motion_sickness !== 'none' ? String(ride.motion_sickness) : '';
  const facts = !ride ? [] : ([
    ['Kind of ride', ride.tavvy_subcategory ? word(categoryName(ride.tavvy_subcategory)) : ''],
    ['How thrilling', known(THRILL, ride.thrill_level) || categoryName(ride.thrill_level)],
    ['Height', inches ? copy('At least {{inches}} inches ({{cm}} cm)').replace('{{inches}}', String(inches)).replace('{{cm}}', String(Math.ceil(inches * 2.54))) : ''],
    ['Good for', known(AGES, ride.age_recommendation)],
    ['How long', minutes ? copy('About {{count}} minutes').replace('{{count}}', String(minutes)) : ''],
    ['Water', known(WET, ride.gets_wet)],
    ['Motion sickness', known(SICK, sick) || categoryName(sick)],
    ['Inside or outside', known(WHERE, ride.indoor_outdoor)],
    ['Waiting in line', [known(LINE, ride.lightning_lane), ride.single_rider ? copy('There is a line for people riding alone') : '', ride.child_swap ? copy('Parents can take turns while one stays with a child') : ''].filter(Boolean).join('\n')],
    ['Wheelchairs', known(ACCESS, ride.accessibility)],
  ] as [string, string][]).filter(([, value]) => !!value);
  return <AppLayout hideTabBar><Head><title>{`${ride?.name || copy('Rides')} | Tavvy`}</title>{ride && <meta name="description" content={ride.description || [ride.name, park].filter(Boolean).join(', ')} />}</Head>
    <ToolHeader title="Rides" onBack={() => { if (canGoBackInApp()) router.back(); else void router.push('/app/rides'); }} />
    <div className="ride"><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section>
      {state === 'loading' ? <p className="hint" role="status">{copy('Loading…')}</p> : state === 'error' ? <><p className="note" role="alert">{copy('We could not load this. Check your internet and try again.')}</p><button type="button" className="text" onClick={() => setRetry(retry + 1)}>{copy('Try again')}</button></>
        : !ride ? <><h1>{copy('This ride is no longer listed')}</h1><button type="button" className="main" onClick={() => void router.push('/app/rides')}>{copy('See other rides')}</button></>
        : <div className={photos.length ? 'halves' : 'one'}>
          {!!photos.length && <div><img className="cover" src={picked || photos[0]} alt={ride.name} />{photos.length > 1 && <div className="thumbs">{photos.map((url, n) => <button type="button" key={url} aria-label={`${copy('Photo')} ${n + 1}`} aria-pressed={url === (picked || photos[0])} onClick={() => setPicked(url)}><img src={url} alt="" /></button>)}</div>}</div>}
          <div>{park && <p className="kicker">{park}</p>}<h1>{ride.name}</h1>{ride.description && <p className="about">{ride.description}</p>}
            {!!facts.length && <dl>{facts.map(([label, value]) => <div key={label}><dt>{copy(label)}</dt><dd>{value}</dd></div>)}</dl>}
            <h2>{copy('What people say')}</h2><div className="said-box"><RideReviews id={ride.id} subcategory={ride.tavvy_subcategory || undefined} /></div>
            <button type="button" className="main" onClick={review}>{copy('Tell people how it was')}</button>
            <button type="button" className="text skip" onClick={() => void share()}>{copy('Share')}</button>{shared && <p className="hint center" role="status">{copy(shared)}</p>}</div></div>}
    </section></StepForm></div>
    <style jsx global>{`
.ride .ask section{max-width:1080px}
.ride .search,.ride .main,.ride .note{max-width:600px;box-sizing:border-box}.ride .main{display:block;margin-inline:auto}
.ride .events{margin-top:16px}.ride .events small{display:block;line-height:1.4}
.ride .strip{flex-wrap:nowrap;overflow-x:auto;margin:14px -20px 0;padding:2px 20px;scrollbar-width:none}.ride .strip::-webkit-scrollbar{display:none}.ride .strip .chip{flex:none}
.ride a:focus-visible{outline:3px solid var(--link);outline-offset:2px}
@media(min-width:760px){.ride .events{grid-template-columns:repeat(auto-fill,minmax(310px,1fr))}.ride .strip{flex-wrap:wrap;margin-inline:0;padding-inline:0}}
.ride .one{max-width:600px;margin-inline:auto}.ride .cover{display:block;height:230px;margin-bottom:10px}.ride .about{white-space:pre-line;margin-bottom:20px}
.ride .thumbs{display:flex;gap:9px;overflow-x:auto;margin-bottom:20px;padding-bottom:4px}.ride .thumbs button{flex:none;padding:0;width:76px;height:60px;border:2px solid transparent;border-radius:16px;overflow:hidden;background:none;cursor:pointer}.ride .thumbs [aria-pressed=true]{border-color:var(--link)}.ride .thumbs img{display:block;width:100%;height:100%;object-fit:cover}
.ride dl{display:grid;gap:14px;margin:0;padding:18px;border-radius:20px;background:var(--panel)}.ride dt{font-size:15px;color:var(--muted)}.ride dd{margin:2px 0 0;font-size:17px;line-height:1.4;white-space:pre-line}
.ride .said-box{border-radius:20px;padding:10px 18px;background:var(--panel)}
@media(min-width:1000px){.ride .halves{display:grid;grid-template-columns:1fr 1fr;gap:36px;align-items:start}.ride .halves .cover{height:420px;max-height:none}}
    `}</style></AppLayout>;
}
export const getServerSideProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
