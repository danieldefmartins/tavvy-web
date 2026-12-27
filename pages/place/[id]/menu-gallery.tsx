/**
 * The photo menu: one full-screen page per dish, swiped sideways, with the words over the lower part of the picture.
 * White words on a photo look the same in light and dark. A picture that is not the restaurant's own says "Illustration".
 * The owner chooses whether /menu opens here or on the text menu (lib/menuAppearance). ?dish=… opens that dish.
 */
import React, { useEffect, useRef, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoChevronBack, IoChevronForward, IoFunnelOutline, IoShareOutline } from 'react-icons/io5';
import AppLayout from '../../../components/AppLayout';
import StepForm from '../../../components/StepForm';
import ToolHeader from '../../../components/ToolHeader';
import { canGoBackInApp } from '../../../hooks/useAppNavigationHistory';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
import { DEMO_HOME, isDemoRestaurant, recordDemoEvent } from '../../../lib/demoRestaurant';
import { dishPicture } from '../../../lib/dishIllustration';
import { dishPrice, dishTags, GuestDish, GuestMenu, inPeriod, loadGuestMenu, periodsOf } from '../../../lib/guestMenu';
import { trackMenuShare, trackMenuView } from '../../../lib/menuAnalytics';
import { menuAppearance } from '../../../lib/menuAppearance';
import { trackItemShare, trackItemView } from '../../../lib/menuItemAnalytics';
import { DIETARY_FILTERS, dietaryMatch } from '../../../lib/placePresentation';

