import React from 'react';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import ProviderDirectory from '../../../components/providers/ProviderDirectory';
export default function BrowsePros() { return <ProviderDirectory kind="pros" />; }
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
