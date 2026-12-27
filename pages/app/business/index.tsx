/** Restaurant owners start here: continue with a restaurant they asked for, or find theirs. */
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoChevronForward, IoRestaurantOutline, IoSearch } from 'react-icons/io5';
import RestaurantCreateForm from '../../../components/RestaurantCreateForm';
import RestaurantOwnerLayout from '../../../components/RestaurantOwnerLayout';
import { useAuth } from '../../../contexts/AuthContext';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
import { claimStatusLabel, OWNER_CLAIM_COLUMNS, OwnerClaim, OwnerPlace } from '../../../lib/restaurantOwner';
import { supabase } from '../../../lib/supabaseClient';

export default function RestaurantLookup() {
  const copy = useReleaseCopy(), router = useRouter(), { user, loading: checking } = useAuth(), creating = router.query.add === '1';
  const [query, setQuery] = useState(''), [places, setPlaces] = useState<OwnerPlace[]>([]), [loading, setLoading] = useState(false), [searched, setSearched] = useState(false), [error, setError] = useState('');
  const [claimsData, setClaims] = useState<OwnerClaim[]>([]), [claimsFor, setClaimsFor] = useState(''), [claimsFailed, setClaimsFailed] = useState(false), [retry, setRetry] = useState(0);
  const claims = user?.id === claimsFor ? claimsData : [];
  useEffect(() => { if (typeof router.query.name === 'string') setQuery(router.query.name); }, [router.query.name]);
  useEffect(() => {
    let active = true; setClaimsFailed(false); if (!user) { setClaims([]); return; }
    supabase.from('pro_business_claims').select(OWNER_CLAIM_COLUMNS).eq('user_id', user.id).eq('claim_kind', 'restaurant').order('created_at', { ascending: false }).then(({ data, error: failure }) => { if (!active) return; if (failure) setClaimsFailed(true); else { setClaims((data || []) as OwnerClaim[]); setClaimsFor(user.id); } });
    return () => { active = false; };
  }, [user?.id, retry]);
  const search = async (event: React.FormEvent) => {
    event.preventDefault(); if (query.trim().length < 2) return;
    setLoading(true); setError(''); setSearched(false); setPlaces([]);
    const escaped = query.trim().replace(/[\\%_]/g, '\\$&');
    const { data, error: failure } = await supabase.from('places').select('id,name,street,city,region').ilike('name', `%${escaped}%`).order('name').limit(30);
    if (failure) setError('Search is not working right now. Please try again.'); else { setPlaces(data || []); setSearched(true); }
    setLoading(false);
  };
  const row = (key: string, href: string, name: string, detail: string) => <Link key={key} href={href} className="kind"><span className="sq"><IoRestaurantOutline size={22} aria-hidden /></span><span className="tx"><b>{name}</b><small>{detail}</small></span><IoChevronForward size={18} aria-hidden /></Link>;
  if (creating) return <RestaurantOwnerLayout title={copy('Add my restaurant')} back={null}><RestaurantCreateForm initialName={typeof router.query.name === 'string' ? router.query.name : query} onCancel={() => void router.push('/app/business', undefined, { shallow: true })} /></RestaurantOwnerLayout>;
  return <RestaurantOwnerLayout title={copy('Your restaurant on Tavvy')} back="/app/apps">
    <h1>{copy('Your restaurant on Tavvy')}</h1><p className="lead">{copy('Add your menu, photos and hours, so people know what to expect.')}</p>
    {claimsFailed && <p className="note" role="alert">{copy('Your restaurants could not load.')} <button type="button" className="text" onClick={() => setRetry(retry + 1)}>{copy('Try again')}</button></p>}
    {claims.length > 0 && <><h2>{copy('Your restaurants')}</h2><div className="list">{claims.map(claim => row(claim.id, `/app/business/${claim.place_id}`, claim.business_name, copy(claimStatusLabel(claim))))}</div></>}
    <form onSubmit={event => void search(event)}><h2>{copy(claims.length ? 'Find another restaurant' : 'Find your restaurant')}</h2>
      <label className="search" htmlFor="restaurant-search"><IoSearch size={20} aria-hidden /><input id="restaurant-search" required minLength={2} maxLength={120} autoComplete="organization" aria-label={copy('Restaurant name')} placeholder={copy('Restaurant name')} value={query} onChange={event => setQuery(event.target.value)} /></label>
      <button type="submit" className="main" style={{ marginTop: 10 }} disabled={loading}>{copy(loading ? 'Searching…' : 'Find my restaurant')}</button></form>
    {error && <p className="note" role="alert">{copy(error)}</p>}
    {searched && <div style={{ marginTop: 24 }} aria-live="polite">{!!places.length && <><h2>{copy('Which one is yours?')}</h2><div className="list">{places.map(place => row(place.id, `/app/business/claim?placeId=${place.id}`, place.name, [place.street, place.city, place.region].filter(Boolean).join(', ')))}</div></>}
      <p className="note">{copy(places.length ? 'Is yours not here, or at another address?' : 'We do not have it yet. You can add it now.')}</p>
      <button type="button" className={places.length ? 'main soft' : 'main'} onClick={() => void router.push({ pathname: '/app/business', query: { add: '1', name: query.trim() } }, undefined, { shallow: true })}>{copy('Add my restaurant')}</button></div>}
    {!user && !checking && <p className="hint center gap">{copy('Did you start before?')} <Link className="text" href="/app/login?returnUrl=%2Fapp%2Fbusiness">{copy('Sign in')}</Link></p>}
  </RestaurantOwnerLayout>;
}
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
