/** Conversations with pros. One is open when the address has ?chat=, so the browser's Back works. */
import React, { useEffect, useRef, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoArrowUp, IoChevronForward, IoSearch } from 'react-icons/io5';
import AppLayout from '../../components/AppLayout';
import StepForm from '../../components/StepForm';
import ToolHeader from '../../components/ToolHeader';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { useTavvyChat } from '../../hooks/useTavvyChat';
import { chatProblem, shortWhen } from '../../lib/chatProblem';
import { blockConversation } from '../../lib/tavvyChat';

export default function MessagesPage() {
  const copy = useReleaseCopy(), router = useRouter(), open = typeof router.query.chat === 'string' ? router.query.chat : undefined, chat = useTavvyChat(open), end = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState(''), [text, setText] = useState(''), [block, setBlock] = useState<'' | 'ask' | 'busy' | 'done' | 'failed'>('');
  useEffect(() => { setDraft(''); setBlock(''); }, [open, chat.currentUserId]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [chat.messages.length]);
  type Talk = typeof chat.conversations[number];
  const who = (talk: Talk) => talk.pro_id === chat.currentUserId ? talk.customer_name || copy('Customer') : talk.provider_name || copy('Pro');
  const current = chat.conversations.find(talk => talk.id === open), query = text.trim().toLowerCase(), shown = chat.conversations.filter(talk => `${who(talk)} ${talk.last_message || ''} ${talk.project_description || ''}`.toLowerCase().includes(query));
  const refresh = () => open ? chat.fetchMessages(open) : chat.fetchConversations();
  const send = async (event: React.FormEvent) => { event.preventDefault(); if (!open || chat.sending || !draft.trim()) return; const words = draft; try { await chat.sendMessage(open, words); setDraft(now => now === words ? '' : now); } catch { /* the hook shows why and the draft stays */ } };
  const stop = async () => { if (!open || !chat.currentUserId) return; setBlock('busy'); try { await blockConversation(open, chat.currentUserId); setBlock('done'); } catch { setBlock('failed'); } };
  const problem = chat.error && <p className="note" role="alert">{copy(chatProblem(chat.error))} <button type="button" className="text" onClick={() => void refresh()}>{copy('Refresh')}</button></p>;
  return <AppLayout><Head><title>{`${copy('Messages')} | Tavvy`}</title></Head><ToolHeader title="Messages" onBack={open ? () => void router.push('/app/messages') : undefined} /><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section>
    {chat.authLoading || !router.isReady ? <p role="status" className="hint">{copy('Loading…')}</p>
      : !chat.currentUserId ? <><h1>{copy('Talk to your pros in one place')}</h1><button type="button" className="main" onClick={() => void router.push('/app/login?redirect=%2Fapp%2Fmessages')}>{copy('Sign in')}</button></>
      : !open ? <>
        {problem}
        {chat.conversations.length > 6 && <label className="search"><IoSearch size={20} /><input aria-label={copy('Search')} placeholder={copy('Search')} value={text} onChange={event => setText(event.target.value)} /></label>}
        {!chat.error && !chat.conversations.length && (chat.loading ? <p role="status" className="hint">{copy('Loading…')}</p> : <><h1>{copy('No messages yet')}</h1><p className="hint lead">{copy('Ask a pro for help and the conversation will be here.')}</p><button type="button" className="main" onClick={() => void router.push('/app/pros')}>{copy('Find a pro')}</button></>)}
        <div className="list tight">{shown.map(talk => <Link key={talk.id} href={`/app/messages?chat=${talk.id}`} className="kind"><span className="sq">{who(talk).trim().charAt(0).toUpperCase()}</span><span className="tx"><b>{who(talk)}</b><small>{talk.last_message || talk.project_description || copy('Say hello')}</small></span><small className="when">{shortWhen(talk.updated_at, router.locale || 'en')}</small><IoChevronForward size={18} aria-hidden /></Link>)}</div>
        {!!query && !shown.length && <p className="note">{copy('Nothing matches that. Try another word.')}</p>}</>
      : <>
        <h1>{current ? who(current) : copy('Conversation')}</h1>{current?.project_description && <p className="hint lead">{current.project_description}</p>}
        <div className="talk" role="log" aria-label={copy('Messages')} aria-live="polite">{chat.messages.map(message => <div key={message.id} className={message.sender_id === chat.currentUserId ? 'mine' : ''}><p>{message.content}</p><small>{shortWhen(message.created_at, router.locale || 'en')}</small></div>)}{chat.loading && !chat.messages.length && <p className="hint" role="status">{copy('Loading…')}</p>}{!chat.loading && !chat.error && !chat.messages.length && <p className="hint">{copy('Nothing here yet. Say hello.')}</p>}<div ref={end} /></div>
        {problem}
        {block === 'done' ? <p className="note" role="status">{copy('Blocked. You will not get messages from them.')}</p> : <form className="say" onSubmit={send}><textarea rows={1} aria-label={copy('Message')} placeholder={copy('Message')} value={draft} maxLength={5000} onChange={event => setDraft(event.target.value)} /><button type="submit" aria-label={copy('Send')} disabled={chat.sending || !draft.trim()}><IoArrowUp size={22} /></button></form>}
        {!!current && block === '' && <button type="button" className="text skip" onClick={() => setBlock('ask')}>{copy('Block this person')}</button>}
        {(block === 'ask' || block === 'busy') && <div className="note" role="alert">{copy('They will not be able to message you.')}<div className="chips" style={{ marginTop: 12 }}><button type="button" className="chip on" disabled={block === 'busy'} onClick={() => void stop()}>{copy('Block')}</button><button type="button" className="chip" disabled={block === 'busy'} onClick={() => setBlock('')}>{copy('Cancel')}</button></div></div>}
        {block === 'failed' && <p className="note" role="alert">{copy('That did not save. Check your internet and try again.')} <button type="button" className="text" onClick={() => void stop()}>{copy('Try again')}</button></p>}</>}
  </section></StepForm></AppLayout>;
}
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
