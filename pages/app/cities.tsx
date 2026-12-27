/** Every city we have a page for. The ones we picked come first, then the biggest. */
import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoBusinessOutline, IoSearch } from 'react-icons/io5';
import AppLayout from '../../components/AppLayout';
import StepForm from '../../components/StepForm';
import ToolHeader from '../../components/ToolHeader';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { CityRecord, loadActiveCities, matchesCity } from '../../lib/cities';
import { supabase } from '../../lib/supabaseClient';

const PAGE = 24;
/** The first sentence, cut at a word when it is long. */
const oneLine = (text?: string) => {
  const all = (text || '').replace(/\s+/g, ' ').trim(), first = all.match(/^.{20,}?[.!?](?=\s|$)/)?.[0] || all;
  return first.length <= 64 ? first : `${first.slice(0, 63).replace(/[\s,;:]*\S*$/, '')}…`;
};
const where = (city: CityRecord) => Array.from(new Set([city.state || city.region, city.country].filter(Boolean))).join(', ');
const photo = (city: CityRecord) => city.cover_image_url || city.thumbnail_image_url;

export default function CitiesPage() {
  const copy = useReleaseCopy();
  const [cities, setCities] = useState<CityRecord[]>([]), [state, setState] = useState<'loading' | 'ready' | 'error'>('loading'), [retry, setRetry] = useState(0), [text, setText] = useState(''), [count, setCount] = useState(PAGE);
  useEffect(() => { let live = true; setState('loading'); loadActiveCities(supabase).then(rows => { if (live) { setCities(rows); setState('ready'); } }).catch(() => { if (live) setState('error'); }); return () => { live = false; }; }, [retry]);
  const picked = text.trim() ? [] : cities.filter(city => city.is_featured), shown = cities.filter(city => !picked.includes(city) && (!text.trim() || matchesCity(city, text)));
  return <AppLayout><Head><title>{`${copy('Cities')} | Tavvy`}</title><meta name="description" content="Explore cities on Tavvy" /></Head><ToolHeader title="Cities" />
    <div className="cities"><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section>
      <h1>{copy('Get to know a new city.')}</h1>
      {state === 'loading' ? <p className="hint" role="status">{copy('Loading…')}</p> : state === 'error' ? <><p className="note" role="alert">{copy('We could not load this. Check your internet and try again.')}</p><button type="button" className="text" onClick={() => setRetry(retry + 1)}>{copy('Try again')}</button></>
        : !cities.length ? <p className="note">{copy('There are no cities here yet.')}</p>
        : <><label className="search"><IoSearch size={20} /><input type="search" aria-label={copy('Search cities')} placeholder={copy('City, state or country')} value={text} onChange={event => { setText(event.target.value); setCount(PAGE); }} /></label>
          {!!picked.length && <div className="picked">{picked.map(city => <Link key={city.id} href={`/app/city/${city.id}`}><span className="big">{photo(city) ? <img src={photo(city)} alt="" loading="lazy" /> : <IoBusinessOutline size={34} />}</span><b>{city.name}</b><small>{city.state || city.region || city.country}</small>{city.culture && <span className="why">{oneLine(city.culture)}</span>}</Link>)}</div>}
          {!!shown.length && <div className="events">{shown.slice(0, count).map(city => <Link key={city.id} href={`/app/city/${city.id}`}><span className="pic">{photo(city) ? <img src={photo(city)} alt="" loading="lazy" /> : <IoBusinessOutline size={26} />}</span><span className="tx"><b>{city.name}</b><small>{where(city)}</small></span></Link>)}</div>}
          {shown.length > count && <button type="button" className="main soft" onClick={() => setCount(count + PAGE)}>{copy('Show more')}</button>}
          {!shown.length && !picked.length && <><p className="note">{copy('Nothing matches that. Try another word.')}</p><button type="button" className="main" onClick={() => setText('')}>{copy('Show all cities')}</button></>}</>}
    </section></StepForm></div>
    <style jsx global>{`
.cities .ask section{max-width:1080px}
.cities .search,.cities .main,.cities .note{max-width:600px;box-sizing:border-box}.cities .main{display:block;margin-inline:auto}
.cities .events{margin-top:16px}.cities .events small{display:block;line-height:1.4}
.cities .strip{flex-wrap:nowrap;overflow-x:auto;margin:14px -20px 0;padding:2px 20px;scrollbar-width:none}.cities .strip::-webkit-scrollbar{display:none}.cities .strip .chip{flex:none}
.cities a:focus-visible{outline:3px solid var(--link);outline-offset:2px}
@media(min-width:760px){.cities .events{grid-template-columns:repeat(auto-fill,minmax(310px,1fr))}.cities .strip{flex-wrap:wrap;margin-inline:0;padding-inline:0}}
.cities .picked{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x proximity;margin:16px -20px 0;padding:2px 20px 4px;scrollbar-width:none}
.cities .picked::-webkit-scrollbar{display:none}
.cities .picked a{flex:none;width:260px;scroll-snap-align:center;box-sizing:border-box;padding:10px 10px 16px;border-radius:22px;background:var(--panel);color:var(--text);text-decoration:none}
.cities .picked .big{display:grid;place-items:center;height:150px;border-radius:14px;overflow:hidden;background:var(--tint);color:var(--link);margin-bottom:12px}
.cities .picked img{width:100%;height:100%;object-fit:cover}
.cities .picked b,.cities .picked small,.cities .picked .why{display:block;padding-inline:8px}
.cities .picked b{font-size:19px;line-height:1.25}
.cities .picked small{font-size:15px;color:var(--muted);margin-top:2px}
.cities .picked .why{font-size:15px;line-height:1.4;margin-top:8px}
@media(min-width:760px){.cities .picked{margin-inline:0;padding-inline:2px}}
    `}</style></AppLayout>;
}
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
