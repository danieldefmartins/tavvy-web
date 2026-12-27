/** Delete an account for good: what goes, what stays, one tick, one button. */
import React, { useEffect, useRef, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import AppLayout from '../../../components/AppLayout';
import StepForm from '../../../components/StepForm';
import ToolHeader from '../../../components/ToolHeader';
import { useAuth } from '../../../contexts/AuthContext';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
import { AccountDeletionAvailability, createDeletionViewGuard, deleteCurrentAccount, getAccountDeletionAvailability } from '../../../lib/accountDeletion';

const FACTS = ['Your reviews, saved places, photos and eCards are removed.', 'Business pages you own are turned off, not deleted, so other people’s reviews are kept.', 'Plans you paid for on tavvy.com are cancelled for you.', 'Paid through Apple? Cancel that plan in your App Store settings first. We cannot cancel it for you.'];
export default function DeleteAccountPage() {
  const copy = useReleaseCopy(), router = useRouter(), { user, session, loading, signOut } = useAuth();
  const [availability, setAvailability] = useState<AccountDeletionAvailability | null>(null), [sure, setSure] = useState(false), [busy, setBusy] = useState(false), [problem, setProblem] = useState(''), [deleted, setDeleted] = useState(false);
  const guard = useRef(createDeletionViewGuard()).current; guard.setSession(user?.id ?? null, session?.access_token ?? null);
  useEffect(() => {
    guard.mount(); const ticket = guard.begin(); setAvailability(null); setSure(false); setProblem('');
    void getAccountDeletionAvailability().then(result => { if (guard.current(ticket)) setAvailability(result); });
    return () => guard.dispose();
  }, [guard, user?.id]);
  const remove = async () => {
    if (!sure || busy || !user) return;
    const ticket = guard.begin(); setBusy(true); setProblem('');
    try { await deleteCurrentAccount(); if (guard.current(ticket)) setDeleted(true); await signOut().catch(() => {}); }
    catch (failure) { console.error('[delete account]', failure); if (guard.current(ticket)) setProblem('Your account was not fully deleted. Try again, or email support@tavvy.com.'); }
    finally { setBusy(false); }
  };
  return <AppLayout><Head><title>{`${copy('Delete account')} | Tavvy`}</title><meta name="robots" content="noindex,nofollow" /></Head><ToolHeader title="Delete account" onBack={() => void router.push('/app/settings')} /><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section aria-label={copy('Delete account')} data-deletion-status={deleted ? 'deleted' : availability?.status || 'loading'}>
    {deleted ? <><h1>{copy('Your account is deleted')}</h1><p className="hint">{copy('You are signed out. You can still look around Tavvy without an account.')}</p><button type="button" className="main" onClick={() => void router.push('/app')}>{copy('Go to Home')}</button></>
      : loading ? <p role="status" className="hint">{copy('Loading…')}</p>
      : !user ? <><h1>{copy('Delete account')}</h1><p className="hint">{copy('Sign in first, so we know which account to delete.')}</p><button type="button" className="main" onClick={() => void router.push({ pathname: '/app/login', query: { returnUrl: '/app/settings/delete-account' } })}>{copy('Sign in')}</button></>
      : !availability ? <p role="status" className="hint">{copy('Loading…')}</p>
      : availability.status === 'unavailable' ? <><h1>{copy('Delete account')}</h1><p className="note" role="alert">{copy('We cannot delete accounts right now. Nothing was changed. Try again later, or email support@tavvy.com.')}</p></>
      : <><p className="kicker">{user.email}</p><h1>{copy('Delete this account for good?')}</h1><ul className="facts">{FACTS.map(fact => <li key={fact}>{copy(fact)}</li>)}</ul>
        <button type="button" className="switch" role="switch" aria-checked={sure} disabled={busy} onClick={() => setSure(!sure)}><span>{copy('I understand this cannot be undone')}</span><i className={sure ? 'on' : ''} aria-hidden /></button>
        {!!problem && <p className="note" role="alert">{copy(problem)}</p>}
        <button type="button" className="main danger" disabled={!sure || busy} onClick={() => void remove()}>{copy(busy ? 'Deleting…' : 'Delete my account')}</button><button type="button" className="text skip" disabled={busy} onClick={() => void router.push('/app/settings')}>{copy('Keep my account')}</button></>}
  </section></StepForm><style jsx global>{`.ask .facts{margin:0 0 22px;padding-inline-start:22px;font-size:17px;line-height:1.5;display:grid;gap:10px}.ask .main.danger{background:#b3261e}`}</style></AppLayout>;
}
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