export default function MenuGalleryPage() {
  const copy = useReleaseCopy(), router = useRouter(), id = typeof router.query.id === 'string' ? router.query.id : '', wanted = typeof router.query.dish === 'string' ? router.query.dish : '';
  const isDemo = isDemoRestaurant(id), placeHref = isDemo ? DEMO_HOME : `/app/place/${id}`, goBack = () => { if (canGoBackInApp()) router.back(); else void router.push(placeHref); };
  const [data, setData] = useState<GuestMenu | null>(null), [failed, setFailed] = useState(false), [retry, setRetry] = useState(0), [broken, setBroken] = useState<string[]>([]);
  const [period, setPeriod] = useState(''), [section, setSection] = useState(''), [diets, setDiets] = useState<string[]>([]), [showDiets, setShowDiets] = useState(false), [others, setOthers] = useState(false);
  const [at, setAt] = useState(0), [said, setSaid] = useState(''), pages = useRef<HTMLDivElement>(null), opened = useRef('');
  useEffect(() => {
    if (!id) return; let live = true; setData(null); setFailed(false); setPeriod(''); setSection(''); setDiets([]); setAt(0); opened.current = '';
    loadGuestMenu(id).then(result => { if (live) setData(result); }).catch(error => { console.error('[menu-gallery]', error); if (live) setFailed(true); });
    return () => { live = false; };
  }, [id, retry]);
  const menu = data?.menu || null, look = menuAppearance(menu), placeName = data?.placeName || '', textOnly = !!menu && !look.galleryEnabled, shown = !!menu && !textOnly;
  useEffect(() => { if (textOnly) void router.replace(`/place/${id}/menu${wanted ? `?dish=${encodeURIComponent(wanted)}` : ''}`); }, [textOnly, id]);
  useEffect(() => { if (shown) { if (isDemo) recordDemoEvent('menuViews'); else void trackMenuView(id); } }, [shown, id]);
  useEffect(() => { if (!said) return; const timer = setTimeout(() => setSaid(''), 4000); return () => clearTimeout(timer); }, [said]);

  const all = data?.sections || [], periods = periodsOf(all), sections = all.filter(row => row.items.length && inPeriod(row, period)), fit = (item: GuestDish) => dietaryMatch(item.dietary_tags, diets);
  const inPart = sections.filter(row => !section || row.id === section).flatMap(row => row.items), count = inPart.filter(item => fit(item) === 'match').length, dishes = inPart.filter(item => others || fit(item) === 'match');
  const cover = menu?.show_cover && dishes.length ? 1 : 0, current = dishes[at - cover], total = dishes.length + cover;
  const goTo = (index: number, smooth = true) => { const box = pages.current; if (box) box.scrollTo({ left: index * box.clientWidth * (document.documentElement.dir === 'rtl' ? -1 : 1), behavior: smooth && !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant' as ScrollBehavior }); };
  useEffect(() => { setAt(0); goTo(0, false); }, [period, section, diets, others]);
  // A link to one dish opens on it once. After that the filters and the swiping decide.
  useEffect(() => { if (!shown || !wanted || opened.current === wanted) return; const index = dishes.findIndex(item => item.id === wanted); opened.current = wanted; if (index >= 0) { setAt(index + cover); goTo(index + cover, false); } }, [shown, wanted]);
  // Counted once per look, not on every movement of the finger.
  useEffect(() => { if (!shown || isDemo || !current) return; const timer = setTimeout(() => trackItemView(current.id), 600); return () => clearTimeout(timer); }, [shown, current?.id]);
  const share = async (item: GuestDish) => {
    if (!isDemo) { void trackMenuShare(id); trackItemShare(item.id); }
    const url = `https://tavvy.com/place/${id}/menu-gallery?dish=${item.id}`, price = dishPrice(item, router.locale), text = `${copy('{{dish}} at {{place}}').replace('{{dish}}', () => item.name).replace('{{place}}', () => placeName)}${price ? ` · ${price}` : ''}`;
    try { if (navigator.share) await navigator.share({ title: item.name, text, url }); else { await navigator.clipboard.writeText(url); setSaid('Link copied'); } } catch (error) { if ((error as Error).name !== 'AbortError') setSaid('The link could not be shared. Please try again.'); }
  };
  const head = <Head>{isDemo && <meta name="robots" content="noindex,nofollow" />}<title>{`${placeName ? `${placeName} Menu` : copy('Menu')} | Tavvy`}</title>{shown && <meta name="description" content={`Browse the menu at ${placeName} in a beautiful gallery view.`} key="description" />}{shown && <meta name="theme-color" content="#000000" />}</Head>;

  if (!shown || !total && !diets.length) return <AppLayout hideTabBar>{head}<ToolHeader title="Menu" onBack={goBack} />
    <div className="gwait"><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section>
      {failed ? <><p className="note" role="alert">{copy('This menu could not load. Check your internet and try again.')}</p><button type="button" className="main" onClick={() => setRetry(retry + 1)}>{copy('Try again')}</button></>
        : !data || textOnly ? <p className="hint" role="status">{copy('Loading…')}</p>
        : <><h1>{copy('No menu here yet')}</h1><p className="lead">{copy(menu ? 'There are no dishes here yet.' : 'This restaurant has not added its menu to Tavvy.')}</p></>}
      {(failed || data && !textOnly) && <Link href={placeHref} className="text skip">{copy('Open the restaurant’s page')}</Link>}
    </section></StepForm></div>
    <style jsx global>{`.gwait .skip{display:flex!important;align-items:center;justify-content:center;width:max-content;max-width:100%;box-sizing:border-box;text-align:center;text-decoration:none}`}</style></AppLayout>;

  const pill = (key: string, label: string, on: boolean, press: () => void) => <button type="button" key={key} className={`gallery-pill ${on ? 'active' : ''}`} aria-pressed={on} onClick={press}>{label}</button>;
  const byId = (key?: string | null) => key ? dishes.findIndex(item => item.id === key) : -1;
  const lines = menu ? [menu.happy_hour_enabled && menu.happy_hour_times && `${copy('Happy hour')} · ${menu.happy_hour_times}`, menu.promo_banner_enabled && menu.promo_banner_text, menu.seasonal_special_enabled && menu.seasonal_special_text].filter(Boolean) as string[] : [];
  const picks = menu ? ([[copy('Chef’s pick'), byId(menu.chef_recommendation_id)], [copy('Dish of the day'), byId(menu.dish_of_day_id)]] as [string, number][]).filter(([, index]) => index >= 0) : [];
  return <>{head}<main className="gallery-shell"><div className="gallery-stage">
      {dishes.length ? <div className="gallery-scroll" ref={pages} onScroll={event => { const box = event.currentTarget, index = Math.round(Math.abs(box.scrollLeft) / (box.clientWidth || 1)); if (index !== at) setAt(index); }}>
        {!!cover && menu && <div className="gallery-card gallery-cover-card" tabIndex={0} aria-label={placeName}>{menu.cover_image_url && <img src={menu.cover_image_url} alt="" className="gallery-card-bg" />}<div className="gallery-card-shade" />
          <div className="gallery-card-body"><div className="gallery-cover-content"><h1 className="gallery-cover-name">{placeName}</h1>{menu.tagline && <p className="gallery-cover-tagline">{menu.tagline}</p>}
            {!!(lines.length || picks.length) && <div className="gallery-cover-news">{picks.map(([label, index]) => <button type="button" key={label} onClick={() => goTo(index + cover)}><small>{label}</small>{dishes[index].name}</button>)}{lines.map(line => <p key={line}>{line}</p>)}</div>}
            <button type="button" className="gallery-start" onClick={() => goTo(1)}>{copy('See the dishes')}</button></div></div></div>}
        {dishes.map(item => { const match = fit(item), picture = dishPicture(broken.includes(item.id) ? { ...item, image_url: null } : item), price = dishPrice(item, router.locale), facts = [...dishTags(item.dietary_tags, copy), item.calories && `${item.calories} kcal`].filter(Boolean).join(' · ');
          return <div key={item.id} className={`gallery-card ${match !== 'match' ? 'gallery-card-filtered' : ''}`} tabIndex={0} aria-label={item.name}><img src={picture.url} alt={picture.illustration ? '' : item.name} className="gallery-card-bg" loading="lazy" onError={() => { if (!picture.illustration) setBroken(old => [...old, item.id]); }} /><div className="gallery-card-shade" />
            <div className="gallery-card-body"><div className="gallery-card-spacer" aria-hidden="true" /><div className="gallery-card-text-block">
              {match !== 'match' && <p className="gallery-card-allergen-overlay">{copy(match === 'unknown' ? 'The menu does not say if this fits your choice. Ask the restaurant.' : 'This dish does not fit your choice.')}</p>}
              {picture.illustration && <span className="gallery-illustration-tag">{copy('Illustration')}</span>}
              <p className="gallery-card-category">{[data?.ours ? copy(item.category_name) : item.category_name, item.is_popular && copy('Popular'), item.is_new && copy('New')].filter(Boolean).join(' · ')}</p>
              <h2 className="gallery-card-name">{item.name}</h2>{item.description && <p className="gallery-card-desc">{item.description}</p>}{facts && <p className="gallery-card-facts">{facts}</p>}
              <div className="gallery-card-actions"><span className="gallery-card-price">{price || <small>{copy('Price not listed')}</small>}</span>{item.order_url && <a href={item.order_url} target="_blank" rel="noopener noreferrer" className="gallery-card-order" aria-label={`${copy('Order')}: ${item.name}`}>{copy('Order')}</a>}<button type="button" className="gallery-icon-btn" onClick={() => void share(item)} aria-label={`${copy('Share')}: ${item.name}`}><IoShareOutline size={21} aria-hidden /></button></div>
            </div></div></div>; })}
      </div> : <div className="gallery-empty-items"><p>{copy('No dishes fit your choice. Clear it to see the whole menu.')}</p></div>}
      <div className="gallery-top"><div className="gallery-top-row"><button type="button" onClick={goBack} className="gallery-icon-btn" aria-label={copy('Back')}><IoChevronBack size={22} className="flip" aria-hidden /></button>
          <span className="gallery-position">{current ? `${at - cover + 1} / ${dishes.length}` : ''}</span>
          {look.textEnabled ? <nav className="gallery-switch" aria-label={copy('Menu')} data-menu-switch><Link href={`/place/${id}/menu?view=list`} replace aria-label={copy('Text menu')}>{copy('Text only')}</Link><Link href={`/place/${id}/menu-gallery`} replace className="on" aria-label={copy('Photo menu')} aria-current="page">{copy('Photos')}</Link></nav> : <span className="gallery-top-spacer" aria-hidden="true" />}</div>
        <div className="gallery-filter-row"><div className="gallery-pills" role="group" aria-label={copy('Menu sections')}>{pill('all', copy('All'), !period && !section, () => { setPeriod(''); setSection(''); })}{periods.length > 1 && periods.map(([key, label]) => pill(key, copy(label), period === key, () => { setPeriod(period === key ? '' : key); setSection(''); }))}{sections.map(row => pill(row.id, data?.ours ? copy(row.name) : row.name, section === row.id, () => setSection(section === row.id ? '' : row.id)))}</div>
          <button type="button" className={`gallery-icon-btn ${diets.length ? 'on' : ''}`} aria-label={copy('Allergies and diets')} aria-expanded={showDiets} onClick={() => setShowDiets(!showDiets)}><IoFunnelOutline size={19} aria-hidden /></button></div>
        {(showDiets || !!diets.length) && <div className="gallery-panel">{showDiets && <div className="gallery-pills wrap" role="group" aria-label={copy('Allergies and diets')}>{DIETARY_FILTERS.map(({ key, label }) => pill(key, copy(label), diets.includes(key), () => { setOthers(false); setDiets(diets.includes(key) ? diets.filter(value => value !== key) : [...diets, key]); }))}</div>}
          {!!diets.length && <div role="status"><b>{count === 1 ? copy('1 dish fits') : copy('{{count}} dishes fit').replace('{{count}}', String(count))}</b><p>{copy('Menus can miss things. If you have an allergy, ask the restaurant.')}</p><button type="button" className="gallery-link" onClick={() => { setDiets([]); setOthers(false); }}>{copy('Clear')}</button><button type="button" className="gallery-link" aria-pressed={others} onClick={() => setOthers(!others)}>{copy(others ? 'Hide the others' : 'Show the others')}</button></div>}</div>}
      </div>
      {!!dishes.length && <><button type="button" className="gallery-step prev" aria-label={copy('Previous')} disabled={at === 0} onClick={() => goTo(at - 1)}><IoChevronBack size={24} className="flip" aria-hidden /></button><button type="button" className="gallery-step next" aria-label={copy('Next')} disabled={at >= total - 1} onClick={() => goTo(at + 1)}><IoChevronForward size={24} className="flip" aria-hidden /></button></>}
      {said && <p className="gallery-said" role="status">{copy(said)}</p>}
    </div></main>
    <style jsx global>{`
html,body{margin:0;overflow:hidden;background:#000}
.gallery-shell,.gallery-shell *{box-sizing:border-box}
.gallery-shell{position:fixed;inset:0;display:flex;justify-content:center;background:#000;color:#fff;overflow:hidden}
.gallery-stage{position:relative;width:100%;height:100%}
.gallery-shell button{font:inherit;cursor:pointer}[dir=rtl] .gallery-shell .flip{transform:scaleX(-1)}
.gallery-shell p{margin:0}
.gallery-empty-items{position:absolute;inset:0;display:grid;place-items:center;padding:24px;text-align:center;font-size:17px;line-height:1.45}
.gallery-top{position:absolute;inset:0 0 auto;z-index:20;padding:max(10px,env(safe-area-inset-top)) 14px 10px;pointer-events:none}.gallery-top>*{pointer-events:auto}
.gallery-top-row,.gallery-filter-row{display:flex;align-items:center;justify-content:space-between;gap:10px}.gallery-filter-row{margin-top:10px}
.gallery-icon-btn{flex:none;width:44px;height:44px;padding:0;border:0;border-radius:50%;display:grid;place-items:center;background:#1d1a26cc;color:#fff}.gallery-icon-btn.on{background:#fff;color:#202124}
.gallery-position{font-size:15px;font-weight:600;font-variant-numeric:tabular-nums;text-shadow:0 1px 5px #000}.gallery-top-spacer{width:44px}
.gallery-switch{display:flex;padding:3px;border-radius:25px;background:#1d1a26cc}.gallery-switch a{display:flex;align-items:center;min-height:44px;padding:0 16px;border-radius:22px;color:#fff;font-size:16px;text-decoration:none}.gallery-switch .on{background:#fff;color:#202124}
.gallery-pills{display:flex;gap:8px;flex:1;min-width:0;overflow-x:auto;scrollbar-width:none}.gallery-pills::-webkit-scrollbar{display:none}.gallery-pills.wrap{flex-wrap:wrap;overflow:visible}
.gallery-shell .gallery-pill{flex:none;min-height:44px;padding:0 16px;border:0;border-radius:22px;background:#1d1a26cc;color:#fff;font-size:16px;white-space:nowrap}.gallery-panel .gallery-pill{background:#383344}.gallery-shell .gallery-pill.active{background:#fff;color:#202124}
.gallery-panel{display:grid;gap:14px;margin-top:10px;padding:16px;border-radius:20px;background:#1d1a26;font-size:16px;line-height:1.4}.gallery-panel b{font-size:17px}.gallery-panel p{margin-top:4px;color:#d3d9e3}
.gallery-shell .gallery-link{min-height:44px;margin-inline-end:22px;padding:0;border:0;background:none;color:#e2bdf7;font-size:16px;font-weight:700}
.gallery-scroll{position:absolute;inset:0;display:flex;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scrollbar-width:none}.gallery-scroll::-webkit-scrollbar{display:none}
.gallery-card{position:relative;flex:0 0 100%;height:100%;min-width:0;scroll-snap-align:start;scroll-snap-stop:always;overflow:hidden;background:#111018}.gallery-card-bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.gallery-card-filtered .gallery-card-bg{filter:grayscale(.6) brightness(.55)}
.gallery-card-shade{position:absolute;inset:0;pointer-events:none;background:linear-gradient(to bottom,rgba(0,0,0,.45),transparent 26%,transparent 38%,rgba(0,0,0,.72) 62%,rgba(0,0,0,.92))}.gallery-cover-card .gallery-card-shade{background:rgba(0,0,0,.6)}
.gallery-card-body{position:absolute;inset:0;display:flex;flex-direction:column;overflow-y:auto;overscroll-behavior-y:contain;scrollbar-width:none}.gallery-card-body::-webkit-scrollbar{display:none}.gallery-card-spacer{flex:0 0 min(44dvh,420px)}
.gallery-card-text-block{margin-top:auto;padding:20px 20px calc(22px + env(safe-area-inset-bottom));display:grid;gap:9px;overflow-wrap:anywhere}
.gallery-card-category,.gallery-card-facts{font-size:16px;line-height:1.4;color:#e4e7ee}.gallery-shell .gallery-card-name{margin:0;font-size:30px;font-weight:700;line-height:1.15;letter-spacing:-.02em;color:#fff}.gallery-card-desc{font-size:17px;line-height:1.5;white-space:pre-wrap}
.gallery-illustration-tag{justify-self:start;padding:5px 11px;border-radius:14px;background:#1d1a26cc;font-size:15px}.gallery-card-allergen-overlay{padding:12px 16px;border-radius:16px;background:#1d1a26;font-size:16px;line-height:1.4}
.gallery-card-actions{display:flex;align-items:center;gap:10px;margin-top:4px}.gallery-card-price{flex:1;min-width:0;font-size:23px;font-weight:700}.gallery-card-price small{font-size:16px;font-weight:400;color:#e4e7ee}.gallery-card-order{display:flex;align-items:center;min-height:44px;padding:0 20px;border-radius:22px;background:#fff;color:#202124;font-size:16px;font-weight:700;text-decoration:none}
.gallery-cover-content{width:100%;max-width:440px;margin:auto;padding:calc(130px + env(safe-area-inset-top)) 24px calc(40px + env(safe-area-inset-bottom));text-align:center;overflow-wrap:anywhere}
.gallery-shell .gallery-cover-name{margin:0;font-size:34px;font-weight:700;letter-spacing:-.03em;line-height:1.12;color:#fff;text-wrap:balance}.gallery-shell .gallery-cover-tagline{margin-top:10px;font-size:17px;line-height:1.45;color:#e4e7ee}
.gallery-cover-news{display:grid;gap:14px;margin-top:28px;font-size:17px;line-height:1.4}.gallery-shell .gallery-cover-news button{min-height:44px;padding:0;border:0;background:none;color:#fff;font-size:18px;font-weight:600}.gallery-cover-news small{display:block;font-size:15px;font-weight:400;color:#e4e7ee}
.gallery-shell .gallery-start{width:100%;min-height:54px;margin-top:32px;border:0;border-radius:17px;background:#8a3bb8;color:#fff;font-size:17px;font-weight:700}
.gallery-step{display:none}
@media(hover:hover) and (pointer:fine){.gallery-step{display:grid;place-items:center;position:absolute;top:50%;margin-top:-24px;z-index:15;width:48px;height:48px;padding:0;border:0;border-radius:50%;background:#1d1a26cc;color:#fff}.gallery-step.prev{inset-inline-start:12px}.gallery-step.next{inset-inline-end:12px}.gallery-step:disabled{display:none}}
.gallery-said{position:absolute;z-index:30;inset-inline:20px;bottom:calc(90px + env(safe-area-inset-bottom));padding:14px 18px;border-radius:18px;background:#fff;color:#202124;font-size:16px;text-align:center}
.gallery-shell a:focus-visible,.gallery-shell button:focus-visible,.gallery-card:focus-visible{outline:3px solid #fff;outline-offset:-3px}
@media(min-width:720px){.gallery-stage{max-width:620px}}
    `}</style></>;
}
export const getServerSideProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
