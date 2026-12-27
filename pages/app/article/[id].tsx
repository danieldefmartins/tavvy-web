/** One article: read it, hear it when there is a recording, save it or share it. */
import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoDocumentTextOutline } from 'react-icons/io5';
import AppLayout from '../../../components/AppLayout';
import StepForm from '../../../components/StepForm';
import ToolHeader from '../../../components/ToolHeader';
import AudioPlayer from '../../../components/atlas/AudioPlayer';
import { ContentBlockRenderer } from '../../../components/atlas/ContentBlockRenderer';
import { useAuth } from '../../../contexts/AuthContext';
import { canGoBackInApp } from '../../../hooks/useAppNavigationHistory';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
import { addReaction, AtlasArticle, getRelatedArticles, getUserReaction, isArticleSaved, removeReaction, saveArticle, unsaveArticle } from '../../../lib/atlas';
import { supabase } from '../../../lib/supabaseClient';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i, MODE_KEY = 'atlas_reading_mode', SIZE_KEY = 'atlas_font_size', NORMAL = 17, SMALLEST = 15, BIGGEST = 29;
const PAPERS: [string, string][] = [['light', 'Light'], ['sepia', 'Sepia'], ['dark', 'Dark']];
const keep = (key: string, value: string | null) => { try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch { /* Private window: the choice lasts until the page closes. */ } };

