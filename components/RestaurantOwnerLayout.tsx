/** The frame around every page a restaurant owner uses: a way back, then the page. Private, so never listed by search engines. */
import React from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { IoChevronBack } from 'react-icons/io5';
import AppLayout from './AppLayout';
import StepForm from './StepForm';
import { useReleaseCopy } from '../hooks/useReleaseCopy';

export default function RestaurantOwnerLayout({ title, children, back = '/app/business', wide = false, hideTabBar = false }: { title: string; children: React.ReactNode; back?: string | null; wide?: boolean; hideTabBar?: boolean }) {
  const copy = useReleaseCopy(), router = useRouter();
  return <AppLayout requiredAccess="public" hideTabBar={hideTabBar}><Head><title>{`${title} · Tavvy`}</title><meta name="robots" content="noindex" /></Head><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}>
    {back !== null && <header className={wide ? 'wide' : undefined}><button type="button" className="round" aria-label={copy('Back')} onClick={() => void router.push(back)}><IoChevronBack size={22} aria-hidden /></button></header>}
    <section className={wide ? 'own wide' : 'own'}>{children}</section>
    <style jsx global>{`
.ask header.wide,.ask section.own.wide{max-width:1080px}.ask .own h1{margin-bottom:12px;overflow-wrap:anywhere}.ask .own>.lead,.ask .own .soft-text{color:var(--muted)}
.ask .own a.main{display:flex;align-items:center;justify-content:center}.ask .own a.text{display:inline-flex;align-items:center;gap:6px;font-size:16px;text-decoration:none}.ask .own a.skip{display:flex;justify-content:center;width:max-content;max-width:100%}
.ask .own .box{background:var(--panel);border-radius:20px;padding:18px;margin:0 0 10px}.ask .own .box h2{margin-top:0}.ask .own .box p{font-size:16px;line-height:1.5}.ask .own .box .hint{font-size:15px;margin:0 0 14px}.ask .own .box .field,.ask .own .box .chip:not(.on){background:var(--bg)}
.ask .own details.box{padding:0 16px}.ask .own details.box[open]{padding-bottom:18px}.ask .own details.box>summary{min-height:72px;margin:0;gap:14px;color:var(--text);font-size:17px}.ask .own summary b{flex:1;font-weight:600}.ask .own summary .turn{flex:none;transition:transform .18s}.ask .own details[open]>summary .turn{transform:rotate(90deg)}
.ask .own .box details{margin:0;border-top:1px solid var(--line)}.ask .own .box details summary{color:var(--text);min-height:54px}.ask .own .sq{flex:none;width:46px;height:46px;border-radius:14px;background:var(--tint);color:var(--link);display:grid;place-items:center}.ask .own .ok{flex:none;color:var(--link)}
.ask .own label.tickbox{display:flex;align-items:flex-start;gap:12px;font-size:16px;font-weight:400;line-height:1.45;cursor:pointer}.ask .own label.tickbox input{flex:none;width:22px;height:22px;margin:1px 0 0;accent-color:var(--accent)}.ask .own .main+.main{margin-top:10px}.ask .own .stack{margin:0}.ask .own summary:focus-visible,.ask .own a:focus-visible,.ask .own input[type=checkbox]:focus-visible,.ask .own input[type=radio]:focus-visible{outline:3px solid var(--link);outline-offset:2px}
@media(prefers-reduced-motion:reduce){.ask .own summary .turn{transition:none}}
    `}</style>
  </StepForm></AppLayout>;
}
