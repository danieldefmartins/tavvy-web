/** Cruise ships: search by ship or cruise line, tap a line, or open the filters. */
import React, { useEffect, useRef, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoBoatOutline, IoCloseOutline, IoOptionsOutline, IoSearch } from 'react-icons/io5';
import AppLayout from '../../../components/AppLayout';
import StepForm from '../../../components/StepForm';
import ToolHeader from '../../../components/ToolHeader';
import { SHIP_GUESTS, SHIP_KIND, SHIP_SIZE, SHIP_STATUS, SHIP_YEAR } from '../../../components/cruises/words';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
import { CruiseShipDetail, visibleCruisePhoto } from '../../../lib/cruises/catalog';
import { CruiseDirectoryFilters, EMPTY_CRUISE_FILTERS, readCruiseDirectoryQuery, cruiseDirectoryQuery } from '../../../lib/cruises/directoryState';
import { cruiseLineBrand, cruiseLineInitials, orderedCruiseLines } from '../../../lib/cruises/lineBrands';
import { searchCruiseShips, getCruiseOperators, getFeaturedCruiseShips, CruiseOperator } from '../../../lib/cruises/service';

const entries = <T extends string>(words: Record<T, string>) => Object.entries(words) as [T, string][];
export default function CruiseDirectory() {
  const router = useRouter(), copy = useReleaseCopy();
  const [filters, setFilters] = useState<CruiseDirectoryFilters>(EMPTY_CRUISE_FILTERS), [ready, setReady] = useState(false);
  const [rows, setRows] = useState<CruiseShipDetail[]>([]), [featured, setFeatured] = useState<CruiseShipDetail[]>([]);
  const [loading, setLoading] = useState(true), [error, setError] = useState(false), [more, setMore] = useState(false), [offset, setOffset] = useState(0), [retry, setRetry] = useState(0);
  const [operators, setOperators] = useState<CruiseOperator[]>([]), [operatorError, setOperatorError] = useState(false), [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<CruiseDirectoryFilters>(EMPTY_CRUISE_FILTERS), [failedLogos, setFailedLogos] = useState<Record<string, boolean>>({}), [typed, setTyped] = useState('');
  const filterButton = useRef<HTMLButtonElement>(null), dialog = useRef<HTMLDialogElement>(null), lineStrip = useRef<HTMLDivElement>(null), current = useRef(EMPTY_CRUISE_FILTERS);
  const { query, kind, status, operatorId, length, year, audience } = filters;
  const same = (a: CruiseDirectoryFilters, b: CruiseDirectoryFilters) => JSON.stringify(cruiseDirectoryQuery(a)) === JSON.stringify(cruiseDirectoryQuery(b));
  const apply = (next: CruiseDirectoryFilters) => { current.current = next; setFilters(next); setRows([]); setFeatured([]); setOffset(0); setMore(false); };
  useEffect(() => { const node = dialog.current; if (!node) return; if (open && !node.open) node.showModal(); if (!open && node.open) node.close(); }, [open]);
  useEffect(() => { if (operatorId) Array.from(lineStrip.current?.children || []).find(node => node.getAttribute('data-line-id') === operatorId)?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [operatorId, operators]);
  // The address keeps the filters, so Back and shared links open the same list.
  useEffect(() => {
    if (!router.isReady) return;
    const next = readCruiseDirectoryQuery(router.query); setReady(true);
    if (!same(next, current.current)) { apply(next); setTyped(next.query); }
  }, [router.isReady, router.query.q, router.query.kind, router.query.status, router.query.company, router.query.length, router.query.year, router.query.audience]);
  useEffect(() => { let active = true; setOperatorError(false); getCruiseOperators().then(value => { if (active) setOperators(value); }).catch(() => { if (active) setOperatorError(true); }); return () => { active = false; }; }, [retry]);
  useEffect(() => {
    if (!ready) return; let active = true; setLoading(true); setError(false);
    searchCruiseShips({ query, kind: kind || undefined, status, operatorId, length, year, audience, offset })
      .then(result => { if (active) { setRows(old => offset ? [...old.slice(0, offset), ...result.ships] : result.ships); setMore(result.hasMore); } })
      .catch(() => { if (active) setError(true); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [ready, query, kind, status, operatorId, length, year, audience, offset, retry]);
  // Our own picks are an extra: if they do not load, the full list below still does.
  useEffect(() => { if (!ready) return; let active = true; setFeatured([]); getFeaturedCruiseShips({ query, kind: kind || undefined, status, operatorId, length, year, audience }).then(value => { if (active) setFeatured(value); }).catch(() => {}); return () => { active = false; }; }, [ready, query, kind, status, operatorId, length, year, audience, retry]);
  const change = (next: Partial<CruiseDirectoryFilters>) => { const value = { ...current.current, ...next }; if (same(value, current.current)) return; apply(value); void router.replace({ pathname: router.pathname, query: cruiseDirectoryQuery(value) }, undefined, { shallow: true, scroll: false }); };
  useEffect(() => { if (!ready || typed === current.current.query) return; const timer = setTimeout(() => change({ query: typed }), 300); return () => clearTimeout(timer); }, [typed, ready]);
  const showAll = () => { setTyped(''); change(EMPTY_CRUISE_FILTERS); };
  const closeFilters = () => { setOpen(false); filterButton.current?.focus(); };
  const lineName = operators.find(item => item.id === operatorId)?.name || copy('Cruise line');
  const chips: { key: string; label: string; clear: Partial<CruiseDirectoryFilters> }[] = [
    ...(operatorId ? [{ key: 'line', label: lineName, clear: { operatorId: '' } }] : []),
    ...(kind ? [{ key: 'kind', label: copy(SHIP_KIND[kind]), clear: { kind: '' as const } }] : []),
    ...(status === 'announced' ? [{ key: 'status', label: copy(SHIP_STATUS.announced), clear: { status: 'operating' as const } }] : []),
    ...(length ? [{ key: 'size', label: copy(SHIP_SIZE[length]), clear: { length: '' as const } }] : []),
    ...(year ? [{ key: 'year', label: copy(SHIP_YEAR[year]), clear: { year: '' as const } }] : []),
    ...(audience ? [{ key: 'guests', label: copy(SHIP_GUESTS[audience]), clear: { audience: '' as const } }] : []),
  ];
  const logo = (id: string, name: string) => { const brand = failedLogos[id] ? undefined : cruiseLineBrand(id); return <span className="logo" style={brand ? { background: brand.background } : undefined}>{brand ? <img src={`/images/cruise-lines/${brand.file}`} alt="" onError={() => setFailedLogos(old => ({ ...old, [id]: true }))} /> : <span aria-hidden="true">{cruiseLineInitials(name)}</span>}</span>; };
  // A ship without a photo shows the logo of its cruise line.
  const ship = ({ ship }: CruiseShipDetail) => { const image = visibleCruisePhoto(ship); return <Link key={ship.id} className="ship" href={`/app/cruises/${ship.slug}`} locale={router.locale}><span className="pic">{image ? <img src={image.url} alt="" loading="lazy" /> : logo(ship.operator_id, ship.operator_name)}</span><span className="tx"><b>{ship.name}</b><small>{ship.operator_name} · {copy(SHIP_KIND[ship.kind])}</small>{ship.operating_status === 'announced' && <em>{copy(SHIP_STATUS.announced)}</em>}</span></Link>; };
  const picks = query.trim() ? [] : featured, picked = new Set(picks.map(item => item.ship.id)), others = rows.filter(item => !picked.has(item.ship.id));
  const choice = <K extends 'kind' | 'status' | 'length' | 'year' | 'audience'>(key: K, title: string, options: [CruiseDirectoryFilters[K], string][], hint?: string) => <fieldset><legend>{title}</legend><div className="chips">{options.map(([id, label]) => <button type="button" key={id} className={`chip ${draft[key] === id ? 'on' : ''}`} aria-pressed={draft[key] === id} onClick={() => setDraft(old => ({ ...old, [key]: id }))}>{copy(label)}</button>)}</div>{hint && <p className="hint">{hint}</p>}</fieldset>;
  return <AppLayout><Head><title>{`${copy('Cruise ships')} | Tavvy`}</title></Head><ToolHeader title="Cruises" />
    <div className="cruises"><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section>
      <h1>{copy('Find a cruise ship')}</h1>
      <div className="find"><label className="search"><IoSearch size={20} /><input type="search" aria-label={copy('Ship or cruise line')} placeholder={copy('Ship or cruise line')} maxLength={160} value={typed} onChange={event => setTyped(event.target.value)} /></label>
        <button type="button" ref={filterButton} className="open" aria-haspopup="dialog" aria-expanded={open} onClick={() => { setDraft({ ...filters }); setOpen(true); }}><IoOptionsOutline size={20} aria-hidden="true" />{copy('Filters')}</button></div>
      {operators.length > 0 && <div className="lines" ref={lineStrip} role="group" aria-label={copy('Cruise line')}>
        <button type="button" aria-pressed={!operatorId} onClick={() => change({ operatorId: '' })}><span className="logo"><IoBoatOutline size={28} aria-hidden="true" /></span>{copy('All cruise lines')}</button>
        {orderedCruiseLines(operators).map(item => <button type="button" key={item.id} data-line-id={item.id} aria-pressed={operatorId === item.id} onClick={() => change({ operatorId: item.id })}>{logo(item.id, item.name)}{item.name}</button>)}</div>}
      {operatorError && <p className="note" role="alert">{copy('The cruise lines did not load. You can still search for a ship.')} <button type="button" className="text" onClick={() => setRetry(retry + 1)}>{copy('Try again')}</button></p>}
      {chips.length > 0 && <div className="chips chosen" role="group" aria-label={copy('Chosen filters')}>{chips.map(chip => <button type="button" className="chip" key={chip.key} aria-label={copy('Take away {{name}}').replace('{{name}}', () => chip.label)} onClick={() => change(chip.clear)}>{chip.label}<IoCloseOutline size={19} aria-hidden="true" /></button>)}<button type="button" className="text" onClick={showAll}>{copy('Clear all')}</button></div>}
      {picks.length > 0 && <><h2>{copy('Picked by Tavvy')}</h2><div className="events">{picks.map(ship)}</div></>}
      {error ? <><p className="note" role="alert">{copy('We could not load this. Check your internet and try again.')}</p><button type="button" className="text" onClick={() => setRetry(retry + 1)}>{copy('Try again')}</button></>
        : <>{others.length > 0 && <><h2>{copy(picks.length ? 'More ships' : 'Ships')}</h2><div className="events">{others.map(ship)}</div></>}
          {loading ? <p className="hint" role="status">{copy('Loading…')}</p> : !rows.length ? <><p className="note">{copy('No ship matches that. Take away a filter or try another name.')}</p><button type="button" className="main" onClick={showAll}>{copy('Show all ships')}</button></>
            : more && <button type="button" className="main soft" onClick={() => setOffset(rows.length)}>{copy('Show more')}</button>}</>}
      <dialog ref={dialog} aria-labelledby="cruise-filters" onCancel={closeFilters} onClose={closeFilters} onClick={event => { if (event.target === event.currentTarget) closeFilters(); }}><div className="window">
        <div className="top"><h2 id="cruise-filters">{copy('Filters')}</h2><button type="button" className="round" aria-label={copy('Close')} onClick={closeFilters}><IoCloseOutline size={24} /></button></div>
        <div className="body">
          {choice('kind', copy('Kind of cruise'), [['', 'All'], ...entries(SHIP_KIND)])}
          <label>{copy('Cruise line')}<select className="field" value={draft.operatorId} onChange={event => setDraft(old => ({ ...old, operatorId: event.target.value }))}><option value="">{copy('All cruise lines')}</option>{[...operators].sort((a, b) => a.name.localeCompare(b.name)).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          {choice('audience', copy('Good for'), [['', 'Everyone'], ...entries(SHIP_GUESTS)], copy('Families: the cruise line has a program for kids. Adults only: age 18 and up.'))}
          {choice('length', copy('Ship size'), [['', 'Any size'], ...entries(SHIP_SIZE)], copy('Small ships are under 150 meters long. Large ships are over 250 meters.'))}
          {choice('year', copy('Year built'), [['', 'Any year'], ...entries(SHIP_YEAR)])}
          {choice('status', copy('Is it sailing?'), entries(SHIP_STATUS))}
        </div>
        <div className="end"><button type="button" className="text" onClick={() => setDraft({ ...EMPTY_CRUISE_FILTERS, query })}>{copy('Clear all')}</button><button type="button" className="main" onClick={() => { change({ kind: draft.kind, status: draft.status, operatorId: draft.operatorId, length: draft.length, year: draft.year, audience: draft.audience }); closeFilters(); }}>{copy('Show ships')}</button></div>
      </div></dialog>
    </section></StepForm></div>
    <style jsx global>{`
.cruises .ask section{max-width:1080px}.cruises .note,.cruises .main{max-width:600px;box-sizing:border-box}.cruises .main{display:block;margin-inline:auto}.cruises .note .text{padding:0}
.cruises .find{display:flex;gap:10px;max-width:640px}.cruises .search{flex:1;min-width:0;margin:0}.cruises .open{flex:none;display:flex;align-items:center;gap:8px;border:0;border-radius:18px;padding:0 16px;min-height:52px;background:var(--panel);color:var(--text);font:inherit;font-size:16px;cursor:pointer}
.cruises .logo{display:grid;place-items:center;background:var(--panel);color:var(--link);font-size:22px;font-weight:600;overflow:hidden}.cruises .logo img{width:100%;height:100%;box-sizing:border-box;object-fit:contain;padding:12px}
.cruises .lines{display:flex;gap:6px;overflow-x:auto;margin:18px -20px 0;padding:4px 16px 6px;scrollbar-width:none}.cruises .lines::-webkit-scrollbar{display:none}
.cruises .lines button{flex:0 0 104px;display:flex;flex-direction:column;align-items:center;gap:9px;border:0;padding:4px 3px;border-radius:18px;background:none;color:var(--text);font:inherit;font-size:15px;line-height:1.25;cursor:pointer;overflow-wrap:break-word}.cruises .lines .logo{width:78px;height:66px;border-radius:18px}
.cruises .lines [aria-pressed=true]{color:var(--link);font-weight:700}.cruises .lines [aria-pressed=true] .logo{box-shadow:0 0 0 2px var(--bg),0 0 0 4px var(--link)}
.cruises .chosen{margin-top:14px;align-items:center}
.cruises .events{margin-top:0}.cruises .events small{display:block;line-height:1.4}.cruises .events .pic{width:104px}.cruises .events .logo{width:100%;height:100%}.cruises .events .logo img{object-fit:contain;padding:14px}.cruises .events + .hint{margin-top:16px}
.cruises a:focus-visible,.cruises select:focus-visible{outline:3px solid var(--link);outline-offset:2px}
.cruises dialog{width:min(560px,100%);max-width:none;max-height:88dvh;margin:auto auto 0;padding:0;border:0;border-radius:26px 26px 0 0;background:var(--bg);color:var(--text);overflow:hidden}.cruises dialog::backdrop{background:#0008}
.cruises .window{display:flex;flex-direction:column;max-height:88dvh}.cruises .top,.cruises .end{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:14px 20px}.cruises .top h2{margin:0;font-size:22px}.cruises .end{padding-bottom:max(16px,env(safe-area-inset-bottom))}.cruises .end .main{flex:1;margin:0}
.cruises .body{padding:4px 20px 12px;overflow-y:auto;overscroll-behavior:contain}.cruises fieldset{border:0;margin:0 0 24px;padding:0;min-width:0}.cruises legend{padding:0;margin-bottom:10px;font-size:17px;font-weight:700}.cruises .body label{font-size:17px;font-weight:700;margin-bottom:24px}.cruises .body .field{border-color:transparent;margin-top:10px}
@media(min-width:760px){.cruises .events{grid-template-columns:repeat(auto-fill,minmax(310px,1fr))}.cruises .lines{margin-inline:-4px;padding-inline:4px}.cruises dialog{margin:auto;border-radius:26px}}
    `}</style></AppLayout>;
}
export const getServerSideProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale || 'en', ['common'])) } });
