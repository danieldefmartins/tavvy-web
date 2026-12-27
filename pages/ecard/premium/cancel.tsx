/** Where people land when they close the payment page without paying. */
import React from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import StepForm from '../../../components/StepForm';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
export default function ECardCheckoutCancel() {
  const copy = useReleaseCopy(), router = useRouter(), home = () => void router.push('/app/ecard');
  return <><Head><title>{`${copy('You did not pay')} | Tavvy`}</title><meta name="robots" content="noindex" /></Head><StepForm step={0} of={0} onBack={home} onClose={home}><section><h1>{copy('You did not pay')}</h1><p className="hint">{copy('Your cards are still saved. You can go Pro any time.')}</p><Link className="main" href="/app/ecard">{copy('Back to your cards')}</Link></section></StepForm></>;
}
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale, ['common'])) } });
