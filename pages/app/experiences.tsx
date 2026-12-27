/** Days out people put together from real places. */
import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoChevronForward, IoMapOutline, IoSearch } from 'react-icons/io5';
import AppLayout from '../../components/AppLayout';
import StepForm from '../../components/StepForm';
import ToolHeader from '../../components/ToolHeader';
import { useAuth } from '../../contexts/AuthContext';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { ExperiencePath, loadExperiencePaths, loadOwnedExperiencePaths, matchesPath } from '../../lib/experiencePaths';
import { planLength } from '../../lib/planLength';
import { supabase } from '../../lib/supabaseClient';

export default function ExperiencesPage() {
  const copy = useReleaseCopy(), router = useRouter(), { user } = useAuth();
  const [all, setAll] = useState<ExperiencePath[]>([]), [owned, setOwned] = useState<ExperiencePath[]>([]), [state, setState] = useState<'loading' | 'ready' | 'error'>('loading'), [mineFailed, setMineFailed] = useState(false), [retry, setRetry] = useState(0), [text, setText] = useState('');
  useEffect(() => { let live = true; setState('loading'); loadExperiencePaths(supabase).then(rows => { if (live) { setAll(rows); setState('ready'); } }).catch(() => { if (live) setState('error'); }); return () => { live = false; }; }, [retry]);
  useEffect(() => { let live = true; setOwned([]); setMineFailed(false); if (user) loadOwnedExperiencePaths(supabase, user.id).then(rows => { if (live) setOwned(rows); }).catch(() => { if (live) setMineFailed(true); }); return () => { live = false; }; }, [user?.id, retry]);
  const others = all.filter(path => path.owner_id !== user?.id || !user), shown = others.filter(path => matchesPath(path, text));
  const card = (path: ExperiencePath, priv = false) => <Link key={path.id} href={`/app/experience/${path.id}`} className="kind"><span className="sq">{path.cover_image_url ? <img src={path.cover_image_url} alt="" /> : <IoMapOutline size={22} />}</span><span className="tx"><b>{path.title}</b><small>{[priv && !path.is_published && copy('Only you can see it'), planLength(path.duration_minutes) && copy(planLength(path.duration_minutes)), path.description].filter(Boolean).join(' · ')}</small></span><IoChevronForward size={18} aria-hidden /></Link>;
  return <AppLayout><Head><title>{`${copy('Experiences')} | Tavvy`}</title><meta name="description" content="Days out made of real places, in order." /></Head><ToolHeader title="Experiences" />
    <StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section className="days">
      <h1>{copy('Good days out, already planned')}</h1><p className="hint lead">{copy('A few places worth doing together, in the right order.')}</p>
      {others.length > 6 && <label className="search"><IoSearch size={20} /><input aria-label={copy('Search')} placeholder={copy('Search')} value={text} onChange={event => setText(event.target.value)} /></label>}
      {mineFailed && <p className="note" role="alert">{copy('We could not load your own plans.')} <button type="button" className="text" onClick={() => setRetry(retry + 1)}>{copy('Try again')}</button></p>}
      {!!owned.length && <><h2>{copy('Yours')}</h2><div className="list">{owned.map(path => card(path, true))}</div></>}
      {state === 'loading' ? <p role="status" className="hint">{copy('Loading…')}</p> : state === 'error' ? <p className="note" role="alert">{copy('We could not load this. Check your internet and try again.')} <button type="button" className="text" onClick={() => setRetry(retry + 1)}>{copy('Try again')}</button></p>
        : shown.length ? <><h2>{copy('From other people')}</h2><div className="list">{shown.map(path => card(path))}</div></>
        : <p className="note">{copy(text ? 'Nothing matches that. Try another word.' : 'Nobody has shared one yet. Yours can be the first: breakfast, a walk, a view, dinner.')}</p>}
      <button type="button" className="main" onClick={() => void router.push('/app/experience/new')}>{copy('Plan a day out')}</button>
    </section></StepForm></AppLayout>;
}
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
