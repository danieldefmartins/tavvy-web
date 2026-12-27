/** Community rules, in plain words. */
import React from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import AppLayout from '../../components/AppLayout';
import StepForm from '../../components/StepForm';
import ToolHeader from '../../components/ToolHeader';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';

export default function CommunityGuidelines() {
  const copy = useReleaseCopy();
  const rules = [
    [copy('Be honest'), copy('Say what really happened to you. It helps the next person choose.')],
    [copy('Be respectful'), copy('Be kind to other people and to business owners. No insults, threats or bullying.')],
    [copy('Review real visits'), copy('Only review places you have been to yourself.')],
    [copy('Share photos of the place'), copy('Use your own photos. Nothing rude, hurtful or copied from someone else.')],
    [copy('Keep private things private'), copy('Do not post phone numbers, home addresses or other personal details, yours or anyone else’s.')],
    [copy('No ads and no fake reviews'), copy('Do not post ads or spam. Do not give or take money or gifts for a review.')],
    [copy('Tell us when something is wrong'), copy('Use the report button when you see something that breaks these rules. We check what you send.')],
  ];
  return <AppLayout requiredAccess="public"><Head><title>{`${copy('Community Guidelines')} | Tavvy`}</title></Head><ToolHeader title="Community rules" />
    <StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section className="rules">
      <p className="lead">{copy('Tavvy works when people can trust each other. These rules are for everyone.')}</p>
      <ul>{rules.map(([title, text]) => <li key={title}><b>{title}</b><span>{text}</span></li>)}</ul>
      <p className="hint">{copy('We can remove what they posted, pause their account or close it for good. It depends on how serious it is and how often it happens.')}</p>
      <Link href="/app/help" className="main">{copy('Get help')}</Link>
    </section><style jsx global>{`.ask .rules ul{list-style:none;margin:0 0 16px;padding:0 18px;background:var(--panel);border-radius:20px}.ask .rules li{padding:16px 0;border-top:1px solid var(--line)}.ask .rules li:first-child{border-top:0}.ask .rules li b{display:block;font-size:17px;font-weight:600}.ask .rules li span{display:block;margin-top:3px;font-size:16px;line-height:1.45;color:var(--muted)}.ask .rules a.main{display:flex;align-items:center;justify-content:center}`}</style></StepForm></AppLayout>;
}
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
