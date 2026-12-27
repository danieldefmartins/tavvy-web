/** One look for getting in: sign in, create an account, forgotten password, choose a new password. */
import React, { useEffect, useRef, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { FcGoogle } from 'react-icons/fc';
import { IoCheckmark, IoChevronBack, IoLogoApple, IoMailOutline } from 'react-icons/io5';
import AppLayout from '../AppLayout';
import StepForm from '../StepForm';
import { useAuth } from '../../contexts/AuthContext';
import { useThemeContext } from '../../contexts/ThemeContext';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { canGoBackInApp } from '../../hooks/useAppNavigationHistory';
import { authProblem, MIN_PASSWORD } from '../../lib/authProblem';
import { safeAuthRedirect } from '../../lib/authRedirect';
import { startOAuth } from '../../lib/startOAuth';
import { supabase } from '../../lib/supabaseClient';

export type AuthMode = 'signin' | 'signup' | 'forgot' | 'password';
const TITLE: Record<AuthMode, string> = { signin: 'Welcome back', signup: 'Create your account', forgot: 'Forgot your password?', password: 'Choose a new password' };
const BUTTON: Record<AuthMode, [string, string]> = { signin: ['Sign in', 'Signing in…'], signup: ['Create account', 'Creating your account…'], forgot: ['Email me a link', 'Sending…'], password: ['Save new password', 'Saving…'] };

export default function AuthScreen({ mode }: { mode: AuthMode }) {
  const copy = useReleaseCopy(), router = useRouter(), { isDark } = useThemeContext(), { user, loading, signIn, signUp } = useAuth();
  const [name, setName] = useState(''), [email, setEmail] = useState(''), [password, setPassword] = useState(''), [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false), [problem, setProblem] = useState(''), [sent, setSent] = useState(false), [saved, setSaved] = useState(false), [resent, setResent] = useState(false), [recovering, setRecovering] = useState(mode === 'password');
  const heading = useRef<HTMLHeadingElement>(null);
  const asked = router.query.returnUrl || router.query.redirect, target = safeAuthRedirect(asked);
  const withTarget = (path: string) => target === '/app' ? path : `${path}?returnUrl=${encodeURIComponent(target)}`;

  // The link in the email signs the person in; the token sits after the # and is read once.
  useEffect(() => {
    if (mode !== 'password') return;
    let live = true; const hash = new URLSearchParams(window.location.hash.slice(1)), access_token = hash.get('access_token');
    (async () => {
      if (access_token && hash.get('type') === 'recovery') await supabase.auth.setSession({ access_token, refresh_token: hash.get('refresh_token') || '' });
      if (window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname);
    })().catch(error => console.error('[new password]', error)).finally(() => { if (live) setRecovering(false); });
    return () => { live = false; };
  }, [mode]);
  useEffect(() => { if (sent || saved) heading.current?.focus(); }, [sent, saved]);

  // Already signed in? There is nothing to do here.
  useEffect(() => { if (user && !busy && router.isReady && (mode === 'signin' || mode === 'signup')) void router.replace(target, undefined, { locale: router.locale }); }, [user, router.isReady]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); if (busy) return;
    const address = email.trim();
    if (mode !== 'password' && !/^\S+@\S+\.\S+$/.test(address)) { setProblem('Enter your email address.'); return; }
    if (mode === 'signin' && !password) { setProblem('Enter your password.'); return; }
    if ((mode === 'signup' || mode === 'password') && password.length < MIN_PASSWORD) { setProblem('Use at least 8 characters for your password.'); return; }
    setBusy(true); setProblem('');
    try {
      if (mode === 'signin') {
        await signIn(address, password);
        sessionStorage.setItem('tavvy_login_ts', Date.now().toString());
        await router.replace(target, undefined, { locale: router.locale });
      } else if (mode === 'signup') {
        await signUp(address, password, name.trim() || undefined, undefined, target);
        const { data: { session } } = await supabase.auth.getSession();
        if (session) await router.replace(target, undefined, { locale: router.locale }); else setSent(true);
      } else if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(address, { redirectTo: `${window.location.origin}/app/reset-password` });
        if (error) throw error; setSent(true);
      } else {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error; setPassword(''); setSaved(true);
      }
    } catch (error) { console.error(`[${mode}]`, error); setProblem(authProblem(error)); }
    finally { setBusy(false); }
  };
  const social = async (provider: 'apple' | 'google') => {
    setBusy(true); setProblem('');
    try { await startOAuth(provider, asked); } catch (error) { setProblem(authProblem(error)); setBusy(false); }
  };
  const again = async () => {
    if (busy) return; setBusy(true); setProblem('');
    try {
      const { error } = mode === 'forgot' ? await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/app/reset-password` })
        : await supabase.auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: `${window.location.origin}/auth/callback?redirect=${encodeURIComponent(target)}` } });
      if (error) throw error; setResent(true);
    } catch (error) { setProblem(authProblem(error)); } finally { setBusy(false); }
  };
  const back = () => { if (canGoBackInApp()) router.back(); else void router.push(mode === 'password' && user ? '/app/settings' : mode === 'signin' || mode === 'signup' ? '/app' : '/app/login', undefined, { locale: router.locale }); };
  const alert = !!problem && <p className="note" role="alert">{copy(problem)}</p>;
  const waiting = mode === 'password' && (recovering || (loading && !user)), expired = mode === 'password' && !waiting && !user && !saved;

  return <><Head><title>{`${copy(TITLE[mode])} | Tavvy`}</title><meta name="description" content="Your Tavvy account" />{mode === 'password' && <meta name="robots" content="noindex,nofollow" />}</Head><AppLayout hideTabBar>
    <StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section className="auth">
      <div className="top"><button type="button" className="round" aria-label={copy('Back')} onClick={back}><IoChevronBack size={22} className="flip" /></button><img src={isDark ? '/tavvy-logo-white.png' : '/tavvy-logo-dark.png'} alt="Tavvy" /><span /></div>
      {sent ? <div className="done"><span className="tick"><IoMailOutline size={34} /></span><h1 tabIndex={-1} ref={heading}>{copy('Check your email')}</h1><p>{copy(mode === 'forgot' ? 'If {{email}} has an account, a link to choose a new password is on its way.' : 'We sent a link to {{email}}. Open it to finish.').replace('{{email}}', email.trim())}</p><p>{copy('Nothing there? Look in your spam folder.')}</p>{alert}
          <button type="button" className="main" onClick={() => { setSent(false); setResent(false); void router.push(withTarget('/app/login'), undefined, { locale: router.locale }); }}>{copy('Go to sign in')}</button><button type="button" className="text skip" disabled={busy || resent} onClick={() => void again()}>{copy(resent ? 'Sent again' : 'Send it again')}</button></div>
      : saved ? <div className="done"><span className="tick"><IoCheckmark size={34} /></span><h1 tabIndex={-1} ref={heading}>{copy('Your new password is saved')}</h1><p>{copy('You are signed in.')}</p><button type="button" className="main" onClick={() => void router.push('/app', undefined, { locale: router.locale })}>{copy('Go to Home')}</button></div>
      : waiting ? <p role="status" className="hint">{copy('Loading…')}</p>
      : expired ? <><h1>{copy('This link no longer works')}</h1><p className="hint">{copy('Links work once and only for a short time. We can send you a new one.')}</p><button type="button" className="main" onClick={() => void router.push('/app/forgot-password', undefined, { locale: router.locale })}>{copy('Get a new link')}</button></>
      : <><h1>{copy(TITLE[mode])}</h1>
        {mode === 'forgot' && <p className="hint lead">{copy('Tell us your email and we will send you a link to choose a new one.')}</p>}
        {(mode === 'signin' || mode === 'signup') && <>{target !== '/app' && <p className="hint lead">{copy('We will take you right back to what you were doing.')}</p>}
          <div className="list"><button type="button" className="row social" disabled={busy} onClick={() => void social('apple')}><IoLogoApple size={22} />{copy('Continue with Apple')}</button><button type="button" className="row social" disabled={busy} onClick={() => void social('google')}><FcGoogle size={21} />{copy('Continue with Google')}</button></div>
          <p className="or"><span>{copy('or use your email')}</span></p></>}
        <form onSubmit={submit} noValidate>
          {mode === 'signup' && <label>{copy('Your name')}<input className="field" autoComplete="name" value={name} onChange={event => setName(event.target.value)} /></label>}
          {mode !== 'password' && <label>{copy('Email')}<input className="field" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} value={email} onChange={event => setEmail(event.target.value)} /></label>}
          {mode !== 'forgot' && <div className="pw"><label htmlFor="pw">{copy(mode === 'password' ? 'New password' : 'Password')}</label><div><input id="pw" className="field" type={show ? 'text' : 'password'} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} aria-describedby={mode === 'signin' ? undefined : 'pw-hint'} value={password} onChange={event => setPassword(event.target.value)} /><button type="button" className="text" aria-pressed={show} onClick={() => setShow(!show)}>{copy(show ? 'Hide' : 'Show')}</button></div>{mode !== 'signin' && <p className="hint" id="pw-hint">{copy('At least 8 characters.')}</p>}</div>}
          {mode === 'signin' && <Link className="forgot" href="/app/forgot-password">{copy('Forgot your password?')}</Link>}
          {alert}
          {problem === 'Open the link we emailed you first, then sign in.' && <button type="button" className="text" disabled={busy || resent} onClick={() => void again()}>{copy(resent ? 'Sent again' : 'Send it again')}</button>}
          <button type="submit" className="main" disabled={busy}>{copy(BUTTON[mode][busy ? 1 : 0])}</button>
        </form>
        {mode === 'signup' && <p className="hint center">{copy('By creating an account you agree to our')} <Link href="/terms">{copy('Terms')}</Link> · <Link href="/privacy">{copy('Privacy Policy')}</Link></p>}
        {mode === 'signin' && <Link className="swap" href={withTarget('/app/signup')}>{copy('New here? Create an account')}</Link>}
        {mode === 'signup' && <Link className="swap" href={withTarget('/app/login')}>{copy('Have an account? Sign in')}</Link>}</>}
    </section></StepForm></AppLayout>
    <style jsx global>{`
.ask .auth{max-width:440px}.ask .auth .top{display:grid;grid-template-columns:44px 1fr 44px;align-items:center;margin-bottom:34px}.ask .auth .top img{height:34px;width:auto;justify-self:center}
.ask .auth h1{margin-bottom:12px}.ask .auth .lead{margin:0 0 20px;font-size:17px;line-height:1.45}.ask .auth .list{margin:20px 0 0}.ask .auth .social{justify-content:center;font-weight:600}.ask .auth .social:disabled{opacity:.5}
.ask .auth .or{display:flex;align-items:center;gap:14px;color:var(--muted);font-size:15px;margin:20px 0}.ask .auth .or::before,.ask .auth .or::after{content:'';flex:1;height:1px;background:var(--line)}
.ask .auth form{margin-top:20px}.ask .auth .pw label{margin-bottom:7px}.ask .auth .pw>div{position:relative}.ask .auth .pw .field{padding-inline-end:92px}.ask .auth .pw .text{position:absolute;inset-inline-end:8px;top:5px;padding:0 12px;font-size:15px}
.ask .auth .forgot{display:inline-flex;align-items:center;min-height:44px;color:var(--link);font-weight:600;font-size:16px;text-decoration:none}.ask .auth .swap{display:flex;align-items:center;justify-content:center;min-height:52px;margin-top:10px;color:var(--link);font-weight:700;font-size:17px;text-decoration:none}
.ask .auth .hint a{color:var(--link);font-weight:600}.ask .auth .done{padding-top:8vh}[dir=rtl] .ask .flip{transform:scaleX(-1)}
    `}</style></>;
}
