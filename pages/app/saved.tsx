/** Places you saved, newest first. */
import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoBookmark, IoLocationOutline, IoSearch } from 'react-icons/io5';
import AppLayout from '../../components/AppLayout';
import StepForm from '../../components/StepForm';
import { useAuth } from '../../contexts/AuthContext';
import { useCatalogCopy } from '../../hooks/useCatalogCopy';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { SavedPlace, listSavedPlaces, removeSavedPlace, restoreSavedPlace } from '../../lib/savedPlaces';
import { supabase } from '../../lib/supabaseClient';

export default function SavedPage() {
  const copy = useReleaseCopy(), word = useCatalogCopy(), router = useRouter(), { user, loading: checking } = useAuth();
  const [places, setPlaces] = useState<SavedPlace[]>([]), [state, setState] = useState<'loading' | 'ready' | 'error'>('loading'), [retry, setRetry] = useState(0), [text, setText] = useState(''), [gone, setGone] = useState<SavedPlace | null>(null), [problem, setProblem] = useState('');
  useEffect(() => { let live = true; setPlaces([]); setGone(null); if (!user) return; setState('loading'); listSavedPlaces(supabase, user.id).then(rows => { if (live) { setPlaces(rows); setState('ready'); } }).catch(() => { if (live) setState('error'); }); return () => { live = false; }; }, [user?.id, retry]);
  const put = (place: SavedPlace) => setPlaces(rows => rows.some(row => row.key === place.key) ? rows : [...rows, place].sort((a, b) => b.savedAt.localeCompare(a.savedAt)));
  const remove = async (place: SavedPlace) => { if (!user) return; setProblem(''); setPlaces(rows => rows.filter(row => row.key !== place.key)); setGone(place); try { await removeSavedPlace(supabase, user.id, place.placeId, place.source); } catch { put(place); setGone(null); setProblem('That did not save. Check your internet and try again.'); } };
  const undo = async () => { if (!user || !gone) return; const place = gone; setGone(null); put(place); try { await restoreSavedPlace(supabase, user.id, place); } catch { setPlaces(rows => rows.filter(row => row.key !== place.key)); setProblem('That did not save. Check your internet and try again.'); } };
  const query = text.trim().toLowerCase(), shown = places.filter(place => `${place.name} ${place.category} ${place.where}`.toLowerCase().includes(query));
  return <AppLayout><Head><title>{`${copy('Saved')} | Tavvy`}</title></Head><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section style={{ paddingTop: 16 }}>
    <h1>{copy('Saved')}</h1>
    {!user && !checking ? <><p className="hint lead">{copy('Keep the places you want to go to. They show up here, on your phone and on the web.')}</p><button type="button" className="main" onClick={() => void router.push('/app/login?redirect=%2Fapp%2Fsaved')}>{copy('Sign in')}</button></>
      : checking || state === 'loading' ? <p role="status" className="hint">{copy('Loading…')}</p>
      : state === 'error' ? <p className="note" role="alert">{copy('We could not load this. Check your internet and try again.')} <button type="button" className="text" onClick={() => setRetry(retry + 1)}>{copy('Try again')}</button></p>
      : !places.length && !gone ? <><p className="note">{copy('Nothing saved yet. Tap Save on any place and it will be here.')}</p><button type="button" className="main" onClick={() => void router.push('/app')}>{copy('Find a place')}</button></>
      : <>{places.length > 6 && <label className="search"><IoSearch size={20} /><input aria-label={copy('Search')} placeholder={copy('Search')} value={text} onChange={event => setText(event.target.value)} /></label>}
        <div className="list tight">{shown.map(place => <div key={place.key} className="kept"><Link href={`/app/place/${encodeURIComponent(place.placeId)}`}><span className="pic">{place.photo ? <img src={place.photo} alt="" loading="lazy" /> : <IoLocationOutline size={24} />}</span><span className="tx"><b>{place.name}</b><small>{[place.category && word(place.category), place.where].filter(Boolean).join(' · ')}</small></span></Link><button type="button" aria-label={`${copy('Remove')}: ${place.name}`} onClick={() => void remove(place)}><IoBookmark size={22} /></button></div>)}</div>
        {!!query && !shown.length && <p className="note">{copy('Nothing matches that. Try another word.')}</p>}</>}
    {!!problem && <p className="note" role="alert">{copy(problem)}</p>}
    {gone && <div className="note undo" role="status"><span>{gone.name} · {copy('Removed')}</span><button type="button" className="text" onClick={() => void undo()}>{copy('Undo')}</button></div>}
  </section></StepForm></AppLayout>;
}
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
