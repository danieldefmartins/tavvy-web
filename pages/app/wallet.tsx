/** Cards you keep from pros, ready to call, text or add to your contacts. */
import React, { useEffect, useRef, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoSearch } from 'react-icons/io5';
import AppLayout from '../../components/AppLayout';
import StepForm from '../../components/StepForm';
import ToolHeader from '../../components/ToolHeader';
import { useAuth } from '../../contexts/AuthContext';
import { useCatalogCopy } from '../../hooks/useCatalogCopy';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { supabase } from '../../lib/supabaseClient';
import { WalletCard, filterWallet, readWallet, removeWalletCard, saveWalletCard, walletCard } from '../../lib/wallet';

function addToContacts(card: WalletCard) {
  const safe = (value: string) => value.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/;/g, '\;').replace(/,/g, '\\,');
  const text = ['BEGIN:VCARD', 'VERSION:3.0', `FN:${safe(card.companyName)}`, `ORG:${safe(card.companyName)}`, card.phone && `TEL;TYPE=WORK:${safe(card.phone)}`, card.email && `EMAIL;TYPE=WORK:${safe(card.email)}`, 'END:VCARD'].filter(Boolean).join('\r\n');
  const url = URL.createObjectURL(new Blob([text], { type: 'text/vcard;charset=utf-8' })), link = document.createElement('a'); link.href = url; link.download = `${card.companyName.replace(/[^\p{L}\p{N} -]/gu, '').trim() || 'contact'}.vcf`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const hex = (value: string) => /^#[0-9a-f]{6}$/i.test(value) ? value : '#6c2496';
export default function WalletPage() { const copy = useReleaseCopy(), { user, loading } = useAuth(); return <AppLayout><Head><title>{`${copy('Wallet')} | Tavvy`}</title></Head><ToolHeader title="Wallet" /><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section>{loading ? <p role="status" className="hint">{copy('Loading…')}</p> : <Cards key={user?.id || 'guest'} userId={user?.id || null} />}</section></StepForm></AppLayout>; }
function Cards({ userId }: { userId: string | null }) {
  const copy = useReleaseCopy(), word = useCatalogCopy(), router = useRouter(), asked = typeof router.query.card === 'string' ? router.query.card : '', live = useRef(true);
  const [cards, setCards] = useState<WalletCard[]>([]), [state, setState] = useState<'loading' | 'ready' | 'error'>('loading'), [retry, setRetry] = useState(0), [offered, setOffered] = useState<WalletCard | null>(null), [open, setOpen] = useState(''), [text, setText] = useState(''), [busy, setBusy] = useState(false), [problem, setProblem] = useState(''), [gone, setGone] = useState<WalletCard | null>(null);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  useEffect(() => { let on = true; setState('loading'); readWallet(supabase, userId).then(rows => { if (on) { setCards(rows); setState('ready'); } }).catch(() => { if (on) setState('error'); }); return () => { on = false; }; }, [userId, retry]);
  useEffect(() => { let on = true; setOffered(null); if (!asked) return; supabase.from('pro_cards').select('*').eq(/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(asked) ? 'id' : 'slug', asked).maybeSingle().then(({ data }) => { if (!on) return; if (data) { setOffered(walletCard(data)); setOpen(data.id); } else setProblem('That card is not available any more.'); }); return () => { on = false; }; }, [asked]);
  const keep = async (card: WalletCard) => { if (busy) return; if (!userId) { void router.push(`/app/login?redirect=${encodeURIComponent(`/app/wallet?card=${card.id}`)}`); return; } setBusy(true); setProblem(''); try { await saveWalletCard(supabase, userId, card); if (live.current) { setCards(rows => [card, ...rows.filter(row => row.id !== card.id)]); setGone(null); } } catch { if (live.current) setProblem('That did not save. Check your internet and try again.'); } finally { if (live.current) setBusy(false); } };
  const drop = async (card: WalletCard) => { if (busy || !userId) return; setBusy(true); setProblem(''); try { await removeWalletCard(supabase, userId, card.id); if (live.current) { setCards(rows => rows.filter(row => row.id !== card.id)); setOffered(now => now?.id === card.id ? null : now); setGone(card); } } catch { if (live.current) setProblem('That did not save. Check your internet and try again.'); } finally { if (live.current) setBusy(false); } };
  const kept = (card: WalletCard) => cards.some(row => row.id === card.id), all = offered && !kept(offered) ? [offered, ...cards] : cards, shown = filterWallet(all, text);
  return <>
    {state === 'loading' && <p role="status" className="hint">{copy('Loading…')}</p>}
    {state === 'error' && <p className="note" role="alert">{copy('We could not load this. Check your internet and try again.')} <button type="button" className="text" onClick={() => setRetry(retry + 1)}>{copy('Try again')}</button></p>}
    {state === 'ready' && !all.length && !gone && <><h1>{copy('Keep the cards of pros you like')}</h1><p className="hint lead">{copy('Next time you need them, call or text with one tap.')}</p>{userId ? <button type="button" className="main" onClick={() => void router.push('/app/pros')}>{copy('Find a pro')}</button> : <button type="button" className="main" onClick={() => void router.push('/app/login?redirect=%2Fapp%2Fwallet')}>{copy('Sign in')}</button>}</>}
    {cards.length > 6 && <label className="search"><IoSearch size={20} /><input aria-label={copy('Search')} placeholder={copy('Search')} value={text} onChange={event => setText(event.target.value)} /></label>}
    <div className="stack">{shown.map(card => { const on = open === card.id, line = [card.category && word(card.category), [card.city.trim(), card.state].filter(Boolean).join(', ')].filter(Boolean).join(' · '); return <article key={card.id} style={{ background: `linear-gradient(135deg, ${hex(card.gradientColors[0])}, ${hex(card.gradientColors[1])})` }}>
      <button type="button" className="face" aria-expanded={on} onClick={() => setOpen(on ? '' : card.id)}>{card.profilePhoto ? <img src={card.profilePhoto} alt="" /> : <i aria-hidden>{card.companyName.trim().charAt(0).toUpperCase()}</i>}<span><b>{card.companyName}</b><small>{line}</small></span></button>
      {on && <div className="do">{card.phone && <><a href={`tel:${card.phone}`}>{copy('Call')}</a><a href={`sms:${card.phone}`}>{copy('Text')}</a></>}{card.email && <a href={`mailto:${card.email}`}>{copy('Email')}</a>}<button type="button" onClick={() => addToContacts(card)}>{copy('Add to contacts')}</button><button type="button" disabled={busy} onClick={() => void (kept(card) ? drop(card) : keep(card))}>{copy(kept(card) ? 'Remove' : 'Keep this card')}</button></div>}
    </article>; })}</div>
    {!!text && !shown.length && <p className="note">{copy('Nothing matches that. Try another word.')}</p>}
    {!!problem && <p className="note" role="alert">{copy(problem)}</p>}
    {gone && <div className="note undo" role="status"><span>{gone.companyName} · {copy('Removed')}</span><button type="button" className="text" disabled={busy} onClick={() => void keep(gone)}>{copy('Undo')}</button></div>}
  </>;
}
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
