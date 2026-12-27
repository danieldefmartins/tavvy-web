/** Where people land after paying for eCard Pro. It only says "Pro" once our billing service says so. */
import React, { useEffect, useRef } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import StepForm from '../../../components/StepForm';
import { useAuth } from '../../../contexts/AuthContext';
import { useECardEntitlement } from '../../../hooks/useECardEntitlement';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
export default function ECardCheckoutReturn() {
  const copy = useReleaseCopy(), router = useRouter(), { user, loading: authLoading } = useAuth(), { entitlement, loading, error, refresh } = useECardEntitlement();
  const pro = !!entitlement?.ecard_active, tries = useRef(0), home = () => void router.push('/app/ecard');
  // The payment can take a few seconds to reach us, so keep looking for a minute.
  useEffect(() => { if (!user || pro || loading || tries.current >= 12) return; const timer = setTimeout(() => { tries.current++; void refresh(); }, 5000); return () => clearTimeout(timer); }, [user, pro, loading, refresh]);
  const waiting = authLoading || (!!user && !pro && tries.current < 12);
  const title = pro ? 'You are Pro' : waiting ? 'Checking your payment…' : user ? 'We could not see your payment yet' : 'Sign in to see your plan';
  return <><Head><title>{`${copy(title)} | Tavvy`}</title><meta name="robots" content="noindex" /></Head><StepForm step={0} of={0} onBack={home} onClose={home}><section>
    <h1 role="status">{copy(title)}</h1>
    {pro ? <><p className="hint">{copy('Your card can use every design now. Open it to publish.')}</p><Link className="main" href="/app/ecard">{copy('Open your cards')}</Link></>
      : waiting ? <p className="hint">{copy('This takes a few seconds.')}</p>
      : user ? <><p className="hint">{copy(error ? 'We could not load this. Check your internet and try again.' : 'Do not pay again. Wait a minute and check once more, or write to support@tavvy.com.')}</p><button type="button" className="main" onClick={() => void refresh()}>{copy('Check again')}</button></>
      : <Link className="main" href="/app/login?returnTo=%2Fecard%2Fpremium%2Fsuccess">{copy('Sign in')}</Link>}
  </section></StepForm></>;
}
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale, ['common'])) } });