export default function ArticlePage() {
  const copy = useReleaseCopy(), router = useRouter(), { user } = useAuth(), id = typeof router.query.id === 'string' ? router.query.id : '';
  const [article, setArticle] = useState<any>(null), [state, setState] = useState<'loading' | 'ready' | 'error'>('loading'), [retry, setRetry] = useState(0), [related, setRelated] = useState<AtlasArticle[]>([]);
  const [saved, setSaved] = useState(false), [helped, setHelped] = useState(false), [busy, setBusy] = useState(false), [problem, setProblem] = useState(''), [copied, setCopied] = useState(false);
  const [paper, setPaper] = useState(''), [size, setSize] = useState(NORMAL), [options, setOptions] = useState(false);
  useEffect(() => { try { const mode = localStorage.getItem(MODE_KEY) || '', chosen = parseInt(localStorage.getItem(SIZE_KEY) || '', 10); if (PAPERS.some(([key]) => key === mode)) setPaper(mode); if (chosen) setSize(Math.min(BIGGEST, Math.max(SMALLEST, chosen | 1))); } catch { /* private window */ } }, []);
  useEffect(() => {
    if (!router.isReady) return;
    let live = true; setState('loading'); setArticle(null); setRelated([]); setProblem(''); setCopied(false);
    void (async () => { try {
      // The address usually carries the short name; the id column only accepts real ids.
      const { data, error } = await supabase.from('atlas_articles').select('*').eq(UUID.test(id) ? 'id' : 'slug', id).maybeSingle(); if (error) throw error;
      if (!live) return; setArticle(data || null); setState('ready'); if (!data) return;
      void supabase.from('atlas_articles').update({ view_count: (data.view_count || 0) + 1 }).eq('id', data.id).then(() => {}, () => {});
      if (data.category_id) getRelatedArticles(data.id, data.category_id, 3).then(rows => { if (live) setRelated(rows); }).catch(() => {});
    } catch (error) { console.error('[article]', error); if (live) setState('error'); } })();
    return () => { live = false; };
  }, [id, router.isReady, retry]);
  useEffect(() => {
    let live = true; setSaved(false); setHelped(false); if (!user?.id || !article?.id) return;
    isArticleSaved(article.id, user.id).then(value => { if (live) setSaved(value); }).catch(() => {});
    getUserReaction(article.id, user.id).then(value => { if (live) setHelped(value?.reaction_type === 'love'); }).catch(() => {});
    return () => { live = false; };
  }, [article?.id, user?.id]);
  const change = async (on: boolean, set: (value: boolean) => void, save: (userId: string) => Promise<void>) => {
    if (!user) { void router.push(`/app/login?redirect=${encodeURIComponent(`/app/article/${article.slug || article.id}`)}`); return; }
    if (busy) return; setBusy(true); setProblem(''); set(!on); try { await save(user.id); } catch (error) { console.error('[article]', error); set(on); setProblem('That did not save. Check your internet and try again.'); } finally { setBusy(false); }
  };
  const share = async () => {
    const url = `${window.location.origin}/app/article/${article.slug || article.id}`; setProblem(''); setCopied(false);
    try { if (navigator.share) await navigator.share({ title: article.title, text: article.excerpt || undefined, url }); else { await navigator.clipboard.writeText(url); setCopied(true); } } catch (error) { if ((error as Error).name !== 'AbortError') setProblem('The link could not be shared. Please try again.'); }
  };
  const resize = (next: number) => { const value = Math.min(BIGGEST, Math.max(SMALLEST, next)); setSize(value); keep(SIZE_KEY, String(value)); }, recolor = (next: string) => { setPaper(next); keep(MODE_KEY, next); };
  const when = article?.published_at ? new Date(article.published_at) : null, date = when && when.getFullYear() >= 2000 ? when.toLocaleDateString(router.locale || 'en', { month: 'long', day: 'numeric', year: 'numeric' }) : '', minutes = (count?: number) => count ? copy('{{count}} min read').replace('{{count}}', String(count)) : '';
  const blocks = Array.isArray(article?.content_blocks) ? article.content_blocks : [];
  return <AppLayout hideTabBar><Head><title>{`${article?.title || copy('Atlas')} | Tavvy Atlas`}</title>{article && <meta name="description" content={article.excerpt || article.title} />}{article?.cover_image_url && <meta property="og:image" content={article.cover_image_url} />}</Head>
    <ToolHeader title="Atlas" onBack={() => { if (canGoBackInApp()) router.back(); else void router.push('/app/atlas'); }} />
    <div className="story"><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section>
      {state === 'loading' ? <p className="hint" role="status">{copy('Loading…')}</p> : state === 'error' ? <><p className="note" role="alert">{copy('We could not load this. Check your internet and try again.')}</p><button type="button" className="text" onClick={() => setRetry(retry + 1)}>{copy('Try again')}</button></>
        : !article ? <><h1>{copy('This article is no longer here')}</h1><button type="button" className="main" onClick={() => void router.push('/app/atlas')}>{copy('See other articles')}</button></>
        : <>{article.cover_image_url && <img className="cover" src={article.cover_image_url} alt={article.cover_image_alt || ''} />}{article.cover_image_url && article.cover_image_caption && <p className="kicker under">{article.cover_image_caption}</p>}
          <h1>{article.title}</h1><p className="kicker">{[article.author_name && `${copy('By')} ${article.author_name}`, date, minutes(article.read_time_minutes)].filter(Boolean).join(' · ')}</p>{article.author_bio && <p className="kicker">{article.author_bio}</p>}
          <div className="chips gap"><button type="button" className={`chip ${saved ? 'on' : ''}`} aria-pressed={saved} onClick={() => void change(saved, setSaved, userId => saved ? unsaveArticle(article.id, userId) : saveArticle(article.id, userId))}>{copy(saved ? 'Saved' : 'Save')}</button><button type="button" className="chip" onClick={() => void share()}>{copy(copied ? 'Link copied' : 'Share')}</button><button type="button" className={`chip ${options ? 'on' : ''}`} aria-expanded={options} onClick={() => setOptions(!options)}>{copy('Text size')}</button></div>
          {options && <div className="options"><div className="chips"><button type="button" className="chip" disabled={size <= SMALLEST} onClick={() => resize(size - 2)}>{copy('Smaller text')}</button><button type="button" className="chip" disabled={size >= BIGGEST} onClick={() => resize(size + 2)}>{copy('Bigger text')}</button></div><div className="chips">{PAPERS.map(([key, label]) => <button type="button" key={key} className={`chip ${paper === key ? 'on' : ''}`} aria-pressed={paper === key} onClick={() => recolor(key)}>{copy(label)}</button>)}</div>{(!!paper || size !== NORMAL) && <button type="button" className="text" onClick={() => { setPaper(''); setSize(NORMAL); keep(MODE_KEY, null); keep(SIZE_KEY, null); }}>{copy('Back to normal')}</button>}</div>}
          {problem && <p className="note" role="alert">{copy(problem)}</p>}
          <AudioPlayer key={article.id} femaleUrl={article.audio_url} maleUrl={article.audio_url_male} durationSeconds={article.audio_duration} />
          <div className={`paper ${paper}`} style={{ fontSize: size }}>{article.excerpt && <p className="intro">{article.excerpt}</p>}
            {blocks.length ? <ContentBlockRenderer blocks={blocks} /> : article.content ? <div className="older" dangerouslySetInnerHTML={{ __html: article.content }} /> : !article.excerpt && <p>{copy('This article has no text yet.')}</p>}</div>
          {Array.isArray(article.tags) && !!article.tags.length && <p className="hint">{article.tags.join(' · ')}</p>}
          <h2>{copy('Did you find this helpful?')}</h2><button type="button" className={`chip ${helped ? 'on' : ''}`} aria-pressed={helped} onClick={() => void change(helped, setHelped, userId => helped ? removeReaction(article.id, userId, 'love') : addReaction(article.id, userId, 'love'))}>{copy('Yes, it helped')}</button>
          {!!related.length && <><h2>{copy('More to read')}</h2><div className="events">{related.map(item => <Link key={item.id} href={`/app/${item.article_template_type === 'owner_spotlight' ? 'atlas/owner-spotlight' : 'article'}/${item.slug || item.id}`}><span className="pic">{item.cover_image_url ? <img src={item.cover_image_url} alt="" loading="lazy" /> : <IoDocumentTextOutline size={26} />}</span><span className="tx"><b>{item.title}</b><small>{minutes(item.read_time_minutes)}</small></span></Link>)}</div></>}</>}
    </section></StepForm></div>
    <style jsx global>{`
.story .ask section{max-width:700px}
.story .cover{display:block;height:220px;max-height:none}.story .cover+.under{margin:-10px 0 16px}.story h1{margin-bottom:8px}.story .kicker{line-height:1.45;margin-bottom:4px}
.story .events{margin-top:0}.story .events small{display:block}.story a:focus-visible{outline:3px solid var(--link);outline-offset:2px}
.story .options{display:grid;gap:12px;justify-items:start;margin-top:14px;padding:16px;border-radius:20px;background:var(--tint)}.story .chip:disabled{opacity:.45;cursor:default}
.story .paper{margin-top:22px;color:var(--text);line-height:1.6;overflow-wrap:anywhere}
.story .paper.light,.story .paper.sepia,.story .paper.dark{padding:20px;border-radius:22px;background:var(--panel)}
.story .paper.light{--panel:#fff;--bg:#f7f7fa;--text:#202124;--muted:#596170;--line:#e3dfe9;--accent:#6c2496;--link:#6c2496;--tint:#f1e6f8}
.story .paper.sepia{--panel:#fbf5e6;--bg:#f3e9d2;--text:#5c4b37;--muted:#75634e;--line:#e2d5ba;--accent:#6c2496;--link:#6c2496;--tint:#f1e5cb}
.story .paper.dark{--panel:#1d1a26;--bg:#111018;--text:#f5f3f7;--muted:#bcc5d3;--line:#383344;--accent:#8a3bb8;--link:#d9a8f5;--tint:#36204a}
.story .paper .intro{font-size:1.06em;font-weight:600;margin:0 0 .9em}
.story .older{color:var(--text)}.story .older *{color:inherit!important}.story .older a{color:var(--link)!important}.story .older img{max-width:100%;height:auto;border-radius:18px}.story .older p{margin:0 0 1em}.story .older h1,.story .older h2,.story .older h3{font-size:1.3em;line-height:1.3;margin:1.3em 0 .5em}
.story .older [style*="background"]{background:var(--tint)!important;border-color:var(--line)!important;border-radius:18px;box-shadow:none!important}
.story .older [style*="background"]>:last-child{margin-bottom:0}
.story .older table{display:block;overflow-x:auto}
@media(min-width:760px){.story .cover{height:360px}}
    `}</style></AppLayout>;
}
export const getServerSideProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
