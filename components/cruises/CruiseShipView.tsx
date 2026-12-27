/** One ship: what it is like, what is on board, its cabins and its facts. Only what we really know is shown. */
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { IoBoatOutline, IoChevronForward } from 'react-icons/io5';
import AppLayout from '../AppLayout';
import PlaceShareHead from '../PlaceShareHead';
import StepForm from '../StepForm';
import StoriesRow from '../StoriesRow';
import ToolHeader from '../ToolHeader';
import { useThemeContext } from '../../contexts/ThemeContext';
import { canGoBackInApp } from '../../hooks/useAppNavigationHistory';
import { useReviewWord } from '../../hooks/useCatalogCopy';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { CRUISE_FACT_DEFINITIONS, CruiseFact, CruiseShipDetail, displayCruiseFacts, formatCruiseFact, safeCruiseUrl, visibleCruisePhoto, visibleCruisePrograms, visibleCruiseVenues } from '../../lib/cruises/catalog';
import { cruiseLineBrand } from '../../lib/cruises/lineBrands';
import { getCruiseDescription } from '../../lib/cruises/service';
import { cruiseShareMetadata } from '../../lib/cruises/share';
import CruisePhotoGallery from './CruisePhotoGallery';
import { cruiseDay, MAIN_FACTS, metersAndFeet, PROGRAM_KIND, SHIP_FACTS, SHIP_KIND, SHIP_STATUS, shortUrl, sourcesOf, VENUE_KIND } from './words';

