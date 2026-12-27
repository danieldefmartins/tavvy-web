/** Meet a business owner: who they are, their place, and what they have written. */
import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoDocumentTextOutline, IoLocationOutline } from 'react-icons/io5';
import AppLayout from '../../../../components/AppLayout';
import StepForm from '../../../../components/StepForm';
import ToolHeader from '../../../../components/ToolHeader';
import { canGoBackInApp } from '../../../../hooks/useAppNavigationHistory';
import { useCatalogCopy } from '../../../../hooks/useCatalogCopy';
import { useReleaseCopy } from '../../../../hooks/useReleaseCopy';
import { categoryName } from '../../../../lib/categoryName';
import { supabase } from '../../../../lib/supabaseClient';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export default function OwnerSpotlightPage() {
  const copy = useReleaseCopy(), word = useCatalogCopy(), router = useRouter(), id = typeof router.query.id === 'string' ? router.query.id : '';
  const [article, setArticle] = useState<any>(null), [place, setPlace] = useState<any>(null), [posts, setPosts] = useState<any[]>([]), [state, setState] = useState<'loading' | 'ready' | 'error'>('loading'), [retry, setRetry] = useState(0), [shared, setShared] = useState('');
  useEffect(() => {
    if (!router.isReady) return;
    let live = true; setState('loading'); setArticle(null); setPlace(null); setPosts([]); setShared('');
    void (async () => { try {
      const { data: full, error } = await supabase.from('atlas_articles').select('*').eq(UUID.test(id) ? 'id' : 'slug', id).maybeSingle(); if (error) throw error;
      const none = Promise.resolve({ data: null });
      const [theirs, others] = await Promise.all([full?.primary_place_id ? supabase.from('places').select('id,name,tavvy_category,street,city,cover_image_url').eq('id', full.primary_place_id).maybeSingle() : none, full?.author_id ? supabase.from('atlas_articles').select('id,title,slug,cover_image_url').eq('author_id', full.author_id).eq('status', 'published').neq('id', full.id).order('published_at', { ascending: false }).limit(12) : none]);
      if (live) { setArticle(full); setPlace(theirs.data); setPosts((others.data as any[] | null) || []); setState('ready'); }
    } catch (error) { console.error('[atlas]', error); if (live) setState('error'); } })();
    return () => { live = false; };
  }, [id, router.isReady, retry]);
  const share = async () => {
    const url = `${window.location.origin}/app/atlas/owner-spotlight/${article.slug || article.id}`; setShared('');
    try { if (navigator.share) await navigator.share({ title: article.title, url }); else { await navigator.clipboard.writeText(url); setShared('Link copied'); } } catch (error) { if ((error as Error).name !== 'AbortError') setShared('The link could not be shared. Please try again.'); }
  };
  return <AppLayout hideTabBar><Head><title>{`${article?.author_name || article?.title || copy('Meet the owner')} | Tavvy Atlas`}</title>{article && <meta name="description" content={article.excerpt || article.title} />}</Head>
    <ToolHeader title="Atlas" onBack={() => { if (canGoBackInApp()) router.back(); else void router.push('/app/atlas'); }} />
    <div className="owner-page"><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section>
      {state === 'loading' ? <p className="hint" role="status">{copy('Loading…')}</p> : state === 'error' ? <><p className="note" role="alert">{copy('We could not load this. Check your internet and try again.')}</p><button type="button" className="text" onClick={() => setRetry(retry + 1)}>{copy('Try again')}</button></>
        : !article ? <><h1>{copy('This article is no longer here')}</h1><button type="button" className="main" onClick={() => void router.push('/app/atlas')}>{copy('See other articles')}</button></>
        : <><div className="who">{article.author_avatar_url ? <img className="face" src={article.author_avatar_url} alt="" /> : article.cover_image_url && <img className="cover" src={article.cover_image_url} alt="" />}
            {article.author_name && <p className="kicker">{article.author_name}</p>}<h1>{article.title}</h1>{article.excerpt && <p className="about">{article.excerpt}</p>}
            <Link className="main" href={`/app/article/${article.slug || article.id}`}>{copy('Read the story')}</Link><button type="button" className="text skip" onClick={() => void share()}>{copy('Share')}</button>{shared && <p className="hint center" role="status">{copy(shared)}</p>}</div>
          {place && <><h2>{copy('Their business')}</h2><div className="events"><Link href={`/app/place/${place.id}`}><span className="pic">{place.cover_image_url ? <img src={place.cover_image_url} alt="" /> : <IoLocationOutline size={26} />}</span><span className="tx"><b>{place.name}</b><small>{[place.tavvy_category && word(categoryName(place.tavvy_category)), place.street, place.city].filter(Boolean).join(' · ')}</small></span></Link></div></>}
          {!!posts.length && <><h2>{copy('More from {{name}}').replace('{{name}}', () => article.author_name || copy('this owner'))}</h2><div className="events">{posts.map(post => <Link key={post.id} href={`/app/article/${post.slug || post.id}`}><span className="pic">{post.cover_image_url ? <img src={post.cover_image_url} alt="" loading="lazy" /> : <IoDocumentTextOutline size={26} />}</span><span className="tx"><b>{post.title}</b></span></Link>)}</div></>}</>}
    </section></StepForm></div>
    <style jsx global>{`
.owner-page .ask section{max-width:1080px}
.owner-page .search,.owner-page .main,.owner-page .note{max-width:600px;box-sizing:border-box}.owner-page .main{display:block;margin-inline:auto}
.owner-page .events{margin-top:16px}.owner-page .events small{display:block;line-height:1.4}
.owner-page .strip{flex-wrap:nowrap;overflow-x:auto;margin:14px -20px 0;padding:2px 20px;scrollbar-width:none}.owner-page .strip::-webkit-scrollbar{display:none}.owner-page .strip .chip{flex:none}
.owner-page a:focus-visible{outline:3px solid var(--link);outline-offset:2px}
@media(min-width:760px){.owner-page .events{grid-template-columns:repeat(auto-fill,minmax(310px,1fr))}.owner-page .strip{flex-wrap:wrap;margin-inline:0;padding-inline:0}}
.owner-page .events{margin-top:0}.owner-page .who{max-width:600px}.owner-page .face{display:block;width:96px;height:96px;border-radius:50%;object-fit:cover;margin-bottom:18px}.owner-page h1{margin-bottom:10px}
.owner-page a.main{display:flex;align-items:center;justify-content:center}
    `}</style></AppLayout>;
}
export const getServerSideProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
