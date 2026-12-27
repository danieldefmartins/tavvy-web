/** One pro: who they are, how to reach them, what customers said, photos. */
import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { IoCallOutline, IoGlobeOutline, IoMailOutline, IoShareOutline } from 'react-icons/io5';
import AppLayout from '../AppLayout';
import ContentSafetyActions, { CONTENT_SAFETY_CHANGED } from '../ContentSafetyActions';
import StepForm from '../StepForm';
import ToolHeader from '../ToolHeader';
import { tradeName } from './ProviderDirectory';
import ProviderReviewForm from './ProviderReviewForm';
import { useAuth } from '../../contexts/AuthContext';
import { useCatalogCopy } from '../../hooks/useCatalogCopy';
import { useProviderRead } from '../../hooks/useProviderRead';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { getProvider, getProviderPhotos, getProviderReviews, providerArea, providerContacts, ProviderKind, providerName, PublicProvider, publicWebUrl } from '../../lib/providerPublic';
import { providerTapLabel, ProviderTapKind } from '../../lib/providerReviewTaps';
import { supabase } from '../../lib/supabaseClient';

const ICONS: Record<string, any> = { Call: IoCallOutline, Email: IoMailOutline, Website: IoGlobeOutline };
function Reviews({ id, kind }: { id: string; kind: ProviderTapKind }) {
  const copy = useReleaseCopy(), { locale } = useRouter(), [offset, setOffset] = useState(0), feed = useProviderRead(JSON.stringify(['reviews', id, offset]), () => getProviderReviews(supabase, id, offset));
  useEffect(() => { window.addEventListener(CONTENT_SAFETY_CHANGED, feed.retry); return () => window.removeEventListener(CONTENT_SAFETY_CHANGED, feed.retry); }, [feed.retry]);
  if (feed.loading) return <p role="status" className="hint">{copy('Loading…')}</p>;
  if (feed.error) return <div role="alert" className="note">{copy('Reviews did not load.')}<br /><button type="button" className="text" onClick={feed.retry}>{copy('Try again')}</button></div>;
  if (!feed.value?.reviews.length) return <p className="hint">{copy('No reviews yet. If you hired them, you can be the first.')}</p>;
  return <><div className="list">{feed.value.reviews.map(review => <article key={review.id} className="said">
    <ul>{(['main', 'good', 'vibe', 'heads_up'] as const).map(part => { const label = providerTapLabel(kind, part, review[`${part}_tap`]); return label ? <li key={part} className={part === 'heads_up' ? 'careful' : ''}>{part === 'heads_up' && <span aria-hidden>! </span>}{copy(label)}</li> : null; })}</ul>
    {review.title && <h3>{review.title}</h3>}{review.content && <p>{review.content}</p>}
    {review.created_at && Number.isFinite(Date.parse(review.created_at)) && <small>{new Date(review.created_at).toLocaleDateString(locale, { month: 'long', year: 'numeric' })}</small>}
    <ContentSafetyActions kind="pro_review" contentId={review.id} />
  </article>)}</div>{offset > 0 && <button type="button" className="text" onClick={() => setOffset(value => Math.max(0, value - 20))}>{copy('Previous')}</button>}{feed.value.hasMore && <button type="button" className="text" onClick={() => setOffset(value => value + 20)}>{copy('Show more')}</button>}</>;
}
function Photos({ id }: { id: string }) {
  const copy = useReleaseCopy(), state = useProviderRead(`photos:${id}`, () => getProviderPhotos(supabase, id));
  if (!state.value?.photos.length) return null;
  return <><h2>{copy('Photos')}</h2><div className="work">{state.value.photos.map(photo => <a key={photo.id} href={photo.image_url} target="_blank" rel="noopener noreferrer"><img loading="lazy" src={photo.image_url} alt={photo.caption || copy('Photo')} /></a>)}</div></>;
}
function Profile({ p }: { p: PublicProvider }) {
  const copy = useReleaseCopy(), word = useCatalogCopy(), { user } = useAuth(), { locale } = useRouter(), [shared, setShared] = useState(''), [version, setVersion] = useState(0);
  const name = providerName(p), image = publicWebUrl(p.profile_photo_url || p.logo_url), cover = publicWebUrl(p.cover_photo_url || p.cover_image_url), realtor = p.provider_type === 'realtor', kind = realtor ? 'realtor' : 'pro', trade = p.trade_category ? word(tradeName(p.trade_category)) : p.brokerage_name || '';
  const years = p.years_experience ?? p.years_in_business, about = p.bio || p.description || p.short_description, contacts = providerContacts(p);
  const share = async () => {
    const url = `${location.origin}/app/${realtor ? 'realtor' : 'pros/provider'}/${p.id}`;
    try { if (navigator.share) await navigator.share({ title: name, url }); else { await navigator.clipboard.writeText(url); setShared('Link copied'); } } catch (failure) { if ((failure as Error).name !== 'AbortError') setShared('The link could not be shared. Please try again.'); }
  };
  const facts = [years ? copy('{{count}} years of experience').replace('{{count}}', String(years)) : '', p.license_number ? `${copy('License')}: ${p.license_number}` : '', p.service_areas?.length ? `${copy('Works in')}: ${p.service_areas.join(', ')}` : ''].filter(Boolean);
  return <section className="pro">
    {cover && <img className="cover" src={cover} alt="" />}
    <div className="top">{image ? <img src={image} alt="" /> : <span className="initial" aria-hidden>{name.charAt(0)}</span>}<div><h1>{name}</h1><p>{[trade, providerArea(p)].filter(Boolean).join(' · ')}</p></div></div>
    <div className="reach">{contacts.map(contact => { const Icon = ICONS[contact.label] || IoGlobeOutline; return <a key={contact.label} className={contact.label === contacts[0].label ? 'first' : ''} href={contact.url} target={contact.label === 'Website' ? '_blank' : undefined} rel="noopener noreferrer"><Icon size={21} aria-hidden />{copy(contact.label)}</a>; })}<button type="button" onClick={() => void share()}><IoShareOutline size={21} aria-hidden />{copy('Share')}</button></div>
    {shared && <p className="hint" role="status">{copy(shared)}</p>}
    {(about || !!facts.length) && <><h2>{copy('About')}</h2>{about && <p className="about">{about}</p>}{facts.map(fact => <p key={fact} className="hint">{fact}</p>)}</>}
    {!!p.specialties?.length && <><h2>{copy('What they do')}</h2><div className="chips">{p.specialties.map(item => <span key={item} className="chip still">{word(item)}</span>)}</div></>}
    <Photos id={p.id} />
    <h2>{copy('What customers say')}</h2><Reviews key={`${user?.id}:${version}`} id={p.id} kind={kind} />
    <ProviderReviewForm providerId={p.id} kind={kind} signedIn={!!user} onSaved={() => setVersion(value => value + 1)} />
    {!contacts.length && !realtor && <Link href="/app/pros/new-project" locale={locale} className="main go-link">{copy('Ask for a quote')}</Link>}
  </section>;
}
export default function ProviderProfile({ kind }: { kind?: ProviderKind }) {
  const copy = useReleaseCopy(), router = useRouter(), { user } = useAuth(), id = typeof router.query.id === 'string' ? router.query.id : '', state = useProviderRead(JSON.stringify(['profile', kind, id]), () => getProvider(supabase, id, kind)), list = kind === 'realtor' ? '/app/realtors' : '/app/pros/browse';
  return <AppLayout><Head><title>{`${state.value ? providerName(state.value) : copy('Pro')} | Tavvy`}</title></Head><ToolHeader title={kind === 'realtor' ? 'Realtor' : 'Pro'} /><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}>
    {!router.isReady || state.loading ? <section><p role="status" className="hint">{copy('Loading…')}</p></section>
      : state.error ? <section role="alert"><h1>{copy('This page did not load')}</h1><button type="button" className="main" onClick={state.retry}>{copy('Try again')}</button></section>
      : !state.value ? <section><h1>{copy('This pro is not on Tavvy anymore')}</h1><Link href={list} locale={router.locale} className="main go-link">{copy('Browse pros')}</Link></section>
      : <Profile key={`${user?.id}:${state.value.id}`} p={state.value} />}
  </StepForm><style jsx global>{`
.ask .pro{padding-bottom:80px}.ask .pro .cover{display:block;width:100%;height:190px;object-fit:cover;border-radius:22px;margin-bottom:18px}
.ask .pro .top{display:flex;align-items:center;gap:16px}.ask .pro .top img,.ask .pro .top .initial{width:76px;height:76px;flex:none;border-radius:22px;object-fit:cover}.ask .pro .top .initial{display:grid;place-items:center;font-size:30px;font-weight:700;background:var(--tint);color:var(--link)}
.ask .pro .top h1{font-size:26px;margin:0;overflow-wrap:anywhere}.ask .pro .top p{margin:4px 0 0;color:var(--muted);font-size:16px}
.ask .reach{display:flex;gap:9px;margin-top:20px}.ask .reach a,.ask .reach button{flex:1;min-width:0;min-height:62px;padding:8px 4px;border:0;border-radius:18px;background:var(--panel);color:var(--text);display:grid;place-items:center;gap:3px;font:inherit;font-size:14px;font-weight:600;text-decoration:none;cursor:pointer}.ask .reach .first{background:var(--accent);color:#fff}
.ask .about{font-size:17px;line-height:1.5;margin:0;white-space:pre-wrap;overflow-wrap:anywhere}.ask .chip.still{cursor:default;display:inline-flex;align-items:center}
.ask .work{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:9px}.ask .work img{display:block;width:100%;aspect-ratio:1;object-fit:cover;border-radius:18px}
.ask .said{background:var(--panel);border-radius:18px;padding:16px 18px;font-size:16px}.ask .said ul{display:flex;flex-wrap:wrap;gap:7px;list-style:none;margin:0;padding:0}.ask .said li{padding:6px 12px;border-radius:14px;background:var(--tint);color:var(--link);font-size:15px;font-weight:600}.ask .said .careful{background:#f8dca6;color:#6b4200}.ask.dark .said .careful{background:#5a3c18;color:#ffd38a}
.ask .said h3{font-size:17px;margin:12px 0 0}.ask .said p{margin:10px 0 6px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}.ask .said small{color:var(--muted);font-size:14px}
.ask .go-link{display:grid;place-items:center;text-decoration:none}
`}</style></AppLayout>;
}
