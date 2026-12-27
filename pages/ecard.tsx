/** What a Tavvy eCard is, and the shortest way to make one: tavvy.com/ecard */
import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoCalendarOutline, IoChatbubbleOutline, IoHeartOutline, IoPersonAddOutline } from 'react-icons/io5';
import { TEMPLATES } from '../config/eCardTemplates';
import { useAuth } from '../contexts/AuthContext';
import { useReleaseCopy } from '../hooks/useReleaseCopy';
import { supabase } from '../lib/supabaseClient';
import { templateSelectionPath } from '../lib/ecard/templateSelection';
import DesignPicture from '../components/ecard/shared/DesignPicture';

const HERO: [string, string][] = [['pro-realtor', 'burgundy'], ['full-width', 'dark'], ['biz-modern', 'deep-blue']];
/** Falls back to the design's first colour, so a renamed colour can never leave a blank phone. */
const colour = (id: string, wanted?: string) => { const list = TEMPLATES.find(item => item.id === id)?.colorSchemes || []; return (list.find(item => item.id === wanted) || list[0])?.id || ''; };
const SHOWN = TEMPLATES.filter(item => !item.layout.startsWith('civic-') || item.id === 'civic-card-bold');
const STEPS = [['Pick a look', 'See every design with your own name and photo on it.'], ['Add the basics', 'Name, photo and how to reach you. Add the rest whenever you like.'], ['Share it', 'Send your link, show your QR code or save it to an NFC tag.']];
const DOES: [typeof IoHeartOutline, string, string][] = [[IoPersonAddOutline, 'Save you', 'One tap puts you in their contacts.'], [IoChatbubbleOutline, 'Message you', 'Messages from your card reach your Tavvy inbox.'], [IoCalendarOutline, 'Book, buy or follow', 'Add any link: calendar, shop, menu, video or social.'], [IoHeartOutline, 'Endorse you', 'Real people can say what you are great at.']];

