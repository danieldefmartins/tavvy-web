/** Pick the language Tavvy speaks. */
import React, { useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoCheckmark } from 'react-icons/io5';
import AppLayout from '../../../components/AppLayout';
import StepForm from '../../../components/StepForm';
import ToolHeader from '../../../components/ToolHeader';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';

const LANGUAGES: [string, string][] = [['en', 'English'], ['es', 'Español'], ['pt', 'Português'], ['fr', 'Français'], ['de', 'Deutsch'], ['it', 'Italiano'], ['nl', 'Nederlands'], ['tr', 'Türkçe'], ['ru', 'Русский'], ['ar', 'العربية'], ['hi', 'हिन्दी'], ['id', 'Bahasa Indonesia'], ['vi', 'Tiếng Việt'], ['th', 'ไทย'], ['ja', '日本語'], ['ko', '한국어'], ['zh', '中文']];
export default function LanguageSettingsPage() {
  const router = useRouter(), copy = useReleaseCopy(), [busy, setBusy] = useState(''), current = busy || router.locale || 'en';
  const choose = async (code: string) => {
    if (code === current || busy) return;
    setBusy(code);
    try { localStorage.setItem('tavvy-locale', code); } catch { /* private window */ }
    try { await router.replace({ pathname: router.pathname, query: router.query }, router.asPath, { locale: code, scroll: false }); } finally { setBusy(''); }
  };
  return <AppLayout><Head><title>{`${copy('Language')} | Tavvy`}</title></Head><ToolHeader title="Language" onBack={() => void router.push('/app/settings')} /><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section>
    <div className="list" role="radiogroup" aria-label={copy('Language')}>{LANGUAGES.map(([code, name]) => <button type="button" key={code} className="row" role="radio" aria-checked={current === code} lang={code} onClick={() => void choose(code)}>{name}{current === code && <IoCheckmark size={22} color="var(--link)" aria-hidden />}</button>)}</div>
  </section></StepForm></AppLayout>;
}
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
