/** Every review of a place, newest first. */
import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import ContentSafetyActions, { CONTENT_SAFETY_CHANGED } from '../../../../components/ContentSafetyActions';
import StepForm from '../../../../components/StepForm';
import ToolHeader from '../../../../components/ToolHeader';
import AppLayout from '../../../../components/AppLayout';
import { useAuth } from '../../../../contexts/AuthContext';
import { useReviewWord } from '../../../../hooks/useCatalogCopy';
import { useReleaseCopy } from '../../../../hooks/useReleaseCopy';
import { contentSafetyHeaders } from '../../../../lib/contentSafety';
import { reviewDateLabel } from '../../../../lib/placePresentation';

type Review = { id: string; reviewId: string; date: string; dateSource?: string; recordedAt?: string; isEdit?: boolean; name: string; note: string | null; signals: { label: string; category: string }[] };
type Answer = { place: { id: string; name: string }; total: number; page: number; reviews: Review[] };
const GROUPS = [['good', 'Good'], ['vibe', 'Feels like'], ['headsup', 'Know before you go']] as const;
export default function PlaceReviews() {
  const copy = useReleaseCopy(), said = useReviewWord(), router = useRouter(), id = String(router.query.id || ''), { user } = useAuth();
  const [page, setPage] = useState(0), [refresh, setRefresh] = useState(0), [rows, setRows] = useState<Review[]>([]), [info, setInfo] = useState<Answer | null>(null), [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  useEffect(() => { const changed = () => { setPage(0); setRefresh(value => value + 1); }; window.addEventListener(CONTENT_SAFETY_CHANGED, changed); return () => window.removeEventListener(CONTENT_SAFETY_CHANGED, changed); }, []);
  useEffect(() => {
    if (!id) return; const stop = new AbortController(); setState('loading'); if (!page) setRows([]);
    contentSafetyHeaders().then(headers => fetch(`/api/place/${encodeURIComponent(id)}/reviews?page=${page}`, { headers, signal: stop.signal })).then(answer => { if (!answer.ok) throw new Error(); return answer.json(); })
      .then((answer: Answer) => { setInfo(answer); setRows(before => { const seen = new Set(page ? before.map(row => row.id) : []); return [...(page ? before : []), ...answer.reviews.filter(row => !seen.has(row.id))]; }); setState('ready'); })
      .catch(error => { if (error?.name !== 'AbortError') setState('error'); });
    return () => stop.abort();
  }, [id, page, refresh, user?.id]);
  const name = info?.place.name || copy('Reviews'), place = `/app/place/${encodeURIComponent(id)}`, more = !!info && (page + 1) * 20 < info.total;
  return <AppLayout><Head><title>{`${name} | Tavvy`}</title></Head><ToolHeader title="Reviews" onBack={() => void router.push(place)} /><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section className="said">
    <h1>{name}</h1>
    {rows.map(row => <article key={row.id}><p className="by"><b>{row.name === 'Tavvy member' ? copy(row.name) : row.name}</b><time dateTime={row.date}>{row.isEdit ? `${copy('Edited')} · ` : ''}{reviewDateLabel(row.date, row.dateSource, router.locale)}</time></p>{row.note && <p className="words">{row.note}</p>}
      {GROUPS.map(([kind, title]) => { const labels = Array.from(new Set(row.signals.filter(signal => signal.category === kind).map(signal => said(signal.label)))); return !!labels.length && <p key={kind} className={kind}><small>{copy(title)}</small>{labels.join(', ')}</p>; })}
      <ContentSafetyActions kind="place_review" contentId={row.reviewId} compact /></article>)}
    {state === 'loading' && <p role="status" className="hint">{copy('Loading…')}</p>}
    {state === 'error' && <p className="note" role="alert">{copy('We could not load this. Check your internet and try again.')} <button type="button" className="text" onClick={() => setRefresh(refresh + 1)}>{copy('Try again')}</button></p>}
    {state === 'ready' && !rows.length && <><p className="note">{copy('No reviews yet. Yours can be the first.')}</p><button type="button" className="main" onClick={() => void router.push(`${place}?review=1`)}>{copy('Write a review')}</button></>}
    {state === 'ready' && more && <button type="button" className="main soft" onClick={() => setPage(page + 1)}>{copy('Show more')}</button>}
  </section></StepForm></AppLayout>;
}
export const getServerSideProps = async ({ locale }: { locale?: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
