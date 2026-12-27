import React from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import StepForm from '../components/StepForm';
import { useReleaseCopy } from '../hooks/useReleaseCopy';

export default function Custom404() {
  const copy = useReleaseCopy();
  return <><Head><title>{`${copy('Page not found')} | Tavvy`}</title></Head><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section className="done">
    <h1>{copy('This page is not here')}</h1><p>{copy('The link may be old, or have a typing mistake.')}</p>
    <Link href="/app" className="main" style={{ display: 'grid', placeItems: 'center' }}>{copy('Go to Tavvy')}</Link>
  </section></StepForm></>;
}
export const getStaticProps = async ({ locale }: { locale?: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
