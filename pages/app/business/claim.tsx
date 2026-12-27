/** Ask to run a restaurant that is already on Tavvy. Without a restaurant in the address there is nothing to ask for, so it opens the search. */
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import RestaurantOwnerLayout from '../../../components/RestaurantOwnerLayout';
import { useAuth } from '../../../contexts/AuthContext';
import { useQueryReady } from '../../../hooks/useQueryReady';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
import { getRestaurantWorkspace, isPlaceId, OwnerPlace, submitRestaurantClaim } from '../../../lib/restaurantOwner';
import { supabase } from '../../../lib/supabaseClient';

export default function ClaimRestaurant() {
  const copy = useReleaseCopy(), router = useRouter(), queryReady = useQueryReady(), { user, loading: authLoading } = useAuth();
  const placeId = typeof router.query.placeId === 'string' ? router.query.placeId : '', known = isPlaceId(placeId);
  const returnUrl = `/app/business/claim?placeId=${encodeURIComponent(placeId)}`;
  const [place, setPlace] = useState<OwnerPlace | null>(null), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const [name, setName] = useState(''), [role, setRole] = useState(''), [email, setEmail] = useState(''), [phone, setPhone] = useState(''), [accepted, setAccepted] = useState(false);
  useEffect(() => { if (queryReady && !known) void router.replace('/app/business');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryReady, known]);
  useEffect(() => { let active = true; if (!known) return; setError(''); setPlace(null); supabase.from('places').select('id,name,street,city,region').eq('id', placeId).maybeSingle().then(({ data, error: failure }) => { if (!active) return; if (failure || !data) setError('We could not open this restaurant. Go back and find it again.'); else setPlace(data); }); return () => { active = false; }; }, [placeId, known]);
  useEffect(() => { let active = true; if (!user || !known) return; setEmail(user.email || ''); getRestaurantWorkspace(supabase, placeId).then(workspace => { if (active && workspace.claim) void router.replace(`/app/business/${placeId}`); }).catch(() => { if (active) setError('We could not check if you already asked. Refresh the page before you send this.'); }); return () => { active = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, placeId, known]);
  const submit = async (event: React.FormEvent) => { event.preventDefault(); if (!user || !place || busy) return; setBusy(true); setError(''); try { await submitRestaurantClaim(supabase, { placeId, name, role, email, phone, accepted }); await router.replace(`/app/business/${placeId}`); } catch (failure) { setError((failure as Error).message); } finally { setBusy(false); } };
  const alert = error && <p className="note" role="alert">{copy(error)}</p>;
  return <RestaurantOwnerLayout title={copy('Is this your restaurant?')}>
    {!known || (!place && !error) ? <p className="hint" role="status">{copy('Loading…')}</p> : !place ? <>{alert}<Link className="main" href="/app/business">{copy('Find your restaurant')}</Link></> : <>
      <h1>{place.name}</h1><p className="lead">{[place.street, place.city, place.region].filter(Boolean).join(', ')}</p>
      {authLoading ? <p className="hint" role="status">{copy('Loading…')}</p> : !user ? <>{alert}<p>{copy('Is this your restaurant? Sign in first, then tell us who you are.')}</p>
        <Link className="main" href={`/app/signup?returnUrl=${encodeURIComponent(returnUrl)}&context=restaurant`}>{copy('Create a restaurant account')}</Link><Link className="text skip" href={`/app/login?returnUrl=${encodeURIComponent(returnUrl)}`}>{copy('Sign in')}</Link></>
      : <form onSubmit={event => void submit(event)}><p className="hint" style={{ margin: '0 0 20px' }}>{copy('We use this to check that you run the restaurant. It never shows on your page.')}</p>
        <label htmlFor="claim-name">{copy('Your full name')}<input className="field" id="claim-name" required maxLength={120} autoComplete="name" value={name} onChange={event => setName(event.target.value)} /></label>
        <label htmlFor="claim-role">{copy('Your role')}<input className="field" id="claim-role" required maxLength={80} placeholder={copy('Owner or manager')} value={role} onChange={event => setRole(event.target.value)} /></label>
        <label htmlFor="claim-email">{copy('Business email')}<input className="field" id="claim-email" type="email" required maxLength={254} autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} /></label>
        <label htmlFor="claim-phone">{copy('Phone')}<input className="field" id="claim-phone" type="tel" required maxLength={32} autoComplete="tel" value={phone} onChange={event => setPhone(event.target.value)} /></label>
        <label className="tickbox"><input type="checkbox" required checked={accepted} onChange={event => setAccepted(event.target.checked)} />{copy('I am allowed to speak for this restaurant, and what I wrote is true.')}</label>
        {alert}<button type="submit" className="main" disabled={busy}>{copy(busy ? 'Sending…' : 'Ask to run this page')}</button><p className="hint center">{copy('You can edit the page after we confirm it is yours.')}</p></form>}</>}
  </RestaurantOwnerLayout>;
}
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
