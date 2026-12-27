/** A page that is only for reading: privacy, terms, our story. It is sent complete as HTML and works without the app around it. */
import React, { useEffect } from 'react';
import Link from 'next/link';
import { useReleaseCopy } from '../hooks/useReleaseCopy';

export default function PlainPage({ title, under, english, children }: { title: string; under?: string; english?: boolean; children: React.ReactNode }) {
  const copy = useReleaseCopy();
  // These pages are outside ThemeProvider, so they read the same saved choice themselves, before _app shows the page.
  useEffect(() => {
    const root = document.documentElement, night = window.matchMedia('(prefers-color-scheme: dark)');
    const paint = () => { let mode: string | null = null; try { mode = localStorage.getItem('@tavvy_theme_mode'); } catch { /* private window */ } root.toggleAttribute('data-plain-dark', mode === 'dark' || (mode !== 'light' && night.matches)); };
    paint(); night.addEventListener('change', paint);
    return () => { night.removeEventListener('change', paint); root.removeAttribute('data-plain-dark'); };
  }, []);
  return <div className="plain">
    <header><Link href="/" aria-label="Tavvy"><img className="day" src="/tavvy-logo-dark.png" alt="" width={123} height={36} /><img className="night" src="/tavvy-logo-white.png" alt="" width={123} height={36} /></Link></header>
    <main lang={english ? 'en' : undefined} dir={english ? 'ltr' : undefined}><h1>{title}</h1>{under && <p className="under">{under}</p>}{children}</main>
    <footer><Link href="/">{copy('Home')}</Link><Link href="/about-us">{copy('Our story')}</Link><Link href="/privacy">{copy('Privacy Policy')}</Link><Link href="/terms">{copy('Terms of Service')}</Link></footer>
    <style jsx global>{`
.plain{--bg:#f7f7fa;--ink:#202124;--soft:#596170;--link:#6c2496;--accent:#6c2496;--line:#e3dfe9;--panel:#fff;min-height:100vh;background:var(--bg);color:var(--ink);padding:calc(14px + env(safe-area-inset-top)) 20px calc(36px + env(safe-area-inset-bottom));font-size:17px;line-height:1.6}
[data-plain-dark] .plain{--bg:#111018;--ink:#f8fafc;--soft:#bcc5d3;--link:#d9a8f5;--accent:#8a3bb8;--line:#383344;--panel:#1d1a26}[data-plain-dark] body{background:#111018}
.plain>header,.plain>main,.plain>footer{max-width:680px;margin:0 auto}.plain>header a{display:inline-flex;align-items:center;min-height:44px}.plain .night,[data-plain-dark] .plain .day{display:none}[data-plain-dark] .plain .night{display:block}
.plain main{padding:28px 0 40px;overflow-wrap:break-word}.plain h1{margin:0 0 20px;font-size:32px;line-height:1.14;letter-spacing:-.03em;font-weight:700;color:var(--ink);text-wrap:balance}.plain .under{margin:-12px 0 28px;color:var(--soft);font-size:16px}
.plain h2{margin:38px 0 10px;font-size:22px;line-height:1.3;font-weight:700;color:var(--ink)}.plain h3{margin:26px 0 8px;font-size:18px;line-height:1.35;font-weight:700;color:var(--ink)}
.plain main p,.plain main ul{margin:0 0 16px;color:var(--ink)}.plain main p.under{color:var(--soft)}.plain main ul{padding-inline-start:22px;list-style:disc}.plain main li{margin-bottom:10px}
.plain main a:not(.go){color:var(--link);text-decoration:underline;text-underline-offset:3px}.plain a:focus-visible{outline:3px solid var(--link);outline-offset:3px;border-radius:6px}.plain [id]{scroll-margin-top:20px}
.plain footer{display:flex;flex-wrap:wrap;gap:0 24px;padding-top:14px;border-top:1px solid var(--line)}.plain footer a{display:inline-flex;align-items:center;min-height:44px;color:var(--soft);font-size:16px;text-decoration:none}
    `}</style>
  </div>;
}
