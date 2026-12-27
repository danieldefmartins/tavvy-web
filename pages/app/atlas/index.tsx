/** Atlas: guides and stories about places. */
import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoDocumentTextOutline, IoSearch } from 'react-icons/io5';
import AppLayout from '../../../components/AppLayout';
import StepForm from '../../../components/StepForm';
import ToolHeader from '../../../components/ToolHeader';
import { useAuth } from '../../../contexts/AuthContext';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
import { AtlasArticle, getSavedArticles } from '../../../lib/atlas';
import { atlasCategoryName } from '../../../lib/atlasCategoryCopy';
import { supabase } from '../../../lib/supabaseClient';

type Category = { id: string; name: string; slug: string };
const SAVED = 'saved', PAGE = 24;
export default function AtlasHomePage() {
  const copy = useReleaseCopy(), { user } = useAuth();
  const [articles, setArticles] = useState<AtlasArticle[] | null>(null), [categories, setCategories] = useState<Category[]>([]), [mine, setMine] = useState<AtlasArticle[]>([]), [mineFailed, setMineFailed] = useState(false), [failed, setFailed] = useState(false), [retry, setRetry] = useState(0);
  const [text, setText] = useState(''), [selected, setSelected] = useState(''), [count, setCount] = useState(PAGE);
  useEffect(() => {
    let live = true; setFailed(false); setArticles(null);
    void (async () => { try {
      const [kinds, rows] = await Promise.all([supabase.from('atlas_categories').select('id, name, slug').order('display_order', { ascending: true }), supabase.from('atlas_articles').select('id, title, slug, excerpt, cover_image_url, author_name, read_time_minutes, category_id, published_at, article_template_type').eq('status', 'published').order('published_at', { ascending: false })]);
      if (rows.error) throw rows.error; if (!live) return; setCategories((kinds.data || []) as Category[]); setArticles((rows.data || []) as unknown as AtlasArticle[]);
    } catch (error) { console.error('[atlas]', error); if (live) setFailed(true); } })();
    return () => { live = false; };
  }, [retry]);
  useEffect(() => { let live = true; setMine([]); setMineFailed(false); if (user?.id) getSavedArticles(user.id).then(rows => { if (live) setMine(rows); }).catch(() => { if (live) setMineFailed(true); }); return () => { live = false; }; }, [user?.id, retry]);
  // Only offer subjects that have something to read.
  const kinds = categories.filter(category => articles?.some(article => article.category_id === category.id));
  const picked = selected === SAVED && !mine.length ? '' : selected, query = text.trim().toLowerCase();
  const visible = (picked === SAVED ? mine : (articles || []).filter(article => !picked || article.category_id === picked)).filter(article => !query || [article.title, article.excerpt, article.author_name].some(value => value?.toLowerCase().includes(query)));
  const handleCategorySelect = (id: string) => { setSelected(picked === id ? '' : id); setCount(PAGE); };
  const line = (article: AtlasArticle) => [article.author_name && `${copy('By')} ${article.author_name}`, article.read_time_minutes && copy('{{count}} min read').replace('{{count}}', String(article.read_time_minutes))].filter(Boolean).join(' · ');
  const link = (article: AtlasArticle) => `/app/${article.article_template_type === 'owner_spotlight' ? 'atlas/owner-spotlight' : 'article'}/${article.slug || article.id}`;
  const featuredArticle = !query && visible[0]?.cover_image_url ? visible[0] : null, rest = featuredArticle ? visible.slice(1) : visible;
  return <AppLayout><Head><title>{`${copy('Atlas')} | Tavvy`}</title><meta name="description" content="Your guide to the exceptional." /></Head><ToolHeader title="Atlas" />
    <div className="atlas"><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section>
      <h1>{copy('Guides and stories about places')}</h1>
      {failed ? <><p className="note" role="alert">{copy('We could not load this. Check your internet and try again.')}</p><button type="button" className="text" onClick={() => setRetry(retry + 1)}>{copy('Try again')}</button></> : !articles ? <p className="hint" role="status">{copy('Loading…')}</p>
        : !articles.length ? <p className="note">{copy('There is nothing to read here yet.')}</p>
        : <><label className="search"><IoSearch size={20} /><input type="search" aria-label={copy('Search')} placeholder={copy("Search articles...")} value={text} onChange={event => { setText(event.target.value); setCount(PAGE); }} /></label>
          {(kinds.length > 1 || !!mine.length) && <div className="chips strip" role="group" aria-label={copy('Category')}>{!!mine.length && <button type="button" className={`chip ${picked === SAVED ? 'on' : ''}`} aria-pressed={picked === SAVED} onClick={() => handleCategorySelect(SAVED)}>{copy('Saved')}</button>}{kinds.map(category => <button type="button" key={category.id} className={`chip ${picked === category.id ? 'on' : ''}`} aria-pressed={picked === category.id} onClick={() => handleCategorySelect(category.id)}>{atlasCategoryName(category, copy)}</button>)}</div>}
          {mineFailed && <p className="note" role="alert">{copy('Your saved articles did not load.')} <button type="button" className="text" onClick={() => setRetry(retry + 1)}>{copy('Try again')}</button></p>}
          {featuredArticle && <Link className="first" href={link(featuredArticle)}><img src={featuredArticle.cover_image_url} alt="" /><span><b>{featuredArticle.title}</b>{featuredArticle.excerpt && <em>{featuredArticle.excerpt}</em>}<small>{line(featuredArticle)}</small></span></Link>}
          {!!rest.length && <div className="events">{rest.slice(0, count).map(article => <Link key={article.id} href={link(article)}><span className="pic">{article.cover_image_url ? <img src={article.cover_image_url} alt="" loading="lazy" /> : <IoDocumentTextOutline size={26} />}</span><span className="tx"><b>{article.title}</b><small>{line(article)}</small></span></Link>)}</div>}
          {rest.length > count && <button type="button" className="main soft" onClick={() => setCount(count + PAGE)}>{copy('Show more')}</button>}
          {!visible.length && <><p className="note">{copy('Nothing matches that. Try another word.')}</p><button type="button" className="main" onClick={() => { setText(''); setSelected(''); }}>{copy('Show all articles')}</button></>}</>}
    </section></StepForm></div>
    <style jsx global>{`
.atlas .ask section{max-width:1080px}
.atlas .search,.atlas .main,.atlas .note{max-width:600px;box-sizing:border-box}.atlas .main{display:block;margin-inline:auto}
.atlas .events{margin-top:16px}.atlas .events small{display:block;line-height:1.4}
.atlas .strip{flex-wrap:nowrap;overflow-x:auto;margin:14px -20px 0;padding:2px 20px;scrollbar-width:none}.atlas .strip::-webkit-scrollbar{display:none}.atlas .strip .chip{flex:none}
.atlas a:focus-visible{outline:3px solid var(--link);outline-offset:2px}
@media(min-width:760px){.atlas .events{grid-template-columns:repeat(auto-fill,minmax(310px,1fr))}.atlas .strip{flex-wrap:wrap;margin-inline:0;padding-inline:0}}
.atlas .first{display:block;margin-top:18px;border-radius:22px;overflow:hidden;background:var(--panel);color:var(--text);text-decoration:none}
.atlas .first img{display:block;width:100%;height:200px;object-fit:cover}.atlas .first span{display:block;padding:18px}.atlas .first b{display:block;font-size:21px;line-height:1.28}
.atlas .first em{font-style:normal;font-size:16px;line-height:1.45;margin-top:6px;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}.atlas .first small{display:block;font-size:15px;color:var(--muted);margin-top:8px}
@media(min-width:760px){.atlas .first{display:grid;grid-template-columns:1.2fr 1fr;align-items:center}.atlas .first img{height:320px}.atlas .first span{padding:28px}.atlas .first b{font-size:28px;line-height:1.2}}
    `}</style></AppLayout>;
}
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
