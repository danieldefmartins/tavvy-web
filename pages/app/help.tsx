/** Help: short answers with a button that takes you there, and one real way to reach us. */
import React from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { IoChevronDown, IoChevronForward, IoMailOutline } from 'react-icons/io5';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import AppLayout from '../../components/AppLayout';
import StepForm from '../../components/StepForm';
import ToolHeader from '../../components/ToolHeader';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { HELP_TOPICS, SUPPORT_EMAIL } from '../../lib/helpTopics';

export default function HelpScreen() {
  const copy = useReleaseCopy(), { locale } = useRouter();
  return <><Head><title>{copy('Help')} | Tavvy</title><meta name="description" content="Short answers about reviews, places, eCards and your account on Tavvy." /></Head><AppLayout><ToolHeader title="Help" /><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section>
    <h1>{copy('How can we help?')}</h1>
    <div className="faq">{HELP_TOPICS.map(topic => <details key={topic.question}><summary>{copy(topic.question)}<IoChevronDown size={18} aria-hidden /></summary><p>{copy(topic.answer)}</p>{topic.link && <Link className="go" href={topic.link.href} locale={locale}>{copy(topic.link.label)}<IoChevronForward size={16} aria-hidden /></Link>}</details>)}</div>
    <h2>{copy('Still need help?')}</h2><a className="row" href={`mailto:${SUPPORT_EMAIL}`}><span><IoMailOutline size={22} aria-hidden />{copy('Send us an email')}</span><small>{SUPPORT_EMAIL}</small></a>
    <p className="links"><Link href="/app/guidelines" locale={locale}>{copy('Community rules')}</Link><Link href="/privacy" locale={locale}>{copy('Privacy')}</Link><Link href="/terms" locale={locale}>{copy('Terms')}</Link></p>
  </section></StepForm><style jsx global>{`
.ask .faq{display:grid;gap:9px}
.ask .faq details{background:var(--panel);border-radius:18px;padding:0 18px;margin:0}
.ask .faq summary{display:flex;align-items:center;justify-content:space-between;gap:14px;min-height:58px;padding:6px 0;box-sizing:border-box;color:var(--text);font-size:17px;font-weight:600;cursor:pointer;list-style:none}
.ask .faq summary::-webkit-details-marker{display:none}
.ask .faq summary svg{flex:none;color:var(--muted);transition:transform .18s}
.ask .faq details[open] summary svg{transform:rotate(180deg)}
.ask .faq summary:focus-visible{outline:3px solid var(--link);outline-offset:4px;border-radius:12px}
.ask .faq p{margin:0;padding-bottom:16px;font-size:16px;line-height:1.5;color:var(--muted)}
.ask .faq .go{display:inline-flex;align-items:center;gap:5px;min-height:44px;margin:-10px 0 8px;color:var(--link);font-weight:700;font-size:16px;text-decoration:none}
.ask a.row{text-decoration:none;box-sizing:border-box;flex-wrap:wrap}.ask a.row small{color:var(--muted);font-size:15px}
.ask .links{display:flex;flex-wrap:wrap;gap:4px 22px;margin:22px 2px 60px}.ask .links a{color:var(--muted);font-size:15px;min-height:44px;display:inline-flex;align-items:center}
@media(prefers-reduced-motion:reduce){.ask .faq summary svg{transition:none}}
`}</style></AppLayout></>;
}
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
