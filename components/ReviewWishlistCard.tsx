/** "Add a place", and a short way to tell us what people want on Tavvy next. */
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { FiCheck, FiChevronRight, FiMessageSquare, FiPlus } from 'react-icons/fi';
import { useAuth } from '../contexts/AuthContext';
import { useReleaseCopy } from '../hooks/useReleaseCopy';
import { REVIEW_WISHLIST_CATEGORIES, submitReviewWishlist } from '../lib/reviewWishlist';

const DONE_KEY = '@tavvy_review_wishlist_done';
export default function ReviewWishlistCard() {
  const { user } = useAuth(), copy = useReleaseCopy(), router = useRouter();
  const [open, setOpen] = useState(false), [done, setDone] = useState(false), [missing, setMissing] = useState(''), [categories, setCategories] = useState<string[]>([]), [sending, setSending] = useState(false), [error, setError] = useState('');
  useEffect(() => { try { if (localStorage.getItem(DONE_KEY)) setDone(true); } catch { /* private window */ } }, []);
  async function send(event: React.FormEvent) {
    event.preventDefault(); if (sending) return; setSending(true); setError('');
    try {
      await submitReviewWishlist({ platform: 'web', userId: user?.id ?? null, missingPlaces: missing, productCategories: categories, locale: router.locale });
      setDone(true); setOpen(false);
      try { localStorage.setItem(DONE_KEY, new Date().toISOString()); } catch { /* private window */ }
    } catch (problem) { setError((problem as Error).message); } finally { setSending(false); }
  }
  return <section>
    <h2>{copy('Is something missing?')}</h2>
    <div className="list">
      <Link className="row plain" href="/app/add" locale={router.locale}><FiPlus size={23} aria-hidden="true" /><span><b>{copy('Add a place')}</b><small>{copy('A restaurant, a ride, even a public restroom.')}</small></span><FiChevronRight size={21} aria-hidden="true" /></Link>
      {done ? <p className="row plain" role="status"><FiCheck size={23} aria-hidden="true" /><span><b>{copy('Thank you')}</b><small>{copy('We read every answer.')}</small></span></p>
        : !open && <button type="button" className="row plain" onClick={() => setOpen(true)}><FiMessageSquare size={21} aria-hidden="true" /><span><b>{copy('Tell us what you want next')}</b><small>{copy('One short question.')}</small></span><FiChevronRight size={21} aria-hidden="true" /></button>}
    </div>
    {open && !done && <form className="wish" onSubmit={send}>
      <label htmlFor="wish-text">{copy('What would you like to see on Tavvy?')}</label>
      <textarea id="wish-text" className="field" rows={3} maxLength={1000} value={missing} onChange={event => setMissing(event.target.value)} />
      <p className="hint">{copy('Would you review things like these too?')}</p>
      <div className="chips">{REVIEW_WISHLIST_CATEGORIES.map(item => { const on = categories.includes(item.id); return <button key={item.id} type="button" className="chip" aria-pressed={on} onClick={() => setCategories(old => on ? old.filter(id => id !== item.id) : [...old, item.id])}>{copy(item.label)}</button>; })}</div>
      {error && <p className="note" role="alert">{copy(error)}</p>}
      <button className="main" disabled={sending || (!missing.trim() && !categories.length)}>{copy(sending ? 'Sending…' : 'Send')}</button>
      <button type="button" className="text" onClick={() => setOpen(false)}>{copy('Not now')}</button>
    </form>}
  </section>;
}
