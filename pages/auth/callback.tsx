import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import StepForm from '../../components/StepForm';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { supabase } from '../../lib/supabaseClient';
import { safeAuthRedirect } from '../../lib/authRedirect';

export default function AuthCallback() {
  const router = useRouter(), copy = useReleaseCopy();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!router.isReady) return;
    let cancelled = false;
    const complete = async () => {
      try {
        const url = new URL(window.location.href);
        const hash = new URLSearchParams(url.hash.slice(1));
        if (url.searchParams.has('error') || hash.has('error')) throw new Error('Sign in was not completed. Please try again.');
        // The shared Supabase client detects and validates the implicit OAuth callback.
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (!data.session) throw new Error('We could not complete sign in. Please try again.');
        if (!cancelled) {
          sessionStorage.setItem('tavvy_login_ts', Date.now().toString());
          await router.replace(safeAuthRedirect(url.searchParams.get('redirect')));
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    };
    complete();
    return () => { cancelled = true; };
  }, [router.isReady]);
  return <StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section className="on done">
    <h1>{copy(failed ? 'We could not sign you in' : 'Signing you in…')}</h1>
    {failed && <><p role="alert">{copy('Nothing is lost. Please try once more.')}</p><Link className="main" href={`/app/login?returnUrl=${encodeURIComponent(safeAuthRedirect(router.query.redirect))}`}>{copy('Try again')}</Link></>}
  </section></StepForm>;
}
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
