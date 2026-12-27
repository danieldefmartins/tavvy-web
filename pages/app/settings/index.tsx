/** Settings: every row here does something. Choices change in place. */
import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoChevronForward } from 'react-icons/io5';
import AppLayout from '../../../components/AppLayout';
import BlockedAuthors from '../../../components/BlockedAuthors';
import StepForm from '../../../components/StepForm';
import ToolHeader from '../../../components/ToolHeader';
import { useAuth } from '../../../contexts/AuthContext';
import { useThemeContext } from '../../../contexts/ThemeContext';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
import { DistanceUnit, distanceUnit, saveDistanceUnit } from '../../../lib/distanceUnit';

export default function SettingsPage() {
  const copy = useReleaseCopy(), router = useRouter(), { user, loading, signOut } = useAuth(), { isDark, setThemeMode } = useThemeContext();
  const [unit, setUnit] = useState<DistanceUnit>('miles'), [busy, setBusy] = useState(false);
  useEffect(() => setUnit(distanceUnit()), []);
  const locale = router.locale || 'en', language = new Intl.DisplayNames([locale], { type: 'language' }).of(locale) || locale;
  const go = (href: string, label: string, value?: string) => <Link key={href} href={href} className="set"><span>{copy(label)}</span>{value && <em>{value}</em>}<IoChevronForward size={18} className="flip" aria-hidden /></Link>;
  const pick = <T extends string,>(label: string, value: T, options: [T, string][], change: (next: T) => void) => <div className="set" role="group" aria-label={copy(label)}><span>{copy(label)}</span><div className="seg">{options.map(([key, text]) => <button key={key} type="button" aria-pressed={value === key} className={value === key ? 'on' : ''} onClick={() => change(key)}>{copy(text)}</button>)}</div></div>;
  const leave = async () => { setBusy(true); try { await signOut(); } catch (error) { console.error('[sign out]', error); } finally { setBusy(false); void router.push('/app', undefined, { locale }); } };
  return <AppLayout><Head><title>{`${copy('Settings')} | Tavvy`}</title><meta name="description" content="Tavvy settings" /></Head><ToolHeader title="Settings" />
    <StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section className="settings">
      <h2>{copy('Your account')}</h2>
      {loading ? <p className="hint" role="status">{copy('Loading…')}</p> : user ? <div className="card">{go('/app/profile/edit', 'Name and photo')}{go('/app/account/email', 'Email', user.email)}{go('/app/settings/password', 'Password')}</div>
        : <div className="card">{go('/app/login?returnUrl=%2Fapp%2Fsettings', 'Sign in')}{go('/app/signup?returnUrl=%2Fapp%2Fsettings', 'Create account')}</div>}
      <h2>{copy('How Tavvy looks')}</h2>
      <div className="card">{go('/app/settings/language', 'Language', language)}
        {pick('Appearance', isDark ? 'dark' : 'light', [['light', 'Light'], ['dark', 'Dark']], next => setThemeMode(next as 'light' | 'dark'))}
        {pick('Distances in', unit, [['miles', 'Miles'], ['kilometers', 'Kilometers']], next => { setUnit(next as DistanceUnit); saveDistanceUnit(next as DistanceUnit); })}</div>
      {user && <><h2>{copy('Safety')}</h2><div className="card blocked"><BlockedAuthors /></div></>}
      <h2>{copy('Help and rules')}</h2>
      <div className="card">{go('/app/help', 'Help')}{go('/app/guidelines', 'Community Guidelines')}{go('/privacy', 'Privacy Policy')}{go('/terms', 'Terms of Service')}</div>
      {user && <><button type="button" className="main quiet" disabled={busy} onClick={() => void leave()}>{copy(busy ? 'Signing out…' : 'Sign out')}</button><Link href="/app/settings/delete-account" className="gone">{copy('Delete account')}</Link></>}
    </section></StepForm>
    <style jsx global>{`
.ask .settings{padding-bottom:80px}.ask .settings h2{font-size:15px;color:var(--muted);font-weight:600;margin:26px 4px 8px}.ask .settings h2:first-child{margin-top:4px}
.ask .settings .card{background:var(--panel);border-radius:20px;overflow:hidden}.ask .settings .set{display:flex;align-items:center;gap:10px;min-height:56px;padding:8px 14px 8px 18px;color:var(--text);text-decoration:none;font-size:17px;border-top:1px solid var(--line)}.ask .settings .set:first-child{border-top:0}
.ask .settings .set>span{flex:1 1 auto}.ask .settings .set em{flex:0 1 auto;min-width:0;max-width:60%;text-align:end;font-style:normal;color:var(--muted);font-size:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ask .settings .set svg{color:var(--muted);flex:none}
.ask .settings .seg{margin-inline-start:auto;display:flex;flex-wrap:wrap;background:var(--bg);border-radius:14px;padding:3px}.ask .settings .seg button{min-height:40px;padding:0 13px;border:0;border-radius:11px;background:none;color:var(--muted);font:inherit;font-size:15px;cursor:pointer}.ask .settings .seg button.on{background:var(--accent);color:#fff;font-weight:600}
.ask .settings .quiet{background:var(--panel);color:var(--text)}.ask .settings .gone{display:flex;align-items:center;justify-content:center;min-height:52px;margin-top:4px;color:#b3261e;font-size:16px;text-decoration:none}.ask.dark .settings .gone{color:#ff9c94}[dir=rtl] .ask .flip{transform:scaleX(-1)}
.ask .settings .blocked section{padding:0}.ask .settings .blocked section>button{width:100%;min-height:56px;border:0;border-radius:0;text-align:start;font-size:17px;padding:8px 18px}.ask .settings .blocked section>div{padding:0 18px 14px;font-size:16px}
    `}</style></AppLayout>;
}
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