export default function ECardLanding() {
  const copy = useReleaseCopy(), router = useRouter(), { user } = useAuth();
  const [mine, setMine] = useState(0);
  useEffect(() => {
    let current = true; setMine(0);
    if (user) void supabase.from('digital_cards').select('id', { count: 'exact', head: true }).eq('user_id', user.id).then(({ count }) => { if (current) setMine(count || 0); });
    return () => { current = false; };
  }, [user?.id]);
  const place = typeof router.query.for === 'string' ? router.query.for.slice(0, 80) : '';
  const href = mine ? '/app/ecard' : '/app/ecard/new', action = copy(mine ? 'My eCards' : 'Create my card');
  const title = `${copy('Free digital business card')} | Tavvy eCard`, about = copy('Your contact, links and photos on one page. Share it with a tap or a QR code.');
  return <><Head><title>{title}</title><meta name="description" content={about}/><meta property="og:title" content={title}/><meta property="og:description" content={about}/><meta property="og:type" content="website"/><meta property="og:url" content="https://tavvy.com/ecard"/><meta property="og:image" content="https://tavvy.com/api/og/david-kim"/><meta name="twitter:card" content="summary_large_image"/></Head>
    <main className="land">
      <header><Link href="/" aria-label="Tavvy"><img src="/tavvy-logo-dark.png" alt="Tavvy" height={30}/></Link><Link href={href} className="small">{action}</Link></header>
      {place && !mine && <p className="place"><strong>{copy('Is {{name}} yours?').replace('{{name}}', place)}</strong> {copy('Give it a free card people can save and share.')}</p>}
      <section className="hero"><div><h1>{copy('One card.')} <span>{copy('Everything about you.')}</span></h1><p>{about}</p><Link href={href} className="main">{action}</Link><small>{copy('Free to make and share. No credit card.')}</small></div>
        <div className="fan" aria-hidden="true">{HERO.map(([id, scheme], index) => <div key={id} className={`fan-${index}`}><DesignPicture templateId={id} schemeId={colour(id, scheme)} alt="" eager/></div>)}</div></section>
      <section className="looks"><div className="top"><h2>{copy('{{count}} designs, each one a real card').replace('{{count}}', String(TEMPLATES.length))}</h2><Link href="/ecard/templates">{copy('See every design and color')}</Link></div>
        <div className="row" tabIndex={0} aria-label={copy('eCard designs')}>{SHOWN.map(item => <Link key={item.id} href={templateSelectionPath(item.id, colour(item.id))}><DesignPicture templateId={item.id} schemeId={colour(item.id)} alt=""/><strong>{item.name}</strong><span>{item.isPremium ? 'Pro' : copy('Free')}</span></Link>)}</div></section>
      <section className="steps"><h2>{copy('Ready in a few minutes')}</h2><ol>{STEPS.map(([name, text]) => <li key={name}><h3>{copy(name)}</h3><p>{copy(text)}</p></li>)}</ol></section>
      <section className="does"><h2>{copy('What people can do on your card')}</h2><ul>{DOES.map(([Icon, name, text]) => <li key={name}><Icon size={26} aria-hidden="true"/><div><h3>{copy(name)}</h3><p>{copy(text)}</p></div></li>)}</ul></section>
      <section className="price"><h2>{copy('Free is enough to start')}</h2><p>{copy('Free includes a design in every category and no plan-based link limit. Pro adds premium designs, galleries, embedded videos, contact forms and professional credentials.')}</p><p className="cost">Pro <strong>$4.99</strong> {copy('a month')} <span>{copy('or')}</span> <strong>$39.99</strong> {copy('a year')}</p><Link href={href} className="main">{action}</Link></section>
      <footer><Link href="/privacy">{copy('Privacy')}</Link><Link href="/terms">{copy('Terms')}</Link></footer>
    </main>
    <style jsx>{`
      .land{--ink:#1f1a26;--soft:#625a6b;--go:#6c2496;min-height:100vh;overflow:hidden;background:#f6f4f8;color:var(--ink)}.land :global(a){color:inherit;text-decoration:none}
      header{display:flex;align-items:center;justify-content:space-between;max-width:1160px;margin:auto;padding:18px 22px}header img{display:block;height:30px;width:auto}.land :global(.small){display:flex;align-items:center;min-height:44px;padding:0 18px;border-radius:22px;background:#fff;font-size:16px;font-weight:650}
      .place{box-sizing:border-box;max-width:1116px;margin:6px auto 0;padding:16px 20px;border-radius:20px;background:#efe5f5;font-size:17px;line-height:1.45}.place :global(strong){font-weight:700}
      section{max-width:1160px;margin:auto;padding:56px 22px}h1,h2,h3,p{margin:0}h1{font-size:clamp(50px,13vw,92px);line-height:.98;letter-spacing:-.055em;text-wrap:balance}h1 span{color:#8c8396}h2{font-size:clamp(30px,6vw,46px);line-height:1.08;letter-spacing:-.04em;text-wrap:balance}h3{font-size:20px;letter-spacing:-.015em}section p{font-size:18px;line-height:1.5;color:var(--soft)}
      .hero{padding-top:44px;padding-bottom:20px}.hero p{max-width:440px;margin:22px 0 26px;font-size:20px}.land :global(.main){display:flex;align-items:center;justify-content:center;box-sizing:border-box;width:100%;max-width:340px;min-height:58px;padding:0 28px;border-radius:19px;background:var(--go);color:#fff;font-size:19px;font-weight:650}.land :global(.main:hover){background:#7d2dab}small{display:block;margin-top:14px;font-size:15px;color:var(--soft)}
      .fan{position:relative;height:420px;margin-top:54px}.fan>div{position:absolute;left:50%;top:0;width:212px;margin-left:-106px}.fan .fan-0{transform:translateX(-56%) rotate(-8deg) scale(.9);transform-origin:50% 100%}.fan .fan-1{transform:translateX(56%) rotate(8deg) scale(.9);transform-origin:50% 100%}.fan .fan-2{top:-6px}
      .top{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:12px 24px}.top h2{max-width:680px}.top :global(a){display:inline-flex;align-items:center;min-height:44px;color:var(--go);font-size:17px;font-weight:650}
      .row{display:flex;gap:20px;margin:26px -22px 0;padding:4px 22px 40px;overflow-x:auto;scroll-snap-type:x proximity;scroll-padding:22px;scrollbar-width:none}.row :global(a){display:grid;grid-template-columns:1fr auto;flex:0 0 190px;gap:4px 10px;scroll-snap-align:start}.row :global(.design-picture){grid-column:1/-1;margin-bottom:14px}.row strong{font-size:16px}.row span{font-size:15px;color:var(--soft)}
      .steps{padding-top:20px}.steps ol,.does ul{display:grid;gap:14px;margin:28px 0 0;padding:0;list-style:none}.steps li,.does li{padding:26px 24px;border-radius:28px;background:#fff}.steps li p,.does li p{margin-top:7px;font-size:17px}.does li{display:flex;gap:18px}.does :global(svg){flex:none;margin-top:1px;color:var(--go)}
      .price{text-align:center}.price>p{max-width:620px;margin:18px auto 0}.price .cost{color:var(--ink)}.cost strong{font-size:30px;font-weight:600;letter-spacing:-.03em}.cost span{padding:0 6px;color:var(--soft)}.price :global(.main){margin:28px auto 0}footer{display:flex;justify-content:center;gap:28px;padding:10px 22px 44px;color:var(--soft);font-size:16px}
      @media(min-width:820px){section{padding-top:84px;padding-bottom:64px}.hero{display:grid;grid-template-columns:1.05fr .95fr;align-items:center;gap:40px;padding-top:40px}.fan{height:560px;margin:0}.fan>div{width:272px;margin-left:-136px}.row :global(a){flex-basis:226px}.steps ol{grid-template-columns:repeat(3,1fr)}.does ul{grid-template-columns:repeat(2,1fr)}}
    `}</style></>;
}
export const getStaticProps = async ({ locale }: { locale?: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
