/** One subject in Atlas and everything written about it. */
import React, { useEffect, useRef, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoDocumentTextOutline } from 'react-icons/io5';
import AppLayout from '../../../../components/AppLayout';
import StepForm from '../../../../components/StepForm';
import ToolHeader from '../../../../components/ToolHeader';
import { canGoBackInApp } from '../../../../hooks/useAppNavigationHistory';
import { useReleaseCopy } from '../../../../hooks/useReleaseCopy';
import { AtlasArticle, AtlasCategory, getArticlesByCategory, getCategoryBySlug } from '../../../../lib/atlas';
import { atlasCategoryName } from '../../../../lib/atlasCategoryCopy';

type Sort = 'popular' | 'recent' | 'most_loved';
const PAGE = 20, SORTS: [Sort, string][] = [['popular', 'Popular'], ['recent', 'Newest'], ['most_loved', 'Most helpful']];
export default function AtlasCategoryPage() {
  const copy = useReleaseCopy(), router = useRouter(), slug = typeof router.query.slug === 'string' ? router.query.slug : '';
  const [category, setCategory] = useState<AtlasCategory | null>(null), [articles, setArticles] = useState<AtlasArticle[]>([]), [state, setState] = useState<'loading' | 'ready' | 'error'>('loading'), [sort, setSort] = useState<Sort>('popular'), [retry, setRetry] = useState(0), [more, setMore] = useState(false), [adding, setAdding] = useState(false), [problem, setProblem] = useState(false);
  useEffect(() => {
    if (!router.isReady) return;
    let live = true; setState('loading'); setProblem(false); setAdding(false);
    void (async () => { try {
      const found = await getCategoryBySlug(slug), rows = found ? await getArticlesByCategory(found.id, { limit: PAGE, sortBy: sort }) : [];
      if (live) { setCategory(found); setArticles(rows); setMore(rows.length === PAGE); setState('ready'); }
    } catch (error) { console.error('[atlas]', error); if (live) setState('error'); } })();
    return () => { live = false; };
  }, [slug, sort, router.isReady, retry]);
  const current = useRef(''); current.current = `${category?.id}:${sort}`;
  const loadMore = async () => {
    if (!category || adding) return; setAdding(true); setProblem(false); const asked = current.current;
    try { const rows = await getArticlesByCategory(category.id, { limit: PAGE, offset: articles.length, sortBy: sort }); if (asked === current.current) { setArticles(all => [...all, ...rows.filter(row => !all.some(old => old.id === row.id))]); setMore(rows.length === PAGE); } } catch { setProblem(true); } finally { setAdding(false); }
  };
  const line = (article: AtlasArticle) => [article.author_name && `${copy('By')} ${article.author_name}`, article.read_time_minutes && copy('{{count}} min read').replace('{{count}}', String(article.read_time_minutes))].filter(Boolean).join(' · ');
  const link = (article: AtlasArticle) => `/app/${article.article_template_type === 'owner_spotlight' ? 'atlas/owner-spotlight' : 'article'}/${article.slug || article.id}`;
  const name = category ? atlasCategoryName(category, copy) : '';
  return <AppLayout hideTabBar><Head><title>{`${name || copy('Category')} | Tavvy Atlas`}</title></Head><ToolHeader title="Atlas" onBack={() => { if (canGoBackInApp()) router.back(); else void router.push('/app/atlas'); }} />
    <div className="subject"><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section>
      {category && <><h1>{name}</h1>{category.description && <p className="lead">{category.description}</p>}{(articles.length > 1 || state !== 'ready') && <div className="chips" role="group" aria-label={copy('Sort')}>{SORTS.map(([id, label]) => <button type="button" key={id} className={`chip ${sort === id ? 'on' : ''}`} aria-pressed={sort === id} onClick={() => setSort(id)}>{copy(label)}</button>)}</div>}</>}
      {state === 'loading' ? <p className="hint" role="status">{copy('Loading…')}</p> : state === 'error' ? <><p className="note" role="alert">{copy('We could not load this. Check your internet and try again.')}</p><button type="button" className="text" onClick={() => setRetry(retry + 1)}>{copy('Try again')}</button></>
        : !category ? <><h1>{copy('This one is not here')}</h1><button type="button" className="main" onClick={() => void router.push('/app/atlas')}>{copy('See other articles')}</button></>
        : !articles.length ? <><p className="note">{copy('There is nothing to read here yet.')}</p><button type="button" className="main" onClick={() => void router.push('/app/atlas')}>{copy('See other articles')}</button></>
        : <><div className="events">{articles.map(article => <Link key={article.id} href={link(article)}><span className="pic">{article.cover_image_url ? <img src={article.cover_image_url} alt="" loading="lazy" /> : <IoDocumentTextOutline size={26} />}</span><span className="tx"><b>{article.title}</b><small>{line(article)}</small></span></Link>)}</div>
          {problem && <p className="note" role="alert">{copy('We could not load this. Check your internet and try again.')}</p>}
          {more && <button type="button" className="main soft" disabled={adding} onClick={() => void loadMore()}>{copy(adding ? 'Loading…' : 'Show more')}</button>}</>}
    </section></StepForm></div>
    <style jsx global>{`
.subject .ask section{max-width:1080px}
.subject .search,.subject .main,.subject .note{max-width:600px;box-sizing:border-box}.subject .main{display:block;margin-inline:auto}
.subject .events{margin-top:16px}.subject .events small{display:block;line-height:1.4}
.subject .strip{flex-wrap:nowrap;overflow-x:auto;margin:14px -20px 0;padding:2px 20px;scrollbar-width:none}.subject .strip::-webkit-scrollbar{display:none}.subject .strip .chip{flex:none}
.subject a:focus-visible{outline:3px solid var(--link);outline-offset:2px}
@media(min-width:760px){.subject .events{grid-template-columns:repeat(auto-fill,minmax(310px,1fr))}.subject .strip{flex-wrap:wrap;margin-inline:0;padding-inline:0}}
    `}</style></AppLayout>;
}
export const getServerSideProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
