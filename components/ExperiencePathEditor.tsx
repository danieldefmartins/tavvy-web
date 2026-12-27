/** Plan a day out: name it, pick the stops in order, share it. Everything else is optional. */
import React, { useState } from 'react';
import { useRouter } from 'next/router';
import { IoAdd, IoArrowDown, IoArrowUp, IoClose, IoSearch } from 'react-icons/io5';
import { useAuth } from '../contexts/AuthContext';
import { useReleaseCopy } from '../hooks/useReleaseCopy';
import { supabase } from '../lib/supabaseClient';
import { useExperienceEditor } from '../lib/useExperienceEditor';

const LONG: [string, string][] = [['120', 'A couple of hours'], ['240', 'Half a day'], ['480', 'A full day'], ['2880', 'A weekend']];
export default function ExperiencePathEditor({ pathId, onSaved, onCancel }: { pathId: string; onSaved: (id: string) => void; onCancel: () => void }) {
  const copy = useReleaseCopy(), router = useRouter(), { user, loading } = useAuth(), editor = useExperienceEditor(supabase, pathId, user?.id), { draft, setDraft } = editor;
  const [noting, setNoting] = useState<number | null>(null);
  if (loading || editor.loading) return <section><p className="hint" role="status">{copy('Loading…')}</p></section>;
  if (!user) return <section><h1>{copy('Plan a day out')}</h1><p className="hint">{copy('Pick a few places, put them in order and share them with friends. Sign in so we can save it for you.')}</p><button type="button" className="main" onClick={() => void router.push({ pathname: '/app/login', query: { returnUrl: pathId === 'new' ? '/app/experience/new' : `/app/experience/${pathId}?edit=1` } })}>{copy('Sign in')}</button></section>;
  if (editor.loadError) return <section><p className="note" role="alert">{copy(editor.loadError)}</p><button type="button" className="main" onClick={editor.retry}>{copy('Try again')}</button></section>;
  const save = async (publish: boolean) => { const id = await editor.save(publish); if (id) onSaved(id); };
  const stops = draft.stops, typed = editor.query.trim().length >= 2;
  return <section className="plan"><h1>{copy(pathId === 'new' ? 'Plan a day out' : 'Change your plan')}</h1>
    <label>{copy('Name it')}<input className="field" maxLength={200} value={draft.title} placeholder={copy('Sunday with the kids')} onChange={event => setDraft({ ...draft, title: event.target.value })} /></label>
    <h2>{copy('Stops, in order')}</h2>
    {!!stops.length && <ol className="stops">{stops.map((stop, index) => <li key={`${stop.place_id}-${index}`}><div><b aria-hidden>{index + 1}</b><span>{stop.name}</span>
        <button type="button" className="tool" aria-label={copy('Move up')} disabled={!index} onClick={() => { setNoting(null); editor.move(index, -1); }}><IoArrowUp size={19} /></button><button type="button" className="tool" aria-label={copy('Move down')} disabled={index === stops.length - 1} onClick={() => { setNoting(null); editor.move(index, 1); }}><IoArrowDown size={19} /></button><button type="button" className="tool" aria-label={copy('Remove')} onClick={() => { setNoting(null); editor.remove(index); }}><IoClose size={21} /></button></div>
      {noting === index || stop.note ? <textarea className="field" rows={2} maxLength={2000} aria-label={copy('Your tip for this stop')} placeholder={copy('Your tip for this stop')} value={stop.note} onChange={event => { setNoting(index); setDraft({ ...draft, stops: stops.map((item, n) => n === index ? { ...item, note: event.target.value } : item) }); }} /> : <button type="button" className="text" onClick={() => setNoting(index)}>{copy('Add a tip')}</button>}</li>)}</ol>}
    <label className="search"><IoSearch size={20} /><input aria-label={copy('Find a place to add')} placeholder={copy(stops.length ? 'Add another stop' : 'Find a place to add')} value={editor.query} onChange={event => editor.setQuery(event.target.value)} /></label>
    {editor.searching ? <p className="hint" role="status">{copy('Searching...')}</p> : editor.searchError ? <p className="note" role="alert">{copy(editor.searchError)} <button type="button" className="text" onClick={editor.retrySearch}>{copy('Try again')}</button></p>
      : typed && !editor.places.length ? <p className="hint">{copy('We do not have that one. Try the name and the town.')}</p>
      : !!editor.places.length && <div className="list tight">{editor.places.map(place => <button type="button" className="row" key={place.id} disabled={stops.length >= 100} onClick={() => editor.add(place)}><span className="two">{place.name}<small>{[place.city, place.region].filter(Boolean).join(', ')}</small></span><IoAdd size={22} aria-hidden /></button>)}</div>}
    <h2>{copy('How long does it take?')}</h2>
    <div className="chips">{LONG.map(([minutes, label]) => <button type="button" key={minutes} className={`chip ${draft.duration_minutes === minutes ? 'on' : ''}`} aria-pressed={draft.duration_minutes === minutes} onClick={() => setDraft({ ...draft, duration_minutes: draft.duration_minutes === minutes ? '' : minutes })}>{copy(label)}</button>)}</div>
    <details open={!!draft.description || undefined}><summary>{copy('Say something about it')}</summary><textarea className="field" rows={3} maxLength={5000} aria-label={copy('Say something about it')} value={draft.description} onChange={event => setDraft({ ...draft, description: event.target.value })} /></details>
    {!!editor.error && <p className="note" role="alert">{copy(editor.error)}</p>}
    <button type="button" className="main" disabled={editor.saving} onClick={() => void save(true)}>{copy(editor.saving ? 'Saving…' : 'Save and share')}</button>
    <button type="button" className="text skip" disabled={editor.saving} onClick={() => void save(false)}>{copy('Save just for me')}</button><button type="button" className="text skip" disabled={editor.saving} onClick={onCancel}>{copy('Cancel')}</button>
  </section>;
}
