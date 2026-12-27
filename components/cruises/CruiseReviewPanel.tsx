/** What people say about the ship as a whole, and the form to add your own trip. */
import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import ContentSafetyActions, { CONTENT_SAFETY_CHANGED } from '../ContentSafetyActions';
import PlaceReviewGrid from '../PlaceReviewGrid';
import ReviewChoices from '../ReviewChoices';
import { useAuth } from '../../contexts/AuthContext';
import { useReviewWord } from '../../hooks/useCatalogCopy';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { CruiseShip } from '../../lib/cruises/catalog';
import { CruiseReview, CruiseSignal, fetchCruiseEvidence, fetchCruiseReviews, fetchCruiseSignals, saveCruiseVisit } from '../../lib/cruises/reviews';
import { PlaceEvidence } from '../../lib/placeEvidence';
import { buildPlaceReviewSummary } from '../../lib/placeReviewSummary';
import { cruiseDay } from './words';

const GROUPS = [['best_for', 'Good', 'good'], ['vibe', 'Feels like', 'vibe'], ['heads_up', 'Know before you go', 'headsup']] as const;
/** The server's own wording is not for people, so only these messages are shown as they are. */
const KNOWN = ['Choose a valid sailing date that is not in the future.', 'Sign in to share your experience.'];
export default function CruiseReviewPanel({ ship }: { ship: CruiseShip }) {
  const router = useRouter(), { user } = useAuth(), copy = useReleaseCopy(), said = useReviewWord();
  const [evidence, setEvidence] = useState<PlaceEvidence | null>(null), [reviews, setReviews] = useState<CruiseReview[]>([]), [total, setTotal] = useState(0), [error, setError] = useState(false), [loading, setLoading] = useState(true), [refresh, setRefresh] = useState(0);
  const [topic, setTopic] = useState<string | null>(null), [loadingMore, setLoadingMore] = useState(false), [moreFailed, setMoreFailed] = useState(false);
  const generation = useRef(0), pagination = useRef<number | null>(null), formGeneration = useRef(0), saveLock = useRef(false);
  const [open, setOpen] = useState(false), [signals, setSignals] = useState<CruiseSignal[]>([]), [signalsFailed, setSignalsFailed] = useState(false), [selected, setSelected] = useState<Record<string, number>>({}), [date, setDate] = useState(''), [cabin, setCabin] = useState(''), [note, setNote] = useState(''), [saving, setSaving] = useState(false), [formError, setFormError] = useState(''), [message, setMessage] = useState('');
  useEffect(() => {
    let active = true; const request = ++generation.current, live = () => active && request === generation.current;
    pagination.current = null; setLoadingMore(false); setMoreFailed(false); setLoading(true); setError(false); setReviews([]); setTotal(0);
    void Promise.all([fetchCruiseEvidence(ship.universe_id), fetchCruiseReviews(ship.universe_id)]).then(([next, feed]) => { if (live()) { setEvidence(next); setReviews(feed.reviews); setTotal(feed.total); } }).catch(() => { if (live()) setError(true); }).finally(() => { if (live()) setLoading(false); });
    return () => { active = false; if (generation.current === request) generation.current++; };
  }, [ship.universe_id, refresh, user?.id]);
  useEffect(() => { const again = () => { generation.current++; setReviews([]); setTotal(0); setLoading(true); setRefresh(value => value + 1); }; window.addEventListener(CONTENT_SAFETY_CHANGED, again); return () => window.removeEventListener(CONTENT_SAFETY_CHANGED, again); }, []);
  const loadMore = async () => {
    const request = generation.current; if (pagination.current === request) return;
    pagination.current = request; setLoadingMore(true); setMoreFailed(false);
    try { const more = await fetchCruiseReviews(ship.universe_id, reviews.length); if (generation.current !== request) return; setReviews(current => [...current, ...more.reviews]); setTotal(more.total); }
    catch { if (generation.current === request) setMoreFailed(true); }
    finally { if (generation.current === request) { pagination.current = null; setLoadingMore(false); } }
  };
  useEffect(() => { if (open) document.getElementById('cruise-review-form')?.scrollIntoView({ block: 'center' }); }, [open]);
  useEffect(() => { formGeneration.current++; saveLock.current = false; setOpen(false); setSignals([]); setSignalsFailed(false); setSelected({}); setDate(''); setCabin(''); setNote(''); setSaving(false); setFormError(''); setMessage(''); setTopic(null); return () => { formGeneration.current++; }; }, [ship.universe_id, user?.id]);
  const start = async () => {
    if (!user) { await router.push('/app/login?redirect=' + encodeURIComponent(router.asPath)); return; }
    const request = formGeneration.current; setOpen(true); setFormError(''); setMessage(''); setSignalsFailed(false);
    try { const catalog = await fetchCruiseSignals(); if (request === formGeneration.current) setSignals(catalog); } catch { if (request === formGeneration.current) setSignalsFailed(true); }
  };
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); if (saveLock.current) return; saveLock.current = true;
    const request = formGeneration.current; setSaving(true); setFormError('');
    try {
      await saveCruiseVisit({ universeId: ship.universe_id, sailingDate: date, signals: Object.entries(selected).map(([signalId, intensity]) => ({ signalId, intensity })), publicNote: note, cabinCategoryId: cabin || null });
      if (request !== formGeneration.current) return;
      setSelected({}); setNote(''); setDate(''); setCabin(''); setMessage('Thank you for sharing your experience.'); setOpen(false); setRefresh(value => value + 1);
    } catch (e) { console.error('[cruise review]', e); const text = (e as Error).message; if (request === formGeneration.current) setFormError(KNOWN.includes(text) ? text : 'Your review was not saved. Please try again.'); }
    finally { if (request === formGeneration.current) { saveLock.current = false; setSaving(false); } }
  };
  const sailing = ship.operating_status === 'operating', failed = error || evidence?.dataStatus === 'unavailable';
  const shown = reviews.filter(review => !topic || review.signals?.some(signal => signal.label === topic));
  return <div className="guest-reports"><h2>{copy('What people say')}</h2>{message && <p className="note" role="status">{copy(message)}</p>}
    {loading ? <p className="hint" role="status">{copy('Loading…')}</p>
      : failed ? <p className="note" role="alert">{copy('We could not load this. Check your internet and try again.')} <button type="button" className="text" onClick={() => setRefresh(refresh + 1)}>{copy('Try again')}</button></p>
      : <>{evidence?.dataStatus === 'ready' && <div className="said-box"><PlaceReviewGrid mode="full" summary={buildPlaceReviewSummary(evidence, 'cruise_ship')} selectedTopic={topic} onSelect={(_section, next) => setTopic(next.label)} /></div>}
        {topic && <div className="chips"><button type="button" className="chip on" aria-label={copy('Take away {{name}}').replace('{{name}}', () => said(topic))} onClick={() => setTopic(null)}>{said(topic)} ×</button></div>}
        {!!total && <p className="hint">{copy('Each review is about one trip. Your trip may be different.')}</p>}
        <div className="said">{shown.map(review => <article key={review.id}><p className="by"><b>{copy('Sailed on {{date}}').replace('{{date}}', () => cruiseDay(review.sailing_date, router.locale))}</b>{review.cabin_category_name && <span>{review.cabin_category_name}</span>}</p>{review.public_note && <p className="words">{review.public_note}</p>}
          {GROUPS.map(([kind, title, look]) => { const words = (review.signals || []).filter(signal => signal.category === kind || signal.category === look).map(signal => said(signal.label) + (signal.intensity > 1 ? ` ×${signal.intensity}` : '')); return !!words.length && <p key={kind} className={look}><small>{copy(title)}</small>{words.join(', ')}</p>; })}
          <ContentSafetyActions kind="cruise_visit" contentId={review.id} compact /></article>)}</div>
        {!shown.length && (topic ? reviews.length < total && <p className="note">{copy('Nobody said that in the reviews shown here. Show more to look further.')}</p> : <p className="note">{copy(sailing ? 'No reviews yet. Yours can be the first.' : 'You can review this ship once it is sailing.')}</p>)}
        {moreFailed && <p className="note" role="alert">{copy('We could not load this. Check your internet and try again.')}</p>}
        {reviews.length < total && <button type="button" className="main soft" disabled={loadingMore} onClick={() => void loadMore()}>{copy(loadingMore ? 'Loading…' : 'Show more')}</button>}</>}
    {sailing && !open && !loading && <button type="button" className="main" onClick={() => void start()}>{copy('Tell people how it was')}</button>}
    {open && <form onSubmit={save} id="cruise-review-form"><h2>{copy('How was your cruise?')}</h2><p className="hint">{copy('This is about the whole ship. For one restaurant or shop, use its own page.')}</p>
      <label>{copy('What day did your cruise start?')}<input className="field" type="date" required max={new Date().toISOString().slice(0, 10)} value={date} onChange={event => setDate(event.target.value)} /></label>
      {ship.cabin_categories.length > 0 && <label>{copy('What kind of cabin did you have? (optional)')}<select className="field" value={cabin} onChange={event => setCabin(event.target.value)}><option value="">{copy('I would rather not say')}</option>{ship.cabin_categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
      {signalsFailed ? <p className="note" role="alert">{copy('Review words are unavailable. Please try again.')} <button type="button" className="text" onClick={() => void start()}>{copy('Try again')}</button></p> : !signals.length ? <p className="hint" role="status">{copy('Loading…')}</p> : <ReviewChoices signals={signals} subject="cruise_ship" selected={selected} onChange={setSelected} disabled={saving} maxSelections={30} />}
      <label className="gap">{copy('Say something (optional)')}<textarea className="field" maxLength={4000} rows={4} value={note} onChange={event => setNote(event.target.value)} /></label>
      <p className="hint">{copy('Everyone can read this. Leave out your cabin number and where you are now. If you already reviewed this trip, saving changes that review.')}</p>
      {formError && <p className="note" role="alert">{copy(formError)}</p>}
      <button className="main" disabled={saving || !date || !Object.keys(selected).length}>{copy(saving ? 'Saving…' : 'Save')}</button><button type="button" className="text skip" disabled={saving} onClick={() => setOpen(false)}>{copy('Cancel')}</button></form>}
    <style jsx global>{`.guest-reports .said-box{border-radius:20px;padding:10px 18px 14px;background:var(--panel)}.guest-reports .note+.said-box{margin-top:12px}/* Shared review pieces also use the name "main"; they are not buttons. */.guest-reports .review-row.main,.guest-reports section.main{display:block;max-width:none;min-height:0;margin:0;border-radius:0;background:none;color:inherit;font-size:inherit;font-weight:400;cursor:auto}.guest-reports .said{margin-top:14px}.guest-reports .said .by span{color:var(--muted);font-size:15px}.guest-reports .chips{margin-top:12px}.guest-reports .note .text{padding:0}.guest-reports form{margin-top:26px}.guest-reports form>.hint{margin:0 0 18px}.guest-reports form textarea{display:block}`}</style></div>;
}
