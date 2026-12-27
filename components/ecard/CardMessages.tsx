/** Everything people sent through one card: conversations, contact-form messages and public questions. */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { IoArrowUp } from 'react-icons/io5';
import { supabase } from '../../lib/supabaseClient';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { timeAgo } from '../../lib/timeAgo';
import BottomSheet from './shared/BottomSheet';

type Box = 'primary' | 'form' | 'questions' | 'spam';
interface Thread { id: string; folder: string; unreadCount: number; lastMessagePreview: string; lastMessageAt: string; sender: { id: string; name: string; avatar: string | null } }
interface Message { id: string; content: string; isMine: boolean; createdAt: string }
interface FormMessage { id: string; values: Record<string, unknown>; sentAt: string }
interface Question { id: string; questionText: string; createdAt: string; submitter: { name: string } }

async function call(path: string, init: { method?: string; body?: unknown } = {}) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error('signed out');
  const res = await fetch(path, { method: init.method || 'GET', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` }, ...(init.body ? { body: JSON.stringify(init.body) } : {}) });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data || data.success === false) throw new Error('unavailable');
  return data;
}
const answers = (message: FormMessage) => Object.entries(message.values || {}).filter(([key, value]) => typeof value === 'string' && value.trim() && !['source', 'cardSlug', 'cardOwnerName', 'submittedAt'].includes(key)) as [string, string][];
const looksLike = { email: (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), phone: (value: string) => /^\+?[\d\s().-]{7,20}$/.test(value) };

export default function CardMessages({ cardId, isDark, civic }: { cardId: string; isDark?: boolean; civic?: boolean }) {
  const copy = useReleaseCopy(), { locale } = useRouter();
  const [box, setBox] = useState<Box>('primary');
  const [threads, setThreads] = useState<Thread[]>([]), [forms, setForms] = useState<FormMessage[]>([]), [questions, setQuestions] = useState<Question[]>([]);
  const [unread, setUnread] = useState(0), [spam, setSpam] = useState(0);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [open, setOpen] = useState<Thread | null>(null), [messages, setMessages] = useState<Message[]>([]), [chat, setChat] = useState<'loading' | 'ready' | 'error'>('loading');
  const [reply, setReply] = useState(''), [answer, setAnswer] = useState<Record<string, string>>({}), [busy, setBusy] = useState(''), [problem, setProblem] = useState('');
  const latest = useRef(0), end = useRef<HTMLDivElement>(null), openId = useRef('');

  const load = useCallback(async (which: Box) => {
    const request = ++latest.current; setState('loading'); setProblem('');
    try {
      if (which === 'form') { const data = await call(`/api/ecard/form?cardId=${cardId}`); if (request === latest.current) setForms(data.messages || []); }
      else if (which === 'questions') { const data = await call(`/api/civic/pending-questions?cardId=${cardId}`); if (request === latest.current) setQuestions(data.questions || []); }
      else { const data = await call(`/api/ecard-messaging/threads?cardId=${cardId}&folder=${which}`); if (request === latest.current) { setThreads(data.threads || []); setUnread(data.counts?.primaryUnread || 0); setSpam(data.counts?.spam || 0); } }
      if (request === latest.current) setState('ready');
    } catch { if (request === latest.current) setState('error'); }
  }, [cardId]);
  useEffect(() => { void load(box); }, [box, load]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [messages]);

  const openThread = async (thread: Thread) => {
    openId.current = thread.id; setOpen(thread); setMessages([]); setReply(''); setProblem(''); setChat('loading');
    try {
      const data = await call(`/api/ecard-messaging/messages?threadId=${thread.id}`);
      if (openId.current !== thread.id) return;
      setMessages(data.messages || []); setChat('ready');
      setThreads(all => all.map(item => item.id === thread.id ? { ...item, unreadCount: 0 } : item));
      if (thread.folder === 'primary') setUnread(count => Math.max(0, count - thread.unreadCount));
    } catch { if (openId.current === thread.id) setChat('error'); }
  };
  const send = async () => {
    const content = reply.trim();
    if (!open || !content || busy) return;
    setBusy('reply'); setProblem('');
    try {
      const { message } = await call('/api/ecard-messaging/messages', { method: 'POST', body: { threadId: open.id, content } });
      setMessages(all => [...all, { id: message.id, content: message.content, isMine: true, createdAt: message.createdAt }]); setReply('');
      setThreads(all => all.map(item => item.id === open.id ? { ...item, lastMessagePreview: content, lastMessageAt: message.createdAt } : item));
    } catch { setProblem('Your reply was not sent. It is still here, so please try again.'); }
    finally { setBusy(''); }
  };
  const moveSpam = async () => {
    if (!open || busy) return;
    setBusy('spam'); setProblem('');
    try { await call('/api/ecard-messaging/spam', { method: open.folder === 'primary' ? 'POST' : 'DELETE', body: { threadId: open.id } }); setOpen(null); void load(box); }
    catch { setProblem('That did not work. Please try again.'); }
    finally { setBusy(''); }
  };
  const decide = async (question: Question, action: 'approve' | 'reject') => {
    if (busy) return;
    const answerText = answer[question.id]?.trim();
    setBusy(question.id); setProblem('');
    try { await call('/api/civic/moderate-question', { method: 'POST', body: action === 'approve' && answerText ? { questionId: question.id, action: 'answer', answerText } : { questionId: question.id, action } }); setQuestions(all => all.filter(item => item.id !== question.id)); }
    catch { setProblem('That did not work. Please try again.'); }
    finally { setBusy(''); }
  };

  const boxes: [Box, string][] = [['primary', 'Chats'], ['form', 'Contact form'], ...(civic ? [['questions', 'Questions'] as [Box, string]] : []), ...(spam > 0 || box === 'spam' ? [['spam', 'Spam'] as [Box, string]] : [])];
  const empty = { primary: 'No messages yet. When someone taps Message on your card, it lands here.', form: 'Nothing yet. Messages from the contact form on your card land here.', questions: 'No questions waiting for you.', spam: 'No spam.' }[box];
  const count = box === 'form' ? forms.length : box === 'questions' ? questions.length : threads.length;
  return <section className={`card-messages ${isDark ? 'dark' : ''}`} aria-label={copy('Messages')}>
    <h2>{copy('Messages')}</h2>
    <div className="boxes" role="group" aria-label={copy('Messages')}>{boxes.map(([id, label]) => <button key={id} type="button" aria-pressed={box === id} onClick={() => setBox(id)}>{copy(label)}{id === 'primary' && unread > 0 ? <b>{unread}</b> : null}</button>)}</div>
    {problem && !open && <p role="alert" className="note bad">{copy(problem)}</p>}
    {state === 'loading' ? <p role="status" className="note">{copy('Loading…')}</p>
      : state === 'error' ? <div role="alert" className="note bad"><p>{copy('Your messages could not load. Check your connection and try again.')}</p><button type="button" className="quiet" onClick={() => void load(box)}>{copy('Try again')}</button></div>
      : !count ? <p className="note">{copy(empty)}</p>
      : box === 'form' ? <ul>{forms.map(message => <li key={message.id} className="letter"><time>{timeAgo(message.sentAt, locale)}</time><dl>{answers(message).map(([label, value]) => <div key={label}><dt>{label.replace(/_/g, ' ')}</dt><dd>{looksLike.email(value) ? <a href={`mailto:${value}`}>{value}</a> : looksLike.phone(value) ? <a href={`tel:${value.replace(/[^\d+]/g, '')}`}>{value}</a> : value}</dd></div>)}</dl></li>)}</ul>
      : box === 'questions' ? <ul>{questions.map(question => <li key={question.id} className="letter"><time>{question.submitter?.name} · {timeAgo(question.createdAt, locale)}</time><p className="asked">{question.questionText}</p>
          <input aria-label={copy('Your answer (optional)')} placeholder={copy('Your answer (optional)')} value={answer[question.id] || ''} onChange={event => setAnswer(all => ({ ...all, [question.id]: event.target.value }))}/>
          <div className="pair"><button type="button" className="quiet" disabled={!!busy} onClick={() => void decide(question, 'reject')}>{copy('Decline')}</button><button type="button" className="go" disabled={!!busy} onClick={() => void decide(question, 'approve')}>{copy(answer[question.id]?.trim() ? 'Publish answer' : 'Show on card')}</button></div></li>)}</ul>
      : <ul>{threads.map(thread => <li key={thread.id}><button type="button" className="thread" onClick={() => void openThread(thread)}>
          <span className="face" aria-hidden="true">{thread.sender.avatar ? <img src={thread.sender.avatar} alt=""/> : (thread.sender.name || '?')[0].toUpperCase()}</span>
          <span className="line"><strong>{thread.sender.name}</strong><span>{thread.lastMessagePreview}</span></span><span className="when"><time>{timeAgo(thread.lastMessageAt, locale)}</time>{thread.unreadCount > 0 && <b>{thread.unreadCount}</b>}</span></button></li>)}</ul>}
    {open && <BottomSheet title={open.sender.name} onClose={() => { openId.current = ''; setOpen(null); }} isDark={isDark}><div className={`chat ${isDark ? 'dark' : ''}`}>
      <div className="lines" aria-live="polite">{chat === 'loading' ? <p className="note">{copy('Loading…')}</p> : chat === 'error' ? <div className="note bad" role="alert"><p>{copy('This conversation could not load.')}</p><button type="button" className="quiet" onClick={() => void openThread(open)}>{copy('Try again')}</button></div>
        : messages.map(message => <div key={message.id} className={message.isMine ? 'mine' : ''}><p>{message.content}</p><time>{timeAgo(message.createdAt, locale)}</time></div>)}<div ref={end}/></div>
      {problem && <p role="alert" className="note bad">{copy(problem)}</p>}
      <form onSubmit={event => { event.preventDefault(); void send(); }}><textarea rows={1} maxLength={2000} value={reply} placeholder={copy('Write a reply')} aria-label={copy('Write a reply')} onChange={event => setReply(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send(); } }}/><button type="submit" aria-label={copy('Send')} disabled={!reply.trim() || !!busy || chat !== 'ready'}><IoArrowUp size={22} aria-hidden="true"/></button></form>
      <button type="button" className="spam" disabled={!!busy} onClick={() => void moveSpam()}>{copy(open.folder === 'primary' ? 'This is spam' : 'Not spam')}</button>
    </div></BottomSheet>}
    <style jsx>{`
      .card-messages,.chat{--panel:#fff;--text:#202124;--muted:#5f6673;--soft:#f3f2f6;--go:#6c2496;--bad:#b42318;color:var(--text)}.dark{--panel:#1d1a26;--text:#f5f3f7;--muted:#b8b1c3;--soft:#2b2636;--go:#8d48b8;--bad:#fca5a5}
      h2{margin:0 0 14px;font-size:21px;letter-spacing:-.02em}
      .boxes{display:flex;gap:8px;margin:0 -20px 16px;padding:0 20px;overflow-x:auto;scrollbar-width:none}.boxes button{display:flex;align-items:center;gap:8px;flex:none;min-height:44px;padding:0 18px;border:0;border-radius:22px;background:var(--panel);color:var(--text);font:inherit;font-size:15px;font-weight:600;cursor:pointer}.boxes button[aria-pressed=true]{background:#202124;color:#fff}.dark .boxes button[aria-pressed=true]{background:#f5f3f7;color:#1d1a26}
      b{display:inline-flex;align-items:center;justify-content:center;min-width:22px;height:22px;padding:0 6px;box-sizing:border-box;border-radius:11px;background:var(--go);color:#fff;font-size:13px;font-weight:650}
      ul{display:grid;gap:10px;margin:0;padding:0;list-style:none}.note{margin:0;padding:22px 20px;border-radius:22px;background:var(--panel);color:var(--muted);font-size:16px;line-height:1.5}.note p{margin:0 0 14px}.bad{color:var(--bad)}
      .thread{display:flex;align-items:center;gap:14px;width:100%;padding:15px 16px;border:0;border-radius:22px;background:var(--panel);color:inherit;font:inherit;text-align:left;cursor:pointer}.face{display:flex;align-items:center;justify-content:center;flex:none;width:50px;height:50px;overflow:hidden;border-radius:17px;background:var(--soft);font-size:19px;font-weight:650}.face img{width:100%;height:100%;object-fit:cover}
      .line{display:grid;gap:2px;min-width:0;flex:1}.line strong{font-size:17px}.line span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted);font-size:15px}.when{display:grid;justify-items:end;gap:6px}time{color:var(--muted);font-size:13px}
      .letter{padding:18px;border-radius:22px;background:var(--panel)}dl{display:grid;gap:12px;margin:10px 0 0}dt{color:var(--muted);font-size:13.5px}dt::first-letter{text-transform:uppercase}dd{margin:2px 0 0;font-size:16.5px;line-height:1.45;white-space:pre-wrap;overflow-wrap:anywhere}a{color:var(--go);font-weight:600}.dark a{color:#d3a4ee}.asked{margin:8px 0 14px;font-size:17px;line-height:1.45;overflow-wrap:anywhere}
      input,textarea{box-sizing:border-box;width:100%;min-height:48px;padding:12px 16px;border:0;border-radius:16px;background:var(--soft);color:inherit;font:inherit;font-size:16px;line-height:1.45;resize:none}input:focus-visible,textarea:focus-visible{outline:2px solid var(--go)}
      .pair{display:flex;gap:10px;margin-top:12px}.pair>*{flex:1}.quiet,.go{min-height:46px;padding:0 18px;border:0;border-radius:14px;background:var(--soft);color:var(--text);font:inherit;font-size:16px;font-weight:600;cursor:pointer}.go{background:var(--go);color:#fff}button:disabled{opacity:.5;cursor:default}
      .lines{display:grid;align-content:start;gap:12px;min-height:180px;max-height:46dvh;overflow:auto;margin-bottom:14px}.lines>div:not(.note){max-width:82%}.lines p{margin:0}.lines>div>p{padding:11px 15px;border-radius:20px;background:var(--soft);font-size:16px;line-height:1.45;white-space:pre-wrap;overflow-wrap:anywhere}.lines .mine{justify-self:end;text-align:right}.lines .mine p{background:var(--go);color:#fff;text-align:left}.lines .note p{padding:0;background:none}.lines time{padding:0 6px}
      form{display:flex;align-items:flex-end;gap:10px}form textarea{flex:1;max-height:130px;field-sizing:content}form button{display:flex;align-items:center;justify-content:center;flex:none;width:48px;height:48px;border:0;border-radius:24px;background:var(--go);color:#fff;cursor:pointer}.spam{display:block;margin:10px auto 0;min-height:44px;padding:0 14px;border:0;background:none;color:var(--muted);font:inherit;font-size:15px;cursor:pointer}
    `}</style>
  </section>;
}
