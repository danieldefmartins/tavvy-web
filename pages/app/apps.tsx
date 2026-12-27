/** Everything Tavvy can do, in one place. */
import React, { useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { FiSearch, FiX } from 'react-icons/fi';
import { IoBoat, IoBook, IoBusiness, IoCalendar, IoCar, IoCard, IoChatbubble, IoConstruct, IoBookmark, IoBonfire, IoMap, IoPerson, IoPlanet, IoRestaurant, IoRocket, IoSettings, IoWallet } from 'react-icons/io5';
import AppLayout from '../../components/AppLayout';
import ReviewWishlistCard from '../../components/ReviewWishlistCard';
import StepForm from '../../components/StepForm';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { TOOL_DETAILS, TOOL_GROUPS, toolMatches } from '../../lib/toolDirectory';

const TOOLS: Record<string, [typeof IoBoat, string]> = {
  'food-menu': [IoRestaurant, '/app/food-menu'], universes: [IoPlanet, '/app/universes'], rides: [IoRocket, '/app/rides'], cities: [IoBusiness, '/app/cities'], cruises: [IoBoat, '/app/cruises'], 'rv-camping': [IoBonfire, '/app/rv-camping'], atlas: [IoBook, '/app/atlas'],
  onthego: [IoCar, '/app/onthego'], happening: [IoCalendar, '/app/happening-now'], experiences: [IoMap, '/app/experiences'], pros: [IoConstruct, '/app/pros'], messages: [IoChatbubble, '/app/messages'],
  ecard: [IoCard, '/app/ecard'], wallet: [IoWallet, '/app/wallet'], saved: [IoBookmark, '/app/saved'], account: [IoPerson, '/app/profile'], settings: [IoSettings, '/app/settings'],
};
export default function AppsScreen() {
  const copy = useReleaseCopy(), { locale } = useRouter();
  const [query, setQuery] = useState('');
  const found = Object.keys(TOOLS).filter(id => toolMatches(id, query, copy(TOOL_DETAILS[id].name), copy(TOOL_DETAILS[id].description)));
  return <AppLayout>
    <Head><title>{`${copy('Everything in Tavvy')} | Tavvy`}</title><meta name="description" content="Everything you can do with Tavvy: find places, food menus, rides, cities and local pros, and make your own eCard." /></Head>
    <StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><div className="tools">
      <h1>{copy('Everything in Tavvy')}</h1>
      <div className="search"><FiSearch size={20} aria-hidden="true" /><input type="search" aria-label={copy('Search the tools')} placeholder={copy('Food, places, people and more')} value={query} onChange={event => setQuery(event.target.value)} />{query && <button type="button" aria-label={copy('Clear')} onClick={() => setQuery('')}><FiX size={20} /></button>}</div>
      {TOOL_GROUPS.map(group => { const items = found.filter(id => TOOL_DETAILS[id].group === group.id); return items.length > 0 && <section key={group.id}><h2>{copy(group.title)}</h2><div className="tiles">{items.map(id => { const [Icon, href] = TOOLS[id]; return <Link key={id} href={href} locale={locale}><Icon size={25} aria-hidden="true" /><b>{copy(TOOL_DETAILS[id].name)}</b><small>{copy(TOOL_DETAILS[id].description)}</small></Link>; })}</div></section>; })}
      {!found.length && <p className="lead" role="status">{copy('Nothing matches that. Try another word.')}</p>}
      {!query.trim() && <ReviewWishlistCard />}
    </div></StepForm>
    <style jsx global>{`
.ask .tools{max-width:1000px;margin:0 auto;padding-top:16px}.ask .tools section{max-width:none}.ask .tools h1{margin:0 0 20px}.ask .tools section{margin-top:32px}.ask .tools h2{font-size:21px;margin:0 0 13px}
.ask .tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:11px}.ask .tiles a{display:block;min-height:128px;box-sizing:border-box;padding:18px 16px 16px;border-radius:20px;background:var(--panel);color:inherit;text-decoration:none}.ask .tiles a:focus-visible{outline:3px solid var(--link);outline-offset:3px}.ask .tiles svg{display:block;color:var(--link);margin-bottom:15px}.ask .tools b{display:block;font-size:17px;line-height:1.25;font-weight:600}.ask .tools small{display:block;font-size:15px;line-height:1.35;color:var(--muted);margin-top:3px}
.ask .tools .row.plain{display:flex;align-items:center;gap:15px;width:100%;box-sizing:border-box;margin:0 0 9px;text-align:start;text-decoration:none;color:inherit}.ask .tools .row.plain span{display:block;flex:1;min-width:0}.ask .tools .row.plain svg{flex:none;color:var(--link)}.ask .wish{max-width:620px;margin-top:22px}
@media(min-width:760px){.ask .tiles{grid-template-columns:repeat(4,minmax(0,1fr))}.ask .tools .list{display:grid;grid-template-columns:1fr 1fr;gap:11px}}
    `}</style>
  </AppLayout>;
}
export async function getStaticProps({ locale }: { locale: string }) { return { props: { ...(await serverSideTranslations(locale || 'en', ['common'])) } }; }
