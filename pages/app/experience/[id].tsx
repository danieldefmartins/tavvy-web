/** One day out: its stops in order, each one tap from its page. */
import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoChevronForward } from 'react-icons/io5';
import AppLayout from '../../../components/AppLayout';
import ExperiencePathEditor from '../../../components/ExperiencePathEditor';
import StepForm from '../../../components/StepForm';
import ToolHeader from '../../../components/ToolHeader';
import { useAuth } from '../../../contexts/AuthContext';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
import { ExperiencePath, ExperienceStop, loadEditableExperiencePath, loadExperiencePath, loadExperienceStops } from '../../../lib/experiencePaths';
import { planLength } from '../../../lib/planLength';
import { supabase } from '../../../lib/supabaseClient';

export default function ExperienceDetail() {
  const router = useRouter(), copy = useReleaseCopy(), { user } = useAuth(), id = typeof router.query.id === 'string' ? router.query.id : '';
  const [path, setPath] = useState<ExperiencePath | null>(null), [stops, setStops] = useState<ExperienceStop[]>([]), [loading, setLoading] = useState(true), [error, setError] = useState(false), [retry, setRetry] = useState(0), [copied, setCopied] = useState(false);
  const editing = id === 'new' || router.query.edit === '1';
  useEffect(() => {
    if (!router.isReady || editing) return;
    let active = true; setLoading(true); setError(false); setPath(null); setStops([]);
    (async () => {
      try {
        const owned = user ? await loadEditableExperiencePath(supabase, id, user.id) : null, result = owned || await loadExperiencePath(supabase, id), items = result ? await loadExperienceStops(supabase, id) : [];
        if (active) { setPath(result); setStops(items); }
      } catch { if (active) setError(true); } finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [id, editing, router.isReady, retry, user?.id]);
  const share = async () => {
    const url = `${window.location.origin}/app/experience/${id}`;
    try { if (navigator.share) await navigator.share({ title: path?.title, url }); else { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2500); } } catch { /* The person closed the share menu. */ }
  };
  const mine = !!user && user.id === path?.owner_id;
  return <AppLayout><Head><title>{`${path?.title || copy('Experiences')} | Tavvy`}</title></Head><ToolHeader title="Experiences" onBack={() => void router.push('/app/experiences')} />
    <StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}>
      {editing ? router.isReady && <ExperiencePathEditor pathId={id} onCancel={() => void (id === 'new' ? router.push('/app/experiences') : router.replace(`/app/experience/${id}`))} onSaved={savedId => { setRetry(value => value + 1); void router.replace(`/app/experience/${savedId}?saved=1`); }} />
        : <section className="day">{loading ? <p role="status" className="hint">{copy('Loading…')}</p>
          : error ? <><p className="note" role="alert">{copy('We could not load this. Check your internet and try again.')}</p><button type="button" className="main" onClick={() => setRetry(value => value + 1)}>{copy('Try again')}</button></>
          : !path ? <><h1>{copy('This one is not here')}</h1><p className="hint">{copy('It may be private or deleted.')}</p><button type="button" className="main" onClick={() => void router.push('/app/experiences')}>{copy('See all experiences')}</button></>
          : <>{router.query.saved === '1' && <p className="note saved" role="status">{copy(path.is_published ? 'Saved. Anyone with the link can see it.' : 'Saved. Only you can see it.')}</p>}
            {path.cover_image_url && <img className="cover" src={path.cover_image_url} alt="" />}
            <p className="kicker">{[copy(stops.length === 1 ? '1 stop' : '{{count}} stops').replace('{{count}}', String(stops.length)), planLength(path.duration_minutes) && copy(planLength(path.duration_minutes))].filter(Boolean).join(' · ')}</p><h1>{path.title}</h1>{path.description && <p className="about">{path.description}</p>}
            <ol className="route">{stops.map((stop, index) => <li key={stop.id}><b aria-hidden>{index + 1}</b><div>{stop.place ? <Link href={`/app/place/${stop.place_id}`}>{stop.place.name}<IoChevronForward size={17} aria-hidden /></Link> : <span>{copy('This place is no longer listed')}</span>}{stop.note && <p>{stop.note}</p>}</div></li>)}</ol>
            {path.is_published !== false && <button type="button" className="main" onClick={() => void share()}>{copy(copied ? 'Link copied' : 'Share')}</button>}
            {mine && <button type="button" className="text skip" onClick={() => void router.push(`/app/experience/${id}?edit=1`)}>{copy('Change it')}</button>}</>}</section>}
    </StepForm></AppLayout>;
}
export async function getServerSideProps({ locale }: { locale: string }) { return { props: { ...(await serverSideTranslations(locale || 'en', ['common'])) } }; }
