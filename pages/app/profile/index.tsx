/** You: who you are on Tavvy, what you have said and what you have kept. */
import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoChevronForward, IoLocationOutline, IoSettingsOutline } from 'react-icons/io5';
import { FaInstagram, FaTiktok, FaYoutube, FaXTwitter } from 'react-icons/fa6';
import AppLayout from '../../../components/AppLayout';
import StepForm from '../../../components/StepForm';
import { useAuth } from '../../../contexts/AuthContext';
import { useReviewWord } from '../../../hooks/useCatalogCopy';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
import { MyReviews, loadMyReviews } from '../../../lib/myReviews';
import { listSavedPlaces } from '../../../lib/savedPlaces';
import { supabase } from '../../../lib/supabaseClient';

const SOCIAL = [['instagram_url', 'Instagram', FaInstagram], ['tiktok_url', 'TikTok', FaTiktok], ['youtube_url', 'YouTube', FaYoutube], ['twitter_url', 'X', FaXTwitter]] as const;
const web = (value: any) => typeof value === 'string' && /^https?:\/\//i.test(value) ? value : '';
export default function ProfilePage() {
  const copy = useReleaseCopy(), said = useReviewWord(), router = useRouter(), { user, loading: checking, signOut } = useAuth();
  const [person, setPerson] = useState<any>(null), [mine, setMine] = useState<MyReviews | null>(null), [saved, setSaved] = useState<number | null>(null), [failed, setFailed] = useState(false), [retry, setRetry] = useState(0), [all, setAll] = useState(false);
  useEffect(() => {
    let live = true; setPerson(null); setMine(null); setSaved(null); setFailed(false); if (!user) return;
    supabase.from('profiles').select('*').eq('user_id', user.id).maybeSingle().then(({ data }) => { if (live) setPerson(data || {}); });
    loadMyReviews(supabase).then(value => { if (live) setMine(value); }).catch(() => { if (live) setFailed(true); });
    listSavedPlaces(supabase, user.id).then(rows => { if (live) setSaved(rows.length); }).catch(() => undefined);
    return () => { live = false; };
  }, [user?.id, retry]);
  const known = user?.user_metadata || {}, name = person?.display_name || known.display_name || known.full_name || copy('Tavvy member'), face = person?.avatar_url || known.avatar_url, where = [person?.city, person?.state].filter(Boolean).join(', ');
  const social = SOCIAL.filter(([key]) => web(person?.[key])), reviews = mine?.reviews || [], shown = all ? reviews : reviews.slice(0, 5);
  const day = (value: string) => { const date = new Date(value); return Number.isFinite(date.getTime()) ? date.toLocaleDateString(router.locale || 'en', { month: 'short', day: 'numeric', year: 'numeric', ...(/T00:00:00/.test(value) ? { timeZone: 'UTC' } : {}) }) : ''; };
  const leave = async () => { await signOut(); void router.push('/app'); };
  return <AppLayout><Head><title>{`${copy('Profile')} | Tavvy`}</title></Head><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section style={{ paddingTop: 16 }}>
    {checking ? <p role="status" className="hint">{copy('Loading…')}</p> : !user ? <><h1>{copy('Your Tavvy')}</h1><p className="hint lead">{copy('Keep places, share what you know about them and make your own digital card.')}</p><button type="button" className="main" onClick={() => void router.push('/app/login?redirect=%2Fapp%2Fprofile')}>{copy('Sign in')}</button><button type="button" className="text skip" onClick={() => void router.push('/app/signup?redirect=%2Fapp%2Fprofile')}>{copy('Create an account')}</button><div className="list" style={{ marginTop: 28 }}><Link className="row" href="/app/settings">{copy('Settings')}<IoChevronForward size={18} aria-hidden /></Link></div></> : <>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}><Link href="/app/settings" className="round" aria-label={copy('Settings')}><IoSettingsOutline size={22} /></Link></div>
      <div className="me"><div className="face">{face ? <img src={face} alt="" /> : name.trim().charAt(0).toUpperCase()}</div><h1>{name}</h1>{(person?.username || where) && <p>{[person?.username && `@${person.username}`, where].filter(Boolean).join(' · ')}</p>}{person?.bio && <p className="bio">{person.bio}</p>}
        {!!social.length && <nav aria-label={copy('Your social accounts')}>{social.map(([key, label, Icon]) => <a key={key} href={web(person[key])} target="_blank" rel="noopener noreferrer" aria-label={label}><Icon size={20} /></a>)}</nav>}
        <Link href="/app/profile/edit" className="chip">{copy('Edit profile')}</Link></div>
      <div className="list"><Link className="row" href="/app/saved">{copy('Saved places')}<span>{saved ?? ''}<IoChevronForward size={18} aria-hidden /></span></Link><Link className="row" href="/app/ecard">{copy('Your eCards')}<IoChevronForward size={18} aria-hidden /></Link></div>
      <h2>{copy('Your reviews')}{mine?.total ? ` · ${mine.total}` : ''}</h2>
      {failed ? <p className="note" role="alert">{copy('We could not load this. Check your internet and try again.')} <button type="button" className="text" onClick={() => setRetry(retry + 1)}>{copy('Try again')}</button></p>
        : !mine ? <p role="status" className="hint">{copy('Loading…')}</p>
        : !mine.reviews ? <p className="note">{copy('To see or change one, open the place you reviewed.')}</p>
        : !reviews.length ? <><p className="note">{copy('Been somewhere lately? A few taps tell the next person what to expect.')}</p><button type="button" className="main" onClick={() => void router.push('/app')}>{copy('Find a place')}</button></>
        : <><div className="list">{shown.map(review => <div key={review.id} className="kept"><Link href={`/app/place/${review.placeId}`}><span className="pic">{review.photo ? <img src={review.photo} alt="" loading="lazy" /> : <IoLocationOutline size={24} />}</span><span className="tx"><b>{review.place}</b><small>{[day(review.date), ...review.signals.slice(0, 2).map(label => said(label))].filter(Boolean).join(' · ')}</small>{review.note && <p>{review.note.length > 110 ? `${review.note.slice(0, 107)}…` : review.note}</p>}</span></Link></div>)}</div>{reviews.length > shown.length && <button type="button" className="text skip" onClick={() => setAll(true)}>{copy('Show all')}</button>}</>}
      <button type="button" className="text skip" style={{ marginTop: 28 }} onClick={() => void leave()}>{copy('Sign out')}</button>
    </>}
  </section></StepForm></AppLayout>;
}
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