const TABS = [['overview', 'Overview'], ['onboard', 'On board'], ['cabins', 'Cabins'], ['info', 'Ship facts']] as const;
/** Ship-level reviews stay on Overview; reviews of a restaurant or shop stay with that place. */
export default function CruiseShipView({ detail, reviews }: { detail: CruiseShipDetail; reviews: React.ReactNode }) {
  const router = useRouter(), locale = router.locale, { isDark } = useThemeContext(), copy = useReleaseCopy(), named = useReviewWord();
  const [tab, setTab] = useState('overview'), [query, setQuery] = useState(''), [kind, setKind] = useState('all'), [shared, setShared] = useState(''), [logoFailed, setLogoFailed] = useState(false);
  const [description, setDescription] = useState<{ universeId: string; value: string } | null>(null);
  useEffect(() => { let active = true; setDescription(null); getCruiseDescription(detail.ship.universe_id).then(value => { if (active) setDescription(value ? { universeId: detail.ship.universe_id, value } : null); }).catch(() => { if (active) setDescription(null); }); return () => { active = false; }; }, [detail.ship.universe_id]);
  const { ship, sources } = detail, venues = useMemo(() => visibleCruiseVenues(detail), [detail]), programs = visibleCruisePrograms(detail), facts = displayCruiseFacts(ship, sources), cabins = ship.cabin_categories;
  const kinds = [...new Set(venues.map(venue => venue.kind))];
  const tabs = TABS.filter(([id]) => id === 'onboard' ? venues.length || programs.length : id === 'cabins' ? cabins.length : true);
  // Keep the open tab and the search when someone opens a place on the ship and comes back.
  const [restoredShip, setRestoredShip] = useState<string | null>(null);
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(`cruise-ship-view:v1:${ship.universe_id}`) || 'null');
      setTab(saved && tabs.some(([id]) => id === saved.tab) ? saved.tab : 'overview');
      setKind(saved && venues.some(venue => venue.kind === saved.kind) ? saved.kind : 'all');
      setQuery(typeof saved?.query === 'string' ? saved.query.slice(0, 160) : '');
    } catch { setTab('overview'); setKind('all'); setQuery(''); }
    setShared(''); setLogoFailed(false); setRestoredShip(ship.universe_id);
  }, [ship.universe_id]);
  useEffect(() => { if (restoredShip !== ship.universe_id) return; try { sessionStorage.setItem(`cruise-ship-view:v1:${ship.universe_id}`, JSON.stringify({ tab, kind, query: query.slice(0, 160) })); } catch {} }, [restoredShip, ship.universe_id, tab, kind, query]);
  const share = async () => {
    const url = `https://tavvy.com/app/cruises/${encodeURIComponent(ship.slug)}`; setShared('');
    try { if (navigator.share) await navigator.share({ title: ship.name, url }); else { await navigator.clipboard.writeText(url); setShared('Link copied'); } } catch (error) { if ((error as Error).name !== 'AbortError') setShared('The link could not be shared. Please try again.'); }
  };
  const found = venues.filter(venue => (kind === 'all' || venue.kind === kind) && venue.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const image = visibleCruisePhoto(ship), brand = logoFailed ? undefined : cruiseLineBrand(ship.operator_id), official = safeCruiseUrl(ship.official_url);
  const value = (fact: CruiseFact) => {
    if (CRUISE_FACT_DEFINITIONS[fact.key].type === 'url') return <a href={safeCruiseUrl(fact.value) || undefined} target="_blank" rel="noopener noreferrer">{copy('Open the official page')}</a>;
    const shown = formatCruiseFact(fact, locale);
    if (fact.key !== 'length_m') return shown;
    const size = metersAndFeet(fact, shown, locale); return copy('{{meters}} meters ({{feet}} feet)').replace('{{meters}}', size.meters).replace('{{feet}}', size.feet);
  };
  const factList = (rows: CruiseFact[]) => rows.map(fact => <div key={fact.key}><dt>{copy(SHIP_FACTS[fact.key])}</dt><dd>{value(fact)}</dd></div>);
  /** Where the information on this tab comes from. */
  const credits = (items: { source_ids: string[]; availability_note?: string | null }[]) => { const notes = [...new Set(items.map(item => item.availability_note).filter(Boolean))]; const used = sourcesOf(items, sources).filter(source => safeCruiseUrl(source.url)); return !!used.length && <details><summary>{copy('Where this comes from')}</summary><ul className="credits">{used.map(source => <li key={source.id}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.publisher}</a><small>{shortUrl(source.url)}</small><small>{copy('Checked {{date}}').replace('{{date}}', () => cruiseDay(source.checked_at, locale))}</small></li>)}{notes.map(note => <li key={note}><small>{note}</small></li>)}</ul></details>; };
  const main = facts.filter(fact => MAIN_FACTS.includes(fact.key)).slice(0, 4), noted = facts.filter(fact => fact.note);
  return <><PlaceShareHead metadata={cruiseShareMetadata(detail)} /><AppLayout>
    <ToolHeader title="Cruises" onBack={() => { if (canGoBackInApp()) router.back(); else void router.push('/app/cruises', undefined, { locale }); }} />
    <div className="ship-page"><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section>
      <div className={image ? 'halves' : 'plain'}>
        {image ? <img className="cover" src={image.url} alt={image.alt} /> : <span className="logo" style={brand ? { background: brand.background } : undefined}>{brand ? <img src={`/images/cruise-lines/${brand.file}`} alt="" onError={() => setLogoFailed(true)} /> : <IoBoatOutline size={40} aria-hidden="true" />}</span>}
        <div><p className="kicker">{ship.operator_name} · {copy(SHIP_KIND[ship.kind])}</p><h1>{ship.name}</h1>
          {ship.operating_status === 'announced' && <p className="note">{copy('This ship is not sailing yet.')}</p>}
          {description?.universeId === ship.universe_id && <p className="about">{description.value}</p>}
          <div className="do">{official && <a className="chip" href={official} target="_blank" rel="noopener noreferrer">{copy('Official ship website ↗')}</a>}<button type="button" className="chip" onClick={() => void share()}>{copy('Share')}</button></div>
          {shared && <p className="hint" role="status">{copy(shared)}</p>}</div>
      </div>
      <nav className="chips" aria-label={copy('Ship information')}>{tabs.map(([id, label]) => <button type="button" key={id} className={`chip ${tab === id ? 'on' : ''}`} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>{copy(label)}</button>)}</nav>
      {tab === 'overview' && <><div className="sides"><div>{reviews}</div>{main.length > 0 && <div><h2>{copy('Good to know')}</h2><dl>{factList(main)}</dl></div>}</div>
        <CruisePhotoGallery key={ship.id} shipId={ship.id} cover={image} /><div className="stories"><StoriesRow universeId={ship.universe_id} isDark={isDark} /></div></>}
      {tab === 'onboard' && <>
        {venues.length > 0 && <><h2>{copy('Places on this ship')}</h2><p className="hint">{copy('These are the places we have checked. The ship may have more.')}</p>
          {venues.length > 8 && <label className="search"><input type="search" aria-label={copy('Find a place on this ship')} placeholder={copy('Find a place on this ship')} value={query} onChange={event => setQuery(event.target.value)} /></label>}
          {kinds.length > 1 && <div className="chips">{['all', ...kinds].map(id => <button type="button" key={id} className={`chip ${kind === id ? 'on' : ''}`} aria-pressed={kind === id} onClick={() => setKind(id)}>{id === 'all' ? copy('All') : named(VENUE_KIND[id as keyof typeof VENUE_KIND])}</button>)}</div>}
          <div className="cards">{found.map(venue => { const inside = <><span><b>{venue.name}</b><small>{[named(VENUE_KIND[venue.kind]), venue.deck_label, venue.included === null ? '' : copy(venue.included ? 'Included' : 'Additional charge')].filter(Boolean).join(' · ')}</small>{venue.description && <p>{venue.description}</p>}</span>{venue.place_id && <IoChevronForward size={20} aria-hidden="true" />}</>; return venue.place_id ? <Link key={venue.id} href={`/app/place/${venue.place_id}`} locale={locale}>{inside}</Link> : <article key={venue.id}>{inside}</article>; })}</div>
          {!found.length && <><p className="note">{copy('Nothing matches that. Try another word.')}</p><button type="button" className="text" onClick={() => { setQuery(''); setKind('all'); }}>{copy('Show all')}</button></>}</>}
        {programs.length > 0 && <><h2>{copy('Shows and activities')}</h2><p className="hint">{copy('Shows can change from trip to trip. Check with the cruise line before you go.')}</p>
          <div className="cards">{programs.map(program => <article key={program.id}><b>{program.name}</b><small>{[copy(PROGRAM_KIND[program.kind] || 'Activity'), venues.find(venue => venue.id === program.venue_id)?.name].filter(Boolean).join(' · ')}</small>{program.description && <p>{program.description}</p>}<small>{copy('Checked {{date}}').replace('{{date}}', () => cruiseDay(program.as_of, locale))}</small></article>)}</div></>}
        {credits([...venues, ...programs])}</>}
      {tab === 'cabins' && <><h2>{copy('Kinds of cabins')}</h2><div className="cards">{cabins.map(cabin => <article key={cabin.id}><b>{cabin.name}</b>{cabin.description && <p>{cabin.description}</p>}{cabin.accessible !== null && <small>{copy(cabin.accessible ? 'Has a wheelchair accessible choice' : 'Not listed as wheelchair accessible')}</small>}</article>)}</div>{credits(cabins)}</>}
      {tab === 'info' && <><h2>{copy('Ship facts')}</h2><dl className="wide">
        {['operating', 'announced'].includes(ship.operating_status) && <div><dt>{copy('Is it sailing?')}</dt><dd>{copy(SHIP_STATUS[ship.operating_status as keyof typeof SHIP_STATUS])}</dd></div>}
        {factList(facts)}
        {ship.imo && <div><dt>{copy('Ship number (IMO)')}</dt><dd>{ship.imo}</dd></div>}{ship.eni && <div><dt>{copy('Ship number (ENI)')}</dt><dd>{ship.eni}</dd></div>}</dl>
        {ship.name_history.length > 0 && <><h2>{copy('Names it had before')}</h2><dl>{ship.name_history.map((old, index) => <div key={index}><dt>{[old.valid_from, old.valid_until].filter(Boolean).join(' – ')}</dt><dd>{[old.name, old.operator_name].filter(Boolean).join(' · ')}</dd></div>)}</dl></>}
        {noted.length > 0 && <details><summary>{copy('About these numbers')}</summary><ul className="credits">{noted.map(fact => <li key={fact.key}><span>{copy(SHIP_FACTS[fact.key])}</span><small>{fact.note}</small><small>{copy('Checked {{date}}').replace('{{date}}', () => cruiseDay(fact.as_of, locale))}</small></li>)}</ul></details>}
        {credits([...facts, ...ship.name_history, { source_ids: ship.status_source_ids }])}</>}
    </section></StepForm></div></AppLayout>
    <style jsx global>{`
.ship-page .ask section{max-width:1080px}.ship-page .note,.ship-page .main,.ship-page .search,.ship-page .hint{max-width:600px;box-sizing:border-box}
.ship-page .cover{display:block;height:240px;margin:0}.ship-page .halves{display:grid;gap:18px}.ship-page .logo{display:grid;place-items:center;width:104px;height:88px;margin-bottom:16px;border-radius:20px;background:var(--panel);color:var(--link)}.ship-page .logo img{width:100%;height:100%;box-sizing:border-box;padding:14px;object-fit:contain}
.ship-page h1{margin-bottom:14px}.ship-page h2{font-size:20px;margin-top:28px}.ship-page h2+.hint{margin:-4px 0 14px}.ship-page h1+.note{margin:0 0 14px}.ship-page .about{white-space:pre-line;margin-bottom:16px;max-width:680px}.ship-page .do{display:flex;flex-wrap:wrap;gap:9px}
.ship-page nav.chips{flex-wrap:nowrap;overflow-x:auto;margin:26px -20px 0;padding:3px 20px;scrollbar-width:none}.ship-page nav.chips::-webkit-scrollbar{display:none}.ship-page nav .chip{flex:none}
.ship-page dl{display:grid;gap:14px;margin:0;padding:18px;border-radius:20px;background:var(--panel)}.ship-page dt{font-size:15px;color:var(--muted)}.ship-page dd{margin:2px 0 0;font-size:17px;line-height:1.4}.ship-page dd a,.ship-page .credits a{color:var(--link);font-weight:600}
.ship-page .cards{display:grid;gap:10px;margin-top:14px}.ship-page .cards>*{display:block;padding:16px 18px;border-radius:20px;background:var(--panel);color:var(--text);text-decoration:none}.ship-page .cards b{display:block;font-size:17px;line-height:1.3}.ship-page .cards small,.ship-page .credits small{display:block;margin-top:3px;font-size:15px;line-height:1.4;color:var(--muted);overflow-wrap:anywhere}.ship-page .cards p{margin:8px 0 0;font-size:16px;line-height:1.45}.ship-page .cards a{display:flex;align-items:center;justify-content:space-between;gap:12px}.ship-page .cards svg{flex:none;color:var(--muted)}
.ship-page .credits{list-style:none;display:grid;gap:14px;margin:0;padding:18px;border-radius:20px;background:var(--panel);font-size:16px}
.ship-page .stories:not(:has(img)){display:none}.ship-page .stories{margin-top:28px}
.ship-page a:focus-visible,.ship-page summary:focus-visible{outline:3px solid var(--link);outline-offset:2px}
@media(min-width:760px){.ship-page .cards{grid-template-columns:repeat(auto-fill,minmax(310px,1fr))}.ship-page dl.wide{grid-template-columns:1fr 1fr;gap:18px 36px}.ship-page nav.chips{margin-inline:0;padding-inline:0}}
@media(min-width:1000px){.ship-page .halves{grid-template-columns:1fr 1fr;gap:36px;align-items:center}.ship-page .cover{height:360px;max-height:none}.ship-page .sides{display:grid;grid-template-columns:1.4fr 1fr;gap:36px;align-items:start}}
    `}</style></>;
}
