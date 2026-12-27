/** Look for an article by a word in its title or short description. */
import React, { useEffect, useRef, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoDocumentTextOutline, IoSearch } from 'react-icons/io5';
import AppLayout from '../../../components/AppLayout';
import StepForm from '../../../components/StepForm';
import ToolHeader from '../../../components/ToolHeader';
import { canGoBackInApp } from '../../../hooks/useAppNavigationHistory';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
import { AtlasArticle, searchArticles } from '../../../lib/atlas';

export default function AtlasSearchPage() {
  const copy = useReleaseCopy(), router = useRouter(), input = useRef<HTMLInputElement>(null), run = useRef(0);
  const [text, setText] = useState(''), [results, setResults] = useState<AtlasArticle[]>([]), [state, setState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  useEffect(() => { input.current?.focus(); }, []);
  const search = async (event?: React.FormEvent) => {
    event?.preventDefault(); const words = text.trim(); if (!words) { input.current?.focus(); return; }
    const mine = ++run.current; setState('loading');
    // These signs mean something to the search itself, so each one stands for "any letter".
    try { const rows = await searchArticles(words.replace(/[%_,()"\\*]/g, '_')); if (mine === run.current) { setResults(rows); setState('ready'); } } catch (error) { console.error('[atlas]', error); if (mine === run.current) setState('error'); }
  };
  const line = (article: AtlasArticle) => [article.author_name && `${copy('By')} ${article.author_name}`, article.read_time_minutes && copy('{{count}} min read').replace('{{count}}', String(article.read_time_minutes))].filter(Boolean).join(' · ');
  const link = (article: AtlasArticle) => `/app/${article.article_template_type === 'owner_spotlight' ? 'atlas/owner-spotlight' : 'article'}/${article.slug || article.id}`;
  return <AppLayout hideTabBar><Head><title>{`${copy('Search')} | Tavvy Atlas`}</title></Head><ToolHeader title="Atlas" onBack={() => { if (canGoBackInApp()) router.back(); else void router.push('/app/atlas'); }} />
    <div className="find"><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section>
      <h1>{copy('Find something to read')}</h1>
      <form role="search" onSubmit={event => void search(event)}><label className="search"><IoSearch size={20} /><input ref={input} type="search" aria-label={copy('Search')} placeholder={copy('Search articles...')} value={text} onChange={event => { setText(event.target.value); if (!event.target.value) { run.current++; setResults([]); setState('idle'); } }} /></label><button type="submit" className="main" disabled={state === 'loading'}>{copy('Search')}</button></form>
      {state === 'loading' ? <p className="hint" role="status">{copy('Loading…')}</p> : state === 'error' ? <p className="note" role="alert">{copy('Search is not working right now. Please try again.')}</p>
        : state === 'ready' && (results.length ? <div className="events">{results.map(article => <Link key={article.id} href={link(article)}><span className="pic">{article.cover_image_url ? <img src={article.cover_image_url} alt="" loading="lazy" /> : <IoDocumentTextOutline size={26} />}</span><span className="tx"><b>{article.title}</b><small>{line(article)}</small></span></Link>)}</div> : <><p className="note" role="status">{copy('Nothing matches that. Try another word.')}</p><button type="button" className="text skip" onClick={() => void router.push('/app/atlas')}>{copy('Show all articles')}</button></>)}
    </section></StepForm></div>
    <style jsx global>{`
.find .ask section{max-width:1080px}
.find .search,.find .main,.find .note{max-width:600px;box-sizing:border-box}.find .main{display:block;margin-inline:auto}
.find .events{margin-top:16px}.find .events small{display:block;line-height:1.4}
.find .strip{flex-wrap:nowrap;overflow-x:auto;margin:14px -20px 0;padding:2px 20px;scrollbar-width:none}.find .strip::-webkit-scrollbar{display:none}.find .strip .chip{flex:none}
.find a:focus-visible{outline:3px solid var(--link);outline-offset:2px}
@media(min-width:760px){.find .events{grid-template-columns:repeat(auto-fill,minmax(310px,1fr))}.find .strip{flex-wrap:wrap;margin-inline:0;padding-inline:0}}
.find form{max-width:600px}.find .main{margin-top:12px}
    `}</style></AppLayout>;
}
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
