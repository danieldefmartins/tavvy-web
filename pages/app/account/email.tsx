/** Change the email you sign in with: one field, one button. */
import React, { useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoMailOutline } from 'react-icons/io5';
import AppLayout from '../../../components/AppLayout';
import StepForm from '../../../components/StepForm';
import ToolHeader from '../../../components/ToolHeader';
import { useAuth } from '../../../contexts/AuthContext';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
import { authProblem } from '../../../lib/authProblem';
import { supabase } from '../../../lib/supabaseClient';

export default function EmailPage() {
  const copy = useReleaseCopy(), router = useRouter(), { user, loading } = useAuth();
  const [email, setEmail] = useState(''), [busy, setBusy] = useState(false), [problem, setProblem] = useState(''), [sent, setSent] = useState(false);
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); if (busy) return;
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setProblem('Enter your email address.'); return; }
    setBusy(true); setProblem('');
    try { const { error } = await supabase.auth.updateUser({ email: email.trim() }); if (error) throw error; setSent(true); }
    catch (error) { console.error('[change email]', error); setProblem(authProblem(error)); } finally { setBusy(false); }
  };
  return <AppLayout><Head><title>{`${copy('Change your email')} | Tavvy`}</title><meta name="robots" content="noindex,nofollow" /></Head><ToolHeader title="Email" onBack={() => void router.push('/app/settings')} />
    <StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section aria-label={copy('Change your email')}>
      {sent ? <div className="done"><span className="tick"><IoMailOutline size={34} /></span><h1>{copy('Check your email')}</h1><p>{copy('We sent a link to {{email}}. Open it to finish.').replace('{{email}}', email.trim())}</p><p>{copy('Until then you still sign in with your old email.')}</p><button type="button" className="main" onClick={() => void router.push('/app/settings')}>{copy('Done')}</button></div>
        : loading ? <p role="status" className="hint">{copy('Loading…')}</p>
        : !user ? <><h1>{copy('Change your email')}</h1><button type="button" className="main" onClick={() => void router.push({ pathname: '/app/login', query: { returnUrl: '/app/account/email' } })}>{copy('Sign in')}</button></>
        : <form onSubmit={save} noValidate><p className="kicker">{user.email}</p><h1>{copy('Change your email')}</h1><label>{copy('New email')}<input className="field" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} value={email} onChange={event => setEmail(event.target.value)} /></label>{!!problem && <p className="note" role="alert">{copy(problem)}</p>}<button type="submit" className="main" disabled={busy}>{copy(busy ? 'Saving…' : 'Save')}</button></form>}
    </section></StepForm></AppLayout>;
}
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
