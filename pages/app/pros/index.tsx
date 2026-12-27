/** Pros home: pick a service, see the pros, or join as one. */
import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoBrushOutline, IoBusOutline, IoChevronForward, IoFlashOutline, IoHammerOutline, IoHomeOutline, IoLeafOutline, IoPersonOutline, IoSnowOutline, IoSparklesOutline, IoWaterOutline } from 'react-icons/io5';
import AppLayout from '../../../components/AppLayout';
import StepForm from '../../../components/StepForm';
import { useAuth } from '../../../contexts/AuthContext';
import { useCatalogCopy } from '../../../hooks/useCatalogCopy';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
import { categoryName } from '../../../lib/categoryName';
import { listProviders, providerArea, providerName, PublicProvider, publicWebUrl } from '../../../lib/providerPublic';
import { supabase } from '../../../lib/supabaseClient';

const SERVICES = [['plumber', 'Plumber', IoWaterOutline], ['electrician', 'Electrician', IoFlashOutline], ['house-cleaning', 'House Cleaning', IoSparklesOutline], ['handyman', 'Handyman', IoHammerOutline], ['hvac', 'HVAC', IoSnowOutline], ['roofing', 'Roofing', IoHomeOutline], ['landscaping', 'Landscaping', IoLeafOutline], ['painting', 'Painting', IoBrushOutline], ['moving', 'Moving', IoBusOutline]] as const;
const TIPS = ['Ask two or three pros for a price.', 'Check the license and insurance.', 'Get the price and dates in writing.', 'Never pay for everything upfront.'];

export default function ProsScreen() {
  const copy = useReleaseCopy(), word = useCatalogCopy(), router = useRouter(), { user } = useAuth(), [pros, setPros] = useState<PublicProvider[]>([]), [more, setMore] = useState(false);
  useEffect(() => { let active = true; listProviders(supabase, { kind: 'pros' }).then(result => { if (active) { setPros(result.providers.slice(0, 4)); setMore(result.providers.length > 4); } }).catch(() => {}); return () => { active = false; }; }, []);
  return <AppLayout><Head><title>Tavvy Pros</title><meta name="description" content="Find a local pro. Say what you need, or contact a pro directly." /></Head>
    <StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section style={{ paddingBottom: 90, paddingTop: 12 }}>
      <p className="kicker">Tavvy Pros</p><h1>{copy('What do you need help with?')}</h1>
      <div className="services">{SERVICES.map(([slug, name, Icon]) => <Link key={slug} href={`/app/pros/new-project?service=${slug}`} className="service"><Icon size={26} aria-hidden /><span>{word(name)}</span></Link>)}</div>
      <button type="button" className="main" style={{ marginTop: 14 }} onClick={() => void router.push('/app/pros/new-project')}>{copy('See all services')}</button>
      {!!pros.length && <><h2>{copy('Contact a pro directly')}</h2><div className="stack">{pros.map(pro => { const photo = publicWebUrl(pro.profile_photo_url || pro.logo_url); return <Link key={pro.id} href={`/app/pros/provider/${pro.id}`} className="kind"><span className="sq">{photo ? <img src={photo} alt="" /> : <b>{providerName(pro).charAt(0)}</b>}</span><span className="tx"><b>{providerName(pro)}</b><small>{[pro.trade_category && word(categoryName(pro.trade_category.replace(/-/g, ' '))), providerArea(pro)].filter(Boolean).join(' · ')}</small></span><IoChevronForward size={18} aria-hidden /></Link>; })}</div>{more && <Link href="/app/pros/browse" className="all">{copy('See all pros')}</Link>}</>}
      <h2>{copy('Before you hire')}</h2><ul className="tips">{TIPS.map(tip => <li key={tip}>{copy(tip)}</li>)}</ul>
      <div className="stack" style={{ marginTop: 24 }}><Link href={user ? '/app/pros/dashboard' : '/app/pros/register'} className="kind"><span className="sq"><IoPersonOutline size={22} aria-hidden /></span><span className="tx"><b>{copy('I am a pro')}</b><small>{copy('Show your business to people near you.')}</small></span><IoChevronForward size={18} aria-hidden /></Link></div>
    </section><style jsx global>{`.ask .services{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.ask .service{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;min-height:104px;padding:12px 6px;border-radius:22px;background:var(--panel);color:var(--link);text-decoration:none;text-align:center}.ask .service span{color:var(--text);font-size:15px;line-height:1.25;overflow-wrap:anywhere}.ask .stack{display:grid;gap:10px}.ask a.kind{text-decoration:none;box-sizing:border-box}.ask .sq b{font-size:20px}.ask .all{display:flex;align-items:center;justify-content:center;min-height:48px;color:var(--link);font-weight:700;text-decoration:none}.ask .tips{margin:0;padding:16px 18px 16px 36px;border-radius:22px;background:var(--panel);font-size:16px;line-height:1.4;display:grid;gap:9px}.ask a:focus-visible{outline:3px solid var(--link);outline-offset:2px}`}</style></StepForm></AppLayout>;
}
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
