import React from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import StepForm from '../components/StepForm';
import { useReleaseCopy } from '../hooks/useReleaseCopy';

export default function Custom500() {
  const copy = useReleaseCopy();
  return <><Head><title>{`${copy('Something went wrong')} | Tavvy`}</title></Head><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section className="done" role="alert">
    <h1>{copy('Something went wrong')}</h1><p>{copy('The problem is on our side. Wait a minute, then try again.')}</p>
    <button type="button" className="main" onClick={() => window.location.reload()}>{copy('Try again')}</button>
    <Link href="/app" className="text skip" style={{ display: 'grid', placeItems: 'center', textDecoration: 'none' }}>{copy('Go to Tavvy')}</Link>
  </section></StepForm></>;
}
export const getStaticProps = async ({ locale }: { locale?: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
