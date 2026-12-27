/** The list of pros (or Realtors): one search box, one row per business. */
import React, { useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { IoChevronForward, IoSearch } from 'react-icons/io5';
import AppLayout from '../AppLayout';
import StepForm from '../StepForm';
import ToolHeader from '../ToolHeader';
import { useCatalogCopy } from '../../hooks/useCatalogCopy';
import { useProviderRead } from '../../hooks/useProviderRead';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { listProviders, providerArea, ProviderKind, providerName, publicWebUrl } from '../../lib/providerPublic';
import { supabase } from '../../lib/supabaseClient';

export const tradeName = (slug?: string | null) => { const text = (slug || '').replace(/[_-]+/g, ' ').trim(); return text.replace(/\b\p{L}/gu, letter => letter.toUpperCase()); };
export default function ProviderDirectory({ kind, category }: { kind: ProviderKind; category?: string }) {
  const copy = useReleaseCopy(), word = useCatalogCopy(), { locale } = useRouter(), realtor = kind === 'realtor';
  const [query, setQuery] = useState(''), [submitted, setSubmitted] = useState(''), [offset, setOffset] = useState(0);
  const params = { kind, category, query: submitted, offset }, state = useProviderRead(JSON.stringify(params), () => listProviders(supabase, params));
  const title = realtor ? copy('Realtors') : category ? word(tradeName(category)) : copy('Browse pros'), providers = state.value?.providers || [];
  return <AppLayout><Head><title>{`${title} | Tavvy`}</title></Head><ToolHeader title={title} /><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section>
    {(!realtor || !!submitted || !!providers.length) && <form role="search" onSubmit={event => { event.preventDefault(); setOffset(0); setSubmitted(query.trim()); }}><label className="search"><IoSearch size={20} aria-hidden /><input type="search" enterKeyHint="search" maxLength={120} value={query} aria-label={copy('Name, business or city')} placeholder={copy('Name, business or city')} onChange={event => { setQuery(event.target.value); if (!event.target.value) { setOffset(0); setSubmitted(''); } }} /></label></form>}
    {state.loading ? <p role="status" className="hint">{copy('Loading…')}</p>
      : state.error ? <div role="alert" className="note">{copy('This list did not load.')}<br /><button type="button" className="text" onClick={state.retry}>{copy('Try again')}</button></div>
      : !providers.length ? <><p className="hint">{copy(submitted ? 'No match. Try another name or city.' : realtor ? 'No Realtors are on Tavvy yet.' : 'No pros here yet.')}</p>{!submitted && (realtor || category) && <Link href="/app/pros/browse" locale={locale} className="main go-link">{copy('Browse pros')}</Link>}</>
      : <div className="list people">{providers.map(p => { const photo = publicWebUrl(p.profile_photo_url || p.logo_url), detail = [p.trade_category ? word(tradeName(p.trade_category)) : p.brokerage_name, providerArea(p)].filter(Boolean).join(' · '); return <Link key={p.id} href={`/app/${realtor ? 'realtor' : 'pros/provider'}/${p.id}`} locale={locale} className="person">{photo ? <img src={photo} alt="" /> : <span className="initial" aria-hidden>{providerName(p).charAt(0)}</span>}<span className="who"><b>{providerName(p)}</b>{detail && <small>{detail}</small>}</span><IoChevronForward size={18} aria-hidden /></Link>; })}</div>}
    <div className="pager">{offset > 0 && <button type="button" className="text" onClick={() => setOffset(value => Math.max(0, value - 24))}>{copy('Previous')}</button>}{state.value?.hasMore && <button type="button" className="text" onClick={() => setOffset(value => value + 24)}>{copy('Show more')}</button>}</div>
    {!realtor && <Link href="/app/pros/new-project" locale={locale} className="row plain">{copy('Not sure who to call? Save a short request')}<IoChevronForward size={18} aria-hidden /></Link>}
  </section></StepForm><style jsx global>{`
.ask .people{margin-top:14px}
.ask .person{display:flex;align-items:center;gap:14px;min-height:80px;padding:12px 16px;border-radius:18px;background:var(--panel);color:var(--text);text-decoration:none}
.ask .person img,.ask .person .initial{width:56px;height:56px;flex:none;border-radius:16px;object-fit:cover}
.ask .person .initial{display:grid;place-items:center;font-size:22px;font-weight:700;background:var(--tint);color:var(--link)}
.ask .person .who{flex:1;min-width:0}.ask .person b{display:block;font-size:17px;font-weight:600;overflow-wrap:anywhere}.ask .person small{display:block;font-size:15px;line-height:1.35;color:var(--muted);margin-top:2px}
.ask .person svg{flex:none;color:var(--muted)}
.ask .row.plain{box-sizing:border-box;text-decoration:none;margin-top:14px}.ask .go-link{display:grid;place-items:center;text-decoration:none}
.ask .pager{display:flex;gap:18px;justify-content:center}
@media(min-width:900px){.ask .people{grid-template-columns:1fr 1fr}}
`}</style></AppLayout>;
}
