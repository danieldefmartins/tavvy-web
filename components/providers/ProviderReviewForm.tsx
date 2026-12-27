/** Review a pro: what mattered most, how it went, a sentence. The rest is optional and out of the way. */
import React, { useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { PROVIDER_TAPS, ProviderTapDimension, ProviderTapKind } from '../../lib/providerReviewTaps';
import { supabase } from '../../lib/supabaseClient';

const OVERALL = ['Very poor', 'Poor', 'Mixed', 'Good', 'Excellent'], ENOUGH = 20;
export default function ProviderReviewForm({ providerId, kind, signedIn, onSaved }: { providerId: string; kind: ProviderTapKind; signedIn: boolean; onSaved: () => void }) {
  const copy = useReleaseCopy(), router = useRouter(), working = useRef(false), [open, setOpen] = useState(false), [taps, setTaps] = useState<Partial<Record<ProviderTapDimension, string>>>({}), [overall, setOverall] = useState(0), [content, setContent] = useState('');
  const [busy, setBusy] = useState(false), [problem, setProblem] = useState(''), [saved, setSaved] = useState(false), written = content.trim().length, ready = !!taps.main && !!overall && written >= ENOUGH;
  const chips = (part: ProviderTapDimension, title: string) => <><h2 id={`tap-${part}`}>{copy(title)}</h2><div className="chips" role="group" aria-labelledby={`tap-${part}`}>{PROVIDER_TAPS[kind][part].map(option => <button key={option.code} type="button" className={`chip ${taps[part] === option.code ? 'on' : ''}`} aria-pressed={taps[part] === option.code} onClick={() => setTaps(value => ({ ...value, [part]: value[part] === option.code ? undefined : option.code }))}>{copy(option.label)}</button>)}</div></>;
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); if (working.current || !ready) return;
    working.current = true; setBusy(true); setProblem('');
    try {
      const { data, error } = await supabase.rpc('submit_pro_provider_review_v1', { p_provider_id: providerId, p_rating: overall, p_title: '', p_content: content.trim(), p_main_tap: taps.main, p_good_tap: taps.good || null, p_vibe_tap: taps.vibe || null, p_heads_up_tap: taps.heads_up || null });
      if (error || typeof data !== 'string') throw error || new Error('not confirmed');
      setSaved(true); setOpen(false); onSaved();
    } catch (failure) { console.error('[pro review]', failure); setProblem('Your review could not be saved. Please try again.'); }
    finally { working.current = false; setBusy(false); }
  };
  if (saved) return <p className="note" role="status">{copy('Thank you. Your review is saved.')}</p>;
  if (!open) return <button type="button" className="main" onClick={() => signedIn ? setOpen(true) : void router.push({ pathname: '/app/login', query: { returnUrl: router.asPath } })}>{copy(signedIn ? 'Write a review' : 'Sign in to write a review')}</button>;
  return <form onSubmit={event => void submit(event)}>
    {chips('main', 'What mattered most?')}
    <h2 id="overall">{copy('How did it go?')}</h2><div className="chips" role="group" aria-labelledby="overall">{OVERALL.map((label, index) => <button key={label} type="button" className={`chip ${overall === index + 1 ? 'on' : ''}`} aria-pressed={overall === index + 1} onClick={() => setOverall(index + 1)}>{copy(label)}</button>)}</div>
    <h2 id="happened">{copy('What happened?')}</h2><textarea className="field" aria-labelledby="happened" rows={4} maxLength={4000} value={content} placeholder={copy('What they did for you and how it turned out')} onChange={event => setContent(event.target.value)} />{written > 0 && written < ENOUGH && <p className="hint" role="status">{copy('A few more words, please.')}</p>}
    <details><summary>{copy('Add more (optional)')}</summary>{chips('good', 'What was good?')}{chips('vibe', 'What were they like?')}{chips('heads_up', 'Anything to know before hiring?')}</details>
    {!!problem && <p className="note" role="alert">{copy(problem)}</p>}
    <button type="submit" className="main" disabled={!ready || busy}>{copy(busy ? 'Saving…' : 'Post review')}</button><button type="button" className="text skip" disabled={busy} onClick={() => setOpen(false)}>{copy('Cancel')}</button>
  </form>;
}
