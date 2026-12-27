/**
 * The text menu, like the printed card of a restaurant. No pictures. The owner chooses the paper (ivory or white) and
 * which menu opens first (lib/menuAppearance). ?view=list always stays here; ?dish=… goes to that dish.
 */
import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoShareOutline } from 'react-icons/io5';
import AppLayout from '../../../components/AppLayout';
import StepForm from '../../../components/StepForm';
import ToolHeader from '../../../components/ToolHeader';
import { canGoBackInApp } from '../../../hooks/useAppNavigationHistory';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
import { DEMO_HOME, DEMO_ORDER, isDemoRestaurant, recordDemoEvent } from '../../../lib/demoRestaurant';
import { dishPrice, dishTags, GuestDish, GuestMenu, inPeriod, loadGuestMenu, periodsOf } from '../../../lib/guestMenu';
import { trackMenuShare, trackMenuView } from '../../../lib/menuAnalytics';
import { menuAppearance } from '../../../lib/menuAppearance';
import { trackItemShare } from '../../../lib/menuItemAnalytics';
import { DIETARY_FILTERS, dietaryMatch } from '../../../lib/placePresentation';

export default function MenuPage() {
  const copy = useReleaseCopy(), router = useRouter(), id = typeof router.query.id === 'string' ? router.query.id : '', dish = typeof router.query.dish === 'string' ? router.query.dish : '';
  const isDemo = isDemoRestaurant(id), placeHref = isDemo ? DEMO_HOME : `/app/place/${id}`;
  const [data, setData] = useState<GuestMenu | null>(null), [failed, setFailed] = useState(false), [retry, setRetry] = useState(0);
  const [period, setPeriod] = useState(''), [diets, setDiets] = useState<string[]>([]), [showDiets, setShowDiets] = useState(false), [others, setOthers] = useState(false), [found, setFound] = useState(''), [said, setSaid] = useState('');
  useEffect(() => {
    if (!id) return; let live = true; setData(null); setFailed(false); setPeriod(''); setDiets([]);
    loadGuestMenu(id).then(result => { if (live) setData(result); }).catch(error => { console.error('[menu]', error); if (live) setFailed(true); });
    return () => { live = false; };
  }, [id, retry]);
  const menu = data?.menu || null, look = menuAppearance(menu), placeName = data?.placeName || '';
  const opensAsPhotos = !!menu && (!look.textEnabled || (look.entryView === 'photos' && router.query.view !== 'list'));
  useEffect(() => { if (opensAsPhotos && router.isReady) void router.replace(`/place/${id}/menu-gallery${dish ? `?dish=${encodeURIComponent(dish)}` : ''}`); }, [opensAsPhotos, router.isReady, id]);
  // The photo menu counts its own visit, so one that only passes through here is not counted twice.
  const shown = !!menu && !opensAsPhotos;
  useEffect(() => { if (shown) { if (isDemo) recordDemoEvent('menuViews'); else void trackMenuView(id); } }, [shown, id]);
  useEffect(() => {
    if (!shown || !dish) return; setFound(dish);
    const go = setTimeout(() => document.getElementById(`menu-item-${dish}`)?.scrollIntoView({ block: 'center' }), 300), end = setTimeout(() => setFound(''), 3300);
    return () => { clearTimeout(go); clearTimeout(end); };
  }, [shown, dish]);
  useEffect(() => { if (!said) return; const timer = setTimeout(() => setSaid(''), 4000); return () => clearTimeout(timer); }, [said]);

  const all = data?.sections || [], periods = periodsOf(all), fit = (item: GuestDish) => dietaryMatch(item.dietary_tags, diets);
  const inTime = all.filter(section => inPeriod(section, period)), count = inTime.reduce((sum, section) => sum + section.items.filter(item => fit(item) === 'match').length, 0);
  const sections = inTime.map(section => ({ ...section, items: section.items.filter(item => others || fit(item) === 'match') })).filter(section => section.items.length);
  const dishOf = (key?: string | null) => menu?.show_cover && key ? all.flatMap(section => section.items).find(item => item.id === key) : undefined, chef = dishOf(menu?.chef_recommendation_id), today = dishOf(menu?.dish_of_day_id);
  const news = menu ? [menu.happy_hour_enabled && [menu.happy_hour_text || copy('Happy hour'), menu.happy_hour_times].filter(Boolean).join(' · '), menu.promo_banner_enabled && menu.promo_banner_text, menu.seasonal_special_enabled && menu.seasonal_special_text].filter(Boolean) as string[] : [];
  const share = async (item: GuestDish) => {
    if (!isDemo) { void trackMenuShare(id); trackItemShare(item.id); }
    const url = `https://tavvy.com/place/${id}/menu?dish=${item.id}`, price = dishPrice(item, router.locale), text = `${copy('{{dish}} at {{place}}').replace('{{dish}}', () => item.name).replace('{{place}}', () => placeName)}${price ? ` · ${price}` : ''}`;
    try { if (navigator.share) await navigator.share({ title: item.name, text, url }); else { await navigator.clipboard.writeText(url); setSaid('Link copied'); } } catch (error) { if ((error as Error).name !== 'AbortError') setSaid('The link could not be shared. Please try again.'); }
  };
  const placeLink = <Link href={placeHref} className="text skip link">{copy('Open the restaurant’s page')}</Link>;
  return <AppLayout hideTabBar><Head>{isDemo && <meta name="robots" content="noindex,nofollow" />}<title>{`${placeName ? `${placeName} Menu` : copy('Menu')} | Tavvy`}</title>
      {menu && <meta name="description" content={`Browse the menu at ${placeName}. See the dishes and prices on Tavvy.`} key="description" />}{menu && <meta property="og:title" content={`${placeName} Menu | Tavvy`} key="og:title" />}{menu && <meta property="og:description" content={`Explore the full menu at ${placeName} with photos, prices, and dietary info.`} key="og:description" />}{menu?.cover_image_url && <meta property="og:image" content={menu.cover_image_url} key="og:image" />}</Head>
    <ToolHeader title="Menu" onBack={() => { if (canGoBackInApp()) router.back(); else void router.push(placeHref); }} />
    <div className="gmenu"><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section>
      {failed ? <><p className="note" role="alert">{copy('This menu could not load. Check your internet and try again.')}</p><button type="button" className="main" onClick={() => setRetry(retry + 1)}>{copy('Try again')}</button>{placeLink}</>
        : !data || opensAsPhotos ? <p className="hint" role="status">{copy('Loading…')}</p>
        : !menu ? <><h1>{copy('No menu here yet')}</h1><p className="lead">{copy('This restaurant has not added its menu to Tavvy.')}</p><Link href={placeHref} className="main link">{copy('Open the restaurant’s page')}</Link><Link href={`/place/${id}/menu-editor`} className="text skip link">{copy('Is this your restaurant? Add your menu')}</Link></>
        : <><h1>{placeName || menu.name}</h1>
          <div className="gm-top">{look.galleryEnabled && <nav className="gm-switch" aria-label={copy('Menu')} data-menu-switch><Link href={`/place/${id}/menu?view=list`} replace className="on" aria-label={copy('Text menu')} aria-current="page">{copy('Text only')}</Link><Link href={`/place/${id}/menu-gallery`} replace aria-label={copy('Photo menu')}>{copy('Photos')}</Link></nav>}
            <button type="button" className={`chip ${diets.length ? 'on' : ''}`} aria-expanded={showDiets} onClick={() => setShowDiets(!showDiets)}>{copy('Allergies and diets')}</button></div>
          {showDiets && <div className="chips gm-row" role="group" aria-label={copy('Allergies and diets')}>{DIETARY_FILTERS.map(({ key, label }) => <button type="button" key={key} className={`chip ${diets.includes(key) ? 'on' : ''}`} aria-pressed={diets.includes(key)} onClick={() => { setOthers(false); setDiets(diets.includes(key) ? diets.filter(value => value !== key) : [...diets, key]); }}>{copy(label)}</button>)}</div>}
          {!!diets.length && <div className="note gm-fit" role="status"><b>{count === 1 ? copy('1 dish fits') : copy('{{count}} dishes fit').replace('{{count}}', String(count))}</b><p>{copy('Menus can miss things. If you have an allergy, ask the restaurant.')}</p><button type="button" className="text" onClick={() => { setDiets([]); setOthers(false); }}>{copy('Clear')}</button><button type="button" className="text" aria-pressed={others} onClick={() => setOthers(!others)}>{copy(others ? 'Hide the others' : 'Show the others')}</button></div>}
          {periods.length > 1 && <div className="chips gm-row" role="group" aria-label={copy('Menu sections')}>{[['', 'All'], ...periods].map(([key, label]) => <button type="button" key={key} className={`chip ${period === key ? 'on' : ''}`} aria-pressed={period === key} onClick={() => setPeriod(key)}>{copy(label)}</button>)}</div>}
          <div className="menu-container" data-menu-style={look.textStyle}>
            {(menu.welcome_message || !!news.length || chef || today) && <div className="menu-text-intro">{menu.welcome_message && <p>{menu.welcome_message}</p>}{news.map(line => <p key={line}>{line}</p>)}{chef && <p>{copy('Chef’s pick')} · <a href={`#menu-item-${chef.id}`}>{chef.name}</a></p>}{today && <p>{copy('Dish of the day')} · <a href={`#menu-item-${today.id}`}>{today.name}</a></p>}</div>}
            {sections.map(section => <div key={section.id} className="menu-category"><h2 className="menu-category-name">{data.ours ? copy(section.name) : section.name}</h2>{section.description && <p className="menu-category-desc">{section.description}</p>}
              <div className="menu-items">{section.items.map(item => { const match = fit(item), price = dishPrice(item, router.locale), notes = [item.is_popular && copy('Popular'), item.is_new && copy('New'), ...dishTags(item.dietary_tags, copy), item.calories && `${item.calories} kcal`].filter(Boolean).join(' · ');
                const words = <><span className="menu-item-line"><b className="menu-item-name">{item.name}</b>{price && <span className="menu-item-price">{price}</span>}</span>{item.description && <span className="menu-item-desc">{item.description}</span>}{notes && <span className="menu-item-notes">{notes}</span>}{match !== 'match' && <span className="menu-item-notes dietary-unknown">{copy(match === 'unknown' ? 'The menu does not say if this fits your choice. Ask the restaurant.' : 'This dish does not fit your choice.')}</span>}</>;
                return <div key={item.id} id={`menu-item-${item.id}`} className={`menu-item ${found === item.id ? 'highlighted' : ''}`}><div className="menu-item-text">{look.galleryEnabled ? <Link href={`/place/${id}/menu-gallery?dish=${item.id}`}>{words}</Link> : words}{item.order_url && <a href={item.order_url} target="_blank" rel="noopener noreferrer" className="menu-item-order" aria-label={`${copy('Order')}: ${item.name}`}>{copy('Order')}</a>}</div><button type="button" className="menu-item-share" aria-label={`${copy('Share')}: ${item.name}`} onClick={() => void share(item)}><IoShareOutline size={20} aria-hidden /></button></div>; })}</div></div>)}
            {!sections.length && <p className="menu-text-intro">{copy(diets.length ? 'No dishes fit your choice. Clear it to see the whole menu.' : 'There are no dishes here yet.')}</p>}
          </div>
          <p className="hint center">{copy('Prices can change. Ask the restaurant if you are not sure.')}</p>
          {isDemo && <Link href={DEMO_ORDER} className="main link">{copy('Try table ordering')}</Link>}{placeLink}</>}
      {said && <p className="gm-said" role="status">{copy(said)}</p>}
    </section></StepForm></div>
    <style jsx global>{`
.gmenu .ask section{max-width:1080px}.gmenu .ask h1{margin-bottom:16px;overflow-wrap:anywhere}
.gmenu .link{display:flex;align-items:center;justify-content:center;text-decoration:none}.gmenu .skip.link{width:max-content;max-width:100%;box-sizing:border-box;text-align:center}.gmenu .main{max-width:600px;margin-inline:auto;display:flex;align-items:center;justify-content:center}
.gmenu .gm-top{display:flex;flex-wrap:wrap;gap:10px;align-items:center}.gmenu .gm-row{margin-top:12px}
.gmenu .gm-switch{display:flex;padding:3px;border-radius:25px;background:var(--panel)}.gmenu .gm-switch a{display:flex;align-items:center;min-height:44px;padding:0 17px;border-radius:22px;color:var(--text);font-size:16px;text-decoration:none}.gmenu .gm-switch .on{background:var(--accent);color:#fff}
.gmenu .gm-fit b{font-size:17px}.gmenu .gm-fit p{margin:4px 0 0;color:var(--muted)}.gmenu .gm-fit .text{padding:0;margin-inline-end:22px;font-size:16px}
.gmenu .menu-container{--paper:#fff;--ink:#28251f;--soft:#635d53;--rule:#ded7ca;margin:16px -8px 0;padding:10px 20px 26px;border-radius:22px;background:var(--paper);color:var(--ink)}
.gmenu .menu-container[data-menu-style=elegant_ivory]{--paper:#f7f3ea;font-family:Georgia,'Times New Roman',serif}
.gmenu .menu-text-intro{padding:16px 0 4px;color:var(--soft);font-size:17px;line-height:1.5;text-align:center;overflow-wrap:anywhere}.gmenu .menu-text-intro p{margin:0 0 8px}.gmenu .menu-text-intro a{display:inline-block;padding:9px 0;color:var(--ink);text-underline-offset:4px;text-decoration:underline}
.gmenu .ask .menu-category-name{margin:28px 0 4px;font-size:25px;line-height:1.25;font-weight:500;color:var(--ink);font-family:inherit;overflow-wrap:anywhere}.gmenu .menu-category-desc{margin:0;color:var(--soft);font-size:16px;line-height:1.45}
.gmenu .menu-item{display:grid;grid-template-columns:minmax(0,1fr) 44px;border-bottom:1px solid var(--rule);scroll-margin:120px;transition:background .3s}.gmenu .menu-items .menu-item:last-child{border-bottom:0}.gmenu .menu-item.highlighted{background:#e9dcf1;border-radius:14px;box-shadow:0 0 0 8px #e9dcf1}
.gmenu .menu-item-text{padding:16px 0}.gmenu .menu-item-text>a:first-child{display:block;color:inherit;text-decoration:none}.gmenu .menu-item-line{display:flex;justify-content:space-between;gap:14px;font-size:19px;line-height:1.3}.gmenu .menu-item-name{font-weight:500;color:var(--ink);min-width:0;overflow-wrap:anywhere}.gmenu .menu-item-price{flex:none;max-width:45%;color:var(--ink)}
.gmenu .menu-item-desc,.gmenu .menu-item-notes{display:block;margin-top:5px;color:var(--soft);font-size:16px;line-height:1.45;overflow-wrap:anywhere}.gmenu .menu-item-notes{font-size:15px}
.gmenu .menu-item-order{display:inline-flex;align-items:center;min-height:44px;color:#6c2496;font-size:16px;font-weight:600}.gmenu .menu-item-share{width:44px;height:44px;margin:6px -10px 0 10px;border:0;border-radius:50%;background:none;color:var(--soft);display:grid;place-items:center;cursor:pointer}[dir=rtl] .gmenu .menu-item-share{margin:6px 10px 0 -10px}
.gmenu .ask .menu-container a:focus-visible,.gmenu .ask .menu-container button:focus-visible{outline:3px solid #6c2496;outline-offset:2px}.gmenu a:focus-visible{outline:3px solid var(--link);outline-offset:2px}
.gmenu .gm-said{position:fixed;z-index:120;inset-inline:20px;bottom:calc(24px + env(safe-area-inset-bottom));max-width:420px;margin:0 auto;padding:14px 18px;border-radius:18px;background:var(--text);color:var(--bg);font-size:16px;text-align:center}
@media(min-width:900px){.gmenu .menu-container{margin-inline:0;padding:18px 44px 40px}.gmenu .menu-items{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:56px}.gmenu .menu-items .menu-item:last-child{border-bottom:1px solid var(--rule)}}
@media(prefers-reduced-motion:reduce){.gmenu .menu-item{transition:none}}
    `}</style></AppLayout>;
}
export const getServerSideProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
