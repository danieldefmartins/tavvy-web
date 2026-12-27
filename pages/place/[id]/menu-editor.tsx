/** Menu editor for a verified owner: paste the whole menu, or tap a dish to change it. */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoAdd, IoArrowDown, IoArrowUp, IoCameraOutline, IoChevronBack, IoChevronForward, IoClipboardOutline, IoColorPaletteOutline, IoPricetagOutline, IoRestaurantOutline } from 'react-icons/io5';
import MenuAppearanceSettings from '../../../components/MenuAppearanceSettings';
import StepForm from '../../../components/StepForm';
import { useThemeContext } from '../../../contexts/ThemeContext';
import { useOwnerRequestScope } from '../../../hooks/useOwnerRequestScope';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
import { menuAppearance } from '../../../lib/menuAppearance';
import { parseMenu } from '../../../lib/menuPaste';
import { supabase } from '../../../lib/supabaseClient';

type Dish = { id?: string; category_id: string; name: string; description: string | null; price: number | null; price_label: string | null; image_url: string | null; is_popular: boolean; is_new: boolean; is_available: boolean; dietary_tags: string[] | null; calories: number | null; order_url: string | null; dish_type: string | null; dish_aliases: string[] | null; sort_order: number; priceText?: string; aliasText?: string };
type Section = { id?: string; menu_id?: string; name: string; description: string | null; meal_period: string | null; sort_order: number };
type View = 'list' | 'dish' | 'section' | 'paste' | 'design' | 'extras';
const DIETS = [['vegan', 'Vegan'], ['vegetarian', 'Vegetarian'], ['gluten_free', 'Gluten-free'], ['dairy_free', 'Dairy-free'], ['nut_free', 'Nut-free'], ['spicy', 'Spicy']];
const PERIODS = [['all_day', 'All day'], ['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner']];
const money = (dish: Pick<Dish, 'price' | 'price_label'>) => dish.price_label || (dish.price === null ? '' : `$${Number(dish.price).toFixed(2).replace(/\.00$/, '')}`);
/** "12.50" is a price; "8 / 30" or "Market price" is shown exactly as written. */
const readPrice = (text: string) => { const clean = text.trim(), plain = clean.match(/^\$?\s?(\d{1,6}(?:[.,]\d{1,2})?)$/), first = clean.match(/\d+(?:[.,]\d{1,2})?/); return { price: plain ? Number(plain[1].replace(',', '.')) : first ? Number(first[0].replace(',', '.')) : null, price_label: !clean || plain ? null : clean.slice(0, 60) }; };

export default function MenuEditorPage() {
  const copy = useReleaseCopy(), router = useRouter(), { isDark } = useThemeContext();
  const id = typeof router.query.id === 'string' ? router.query.id : '';
  const [user, setUser] = useState<any>(null), [authLoading, setAuthLoading] = useState(true), [loading, setLoading] = useState(true), [loadedFor, setLoadedFor] = useState(''), [allowed, setAllowed] = useState(false), [accessError, setAccessError] = useState('');
  const ownerKey = `${user?.id || ''}:${id}`, scope = useOwnerRequestScope(ownerKey), sequence = useRef(0), working = useRef(false);
  const [placeName, setPlaceName] = useState(''), [menu, setMenu] = useState<any>(null), [sections, setSections] = useState<Section[]>([]), [dishes, setDishes] = useState<Dish[]>([]);
  const [view, setView] = useState<View>('list'), [dish, setDish] = useState<Dish | null>(null), [section, setSection] = useState<Section | null>(null), [pasted, setPasted] = useState('');
  const [busy, setBusy] = useState(false), [uploading, setUploading] = useState(false), [problem, setProblem] = useState(''), [notice, setNotice] = useState(''), [sure, setSure] = useState(false);
  const canEdit = allowed && loadedFor === ownerKey, found = parseMenu(pasted), foundCount = found.reduce((sum, item) => sum + item.dishes.length, 0);

  useEffect(() => { if (router.query.tab === 'settings') setView('design'); }, [router.query.tab]);
  useEffect(() => {
    let active = true, version = 0;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => { version++; if (active) { setUser(session?.user ?? null); setAuthLoading(false); } });
    const started = version;
    void supabase.auth.getUser().then(({ data }) => { if (active && started === version) { setUser(data.user); setAuthLoading(false); } }).catch(() => { if (active && started === version) { setUser(null); setAuthLoading(false); } });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  const load = useCallback(async (quiet = false) => {
    if (!id || !user) return; const valid = scope.capture(), request = ++sequence.current, current = () => valid() && request === sequence.current;
    if (!quiet) { setLoading(true); setAllowed(false); } setAccessError('');
    try {
      // Only decides what to show; the database checks ownership again on every save.
      const { data: claim, error: claimError } = await supabase.from('pro_business_claims').select('id').eq('user_id', user.id).eq('place_id', id).eq('claim_kind', 'restaurant').eq('status', 'verified').not('ownership_verified_at', 'is', null).limit(1);
      if (!current()) return; if (claimError || !claim?.length) throw new Error(claimError ? 'We could not check your access. Please try again.' : 'Verify that you own this restaurant to edit its menu.');
      const { data: place, error: placeError } = await supabase.from('places').select('name').eq('id', id).maybeSingle();
      if (!current()) return; if (placeError || !place) throw new Error('The menu could not be loaded. Please try again.');
      const { data: found, error: menuError } = await supabase.from('menus').select('*').eq('place_id', id).maybeSingle();
      if (!current()) return; if (menuError) throw new Error('The menu could not be loaded. Please try again.');
      let nextSections: Section[] = [], nextDishes: Dish[] = [];
      if (found) {
        const { data, error } = await supabase.from('menu_categories').select('*').eq('menu_id', found.id).order('sort_order', { ascending: true });
        if (!current()) return; if (error) throw new Error('The menu could not be loaded. Please try again.'); nextSections = (data || []) as Section[];
        if (nextSections.length) { const { data: rows, error: rowsError } = await supabase.from('menu_items').select('*').in('category_id', nextSections.map(item => item.id!)).order('sort_order', { ascending: true }); if (!current()) return; if (rowsError) throw new Error('The menu could not be loaded. Please try again.'); nextDishes = (rows || []) as Dish[]; }
      }
      setPlaceName(place.name || ''); setMenu(found); setSections(nextSections); setDishes(nextDishes); setLoadedFor(ownerKey); setAllowed(true);
    } catch (error) { if (current()) { setAccessError(error instanceof Error ? error.message : 'The menu could not be loaded. Please try again.'); setAllowed(false); } }
    finally { if (current()) setLoading(false); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user?.id, ownerKey, scope]);
  useEffect(() => { working.current = false; setBusy(false); setDish(null); setSection(null); setNotice(''); setProblem(''); if (id && user) void load(); else { setAllowed(false); setLoading(false); } }, [ownerKey, load, id, user]);
  useEffect(() => { if (!notice) return; const timer = setTimeout(() => setNotice(''), 4000); return () => clearTimeout(timer); }, [notice]);

  const go = (next: View) => { setProblem(''); setSure(false); setView(next); window.scrollTo({ top: 0 }); };
  /** Runs one save. It only says "saved" when the database confirms it; otherwise the form stays open with everything in it. */
  const run = async (action: () => Promise<void>, said: string, failed: string, next: View = 'list') => {
    if (!canEdit || working.current) return; const valid = scope.capture(); working.current = true; setBusy(true); setProblem('');
    try { await action(); if (!valid()) return; await load(true); if (!valid()) return; go(next); setNotice(said); }
    catch (error) { if (valid()) { console.error('[menu]', error); setProblem(failed); setSure(false); } }
    finally { if (valid()) { working.current = false; setBusy(false); } }
  };
  const confirmed = ({ data, error }: { data: any; error: any }) => { if (error || !data) throw error || new Error('Not confirmed'); return data; };
  const menuId = async () => menu?.id || confirmed(await supabase.from('menus').insert({ place_id: id, name: `${placeName || 'Restaurant'} Menu`, show_cover: false, happy_hour_enabled: false, promo_banner_enabled: false, seasonal_special_enabled: false }).select('id').single()).id;
  const nextOrder = (rows: { sort_order: number }[]) => rows.reduce((top, item) => Math.max(top, (item.sort_order || 0) + 1), 0);

  const upload = async (event: React.ChangeEvent<HTMLInputElement>, use: (url: string) => void) => {
    const file = event.target.files?.[0]; event.target.value = ''; if (!file || !user || uploading) return; setProblem('');
    const kind = ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' } as Record<string, string>)[file.type];
    if (!kind || file.size > 10 * 1024 * 1024) { setProblem('Choose a JPEG, PNG or WebP photo smaller than 10 MB.'); return; }
    const valid = scope.capture(); setUploading(true);
    try { const path = `${user.id}/${id}/${crypto.randomUUID()}.${kind}`, { error } = await supabase.storage.from('place-photos').upload(path, file, { contentType: file.type, upsert: false }); if (error) throw error; if (valid()) use(supabase.storage.from('place-photos').getPublicUrl(path).data.publicUrl); }
    catch (error) { console.error('[menu photo]', error); if (valid()) setProblem('The photo did not upload. Please try again.'); }
    finally { setUploading(false); }
  };
  const openDish = (item: Dish | null, category = '') => { setDish(item ? { ...item, priceText: item.price_label || (item.price === null ? '' : String(item.price)), aliasText: (item.dish_aliases || []).join(', ') } : { category_id: category, name: '', description: '', price: null, price_label: null, image_url: null, is_popular: false, is_new: false, is_available: true, dietary_tags: [], calories: null, order_url: null, dish_type: null, dish_aliases: [], sort_order: nextOrder(dishes.filter(row => row.category_id === category)), priceText: '', aliasText: '' }); go('dish'); };
  const saveDish = () => dish && run(async () => {
    const link = dish.order_url?.trim(), row = { place_id: id, category_id: dish.category_id, name: dish.name.trim(), description: dish.description?.trim() || null, ...readPrice(dish.priceText || ''), image_url: dish.image_url || null, is_popular: !!dish.is_popular, is_new: !!dish.is_new, is_available: dish.is_available !== false, dietary_tags: dish.dietary_tags || [], calories: dish.calories || null, order_url: link ? (/^https?:\/\//i.test(link) ? link : `https://${link}`) : null, dish_type: dish.dish_type?.trim() || null, dish_aliases: (dish.aliasText || '').split(',').map(item => item.trim()).filter(Boolean), sort_order: dish.sort_order || 0 };
    confirmed(dish.id ? await supabase.from('menu_items').update(row).eq('id', dish.id).select('id').single() : await supabase.from('menu_items').insert(row).select('id').single());
  }, 'Dish saved', 'Your dish was not saved. Everything you wrote is still here.');
  const removeDish = () => dish?.id && run(async () => { confirmed(await supabase.from('menu_items').delete().eq('id', dish.id!).select('id').single()); }, 'Dish deleted', 'This was not deleted. Please try again.');
  const saveSection = () => section && run(async () => {
    const row = { name: section.name.trim(), description: section.description?.trim() || null, meal_period: section.meal_period || null, sort_order: section.sort_order || 0, menu_id: await menuId() };
    confirmed(section.id ? await supabase.from('menu_categories').update(row).eq('id', section.id).select('id').single() : await supabase.from('menu_categories').insert(row).select('id').single());
  }, 'Section saved', 'Your section was not saved. Please try again.');
  const removeSection = () => section?.id && run(async () => { confirmed(await supabase.from('menu_categories').delete().eq('id', section.id!).select('id').single()); }, 'Section deleted', 'This was not deleted. Please try again.');
  const move = (index: number, by: number) => run(async () => {
    const order = [...sections]; order.splice(index + by, 0, order.splice(index, 1)[0]);
    for (const [position, item] of order.entries()) if (item.sort_order !== position) confirmed(await supabase.from('menu_categories').update({ sort_order: position }).eq('id', item.id!).select('id').single());
    setSection(null);
  }, 'Order saved', 'The order was not saved. Please try again.');
  const addPasted = () => run(async () => {
    const menu_id = await menuId(), first = nextOrder(sections), made: string[] = []; let left = 0;
    try {
      for (const [index, item] of found.entries()) {
        const same = sections.find(row => row.name.toLowerCase() === item.name.toLowerCase());
        let category_id = same?.id; if (!category_id) { category_id = confirmed(await supabase.from('menu_categories').insert({ menu_id, name: item.name, description: null, meal_period: null, sort_order: first + index }).select('id').single()).id as string; made.push(category_id); }
        const start = nextOrder(dishes.filter(row => row.category_id === category_id)), rows = item.dishes.map((entry, place) => ({ place_id: id, category_id, name: entry.name, description: entry.description || null, price: entry.price, price_label: entry.priceLabel, is_available: true, sort_order: start + place }));
        const { data, error } = await supabase.from('menu_items').insert(rows).select('id'); if (error || data?.length !== rows.length) throw error || new Error('Not confirmed'); if (made.at(-1) === category_id) made.pop(); left = index + 1;
      }
      setPasted('');
    } catch (error) { if (made.length) await supabase.from('menu_categories').delete().in('id', made); setPasted(found.slice(left).map(item => [item.name + ':', ...item.dishes.map(entry => `${entry.name}${entry.description ? ` - ${entry.description}` : ''}  ${entry.priceLabel || entry.price || ''}`)].join('\n')).join('\n\n')); await load(true); throw error; }
  }, 'Your dishes were added', 'Some dishes were not added. The ones left are still here, so you can try again.');
  const saveMenu = (keys: string[], extra: Record<string, unknown> = {}) => run(async () => { confirmed(await supabase.from('menus').update({ ...Object.fromEntries(keys.map(key => [key, menu[key] ?? null])), ...extra }).eq('id', menu.id).select('id').single()); }, 'Saved', 'Your changes were not saved. Please try again.');

  const shell = (children: React.ReactNode, back?: () => void) => <><Head><title>{`${copy('Your menu')} | Tavvy`}</title></Head><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}>
    {back && <header><button type="button" className="round" aria-label={copy('Back')} onClick={back}><IoChevronBack size={22} /></button>{view === 'list' && !!dishes.length && <Link href={`/place/${id}/menu`} className="see">{copy('See the menu')}</Link>}</header>}{children}
    <div aria-live="polite" className={notice ? 'said show' : 'said'}>{notice && copy(notice)}</div>
    <style jsx global>{`.ask .see{color:var(--link);font-weight:700;font-size:16px;min-height:44px;display:flex;align-items:center;text-decoration:none}.ask .head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:28px 0 8px}.ask .head h2{margin:0;font-size:20px;letter-spacing:-.01em}.ask .dishes{background:var(--panel);border-radius:22px;overflow:hidden}.ask .dishrow{display:flex;align-items:center;gap:12px;width:100%;min-height:62px;padding:10px 16px;border:0;border-top:1px solid var(--line);background:none;color:var(--text);font:inherit;text-align:start;cursor:pointer}.ask .dishrow:first-child{border-top:0}.ask .dishrow img{flex:none;width:46px;height:46px;border-radius:12px;object-fit:cover}.ask .dishrow .tx{flex:1;min-width:0}.ask .dishrow b{display:block;font-size:17px;font-weight:600}.ask .dishrow small{display:block;font-size:15px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ask .dishrow .p{font-size:16px;font-variant-numeric:tabular-nums}.ask .dishrow.add{color:var(--link);font-weight:700;font-size:16px}.ask .dishrow.off b{color:var(--muted);text-decoration:line-through}.ask .big{position:relative;display:grid;place-items:center;height:210px;border-radius:26px;overflow:hidden;background:var(--panel);color:var(--link);cursor:pointer;margin:0 0 18px}.ask .big img{width:100%;height:100%;object-fit:cover}.ask .big span{display:grid;justify-items:center;gap:8px;font-size:16px}.ask .big input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}.ask .big:focus-within{outline:3px solid var(--link);outline-offset:3px}.ask .two{display:flex;gap:10px}.ask .text.danger{display:block;margin:10px auto 0;color:#c42b3a}.ask.dark .text.danger{color:#ff8f9a}.ask .preview{background:var(--panel);border-radius:22px;padding:6px 18px 14px;margin-top:16px}.ask .preview p{display:flex;justify-content:space-between;gap:14px;margin:8px 0;font-size:16px}.ask .stack{display:grid;gap:10px}.ask .chip:disabled{opacity:.4;cursor:default}.ask .appearance-option{margin:0;font-weight:400}.ask .appearance-settings p{margin:0 0 12px}.ask .said{position:fixed;inset-inline:20px;bottom:calc(24px + env(safe-area-inset-bottom));margin:auto;max-width:340px;text-align:center;background:var(--text);color:var(--bg);border-radius:18px;padding:14px 18px;font-weight:600;opacity:0;pointer-events:none;transition:opacity .18s}.ask .said.show{opacity:1}`}</style>
  </StepForm></>;
  const alertBox = !!problem && <p className="note" role="alert">{copy(problem)}</p>;
  const toggle = (on: boolean, title: string, change: () => void, detail?: string) => <button type="button" role="switch" aria-checked={on} className="switch" onClick={change}><span><b>{copy(title)}</b>{detail && <small>{copy(detail)}</small>}</span><i className={on ? 'on' : ''} /></button>;
  const leave = () => void router.push(`/app/business/${id}`), list = () => go('list');

  if (authLoading || (user && loading)) return shell(<section><p className="hint" role="status">{copy('Loading your menu…')}</p></section>);
  if (!user) return shell(<section><h1>{copy('Sign in to edit your menu')}</h1><button type="button" className="main" onClick={() => void router.push(`/app/login?returnUrl=${encodeURIComponent(router.asPath)}`)}>{copy('Sign In')}</button></section>);
  if (!canEdit) return shell(<section><h1>{copy('Restaurant access required')}</h1><p className="note" role="alert">{copy(accessError || 'We could not check your access. Please try again.')}</p><button type="button" className="main" onClick={() => void load()}>{copy('Try again')}</button><button type="button" className="text skip" onClick={leave}>{copy('Verify my restaurant')}</button></section>);

  if (view === 'dish' && dish) { const update = (next: Partial<Dish>) => setDish(value => value && { ...value, ...next }); return shell(<section><h1>{copy(dish.id ? 'Edit dish' : 'New dish')}</h1><form onSubmit={event => { event.preventDefault(); void saveDish(); }}>
    <label className="big">{dish.image_url ? <img src={dish.image_url} alt="" /> : <span><IoCameraOutline size={30} aria-hidden /><b>{copy(uploading ? 'Uploading…' : 'Add a photo')}</b></span>}<input type="file" accept="image/jpeg,image/png,image/webp" aria-label={copy('Add a photo')} disabled={uploading} onChange={event => void upload(event, url => update({ image_url: url }))} /></label>
    {dish.image_url && <button type="button" className="text" style={{ marginTop: -14 }} onClick={() => update({ image_url: null })}>{copy('Remove photo')}</button>}
    <label>{copy('Dish name')}<input className="field" required maxLength={160} value={dish.name} onChange={event => update({ name: event.target.value })} /></label>
    <label>{copy('Price')}<input className="field" inputMode="decimal" maxLength={60} placeholder="12.50" value={dish.priceText} onChange={event => update({ priceText: event.target.value })} /></label>
    <label>{copy('Description')}<textarea className="field" rows={2} maxLength={600} value={dish.description || ''} onChange={event => update({ description: event.target.value })} /></label>
    {toggle(dish.is_available === false, 'Sold out', () => update({ is_available: dish.is_available === false }), 'Guests do not see it until you turn this off.')}
    <details><summary>{copy('More details (optional)')}</summary>
      {sections.length > 1 && <><h2 style={{ marginTop: 6 }}>{copy('Section')}</h2><div className="chips" style={{ marginBottom: 18 }}>{sections.map(item => <button key={item.id} type="button" aria-pressed={dish.category_id === item.id} className={dish.category_id === item.id ? 'chip on' : 'chip'} onClick={() => update({ category_id: item.id! })}>{item.name}</button>)}</div></>}
      <h2 style={{ marginTop: 6 }}>{copy('Good to know')}</h2><div className="chips" style={{ marginBottom: 18 }}>{DIETS.map(([key, label]) => { const tags = dish.dietary_tags || [], on = tags.includes(key); return <button key={key} type="button" aria-pressed={on} className={on ? 'chip on' : 'chip'} onClick={() => update({ dietary_tags: on ? tags.filter(tag => tag !== key) : [...tags, key] })}>{copy(label)}</button>; })}<button type="button" aria-pressed={dish.is_popular} className={dish.is_popular ? 'chip on' : 'chip'} onClick={() => update({ is_popular: !dish.is_popular })}>{copy('Popular')}</button><button type="button" aria-pressed={dish.is_new} className={dish.is_new ? 'chip on' : 'chip'} onClick={() => update({ is_new: !dish.is_new })}>{copy('New')}</button></div>
      <label>{copy('What people would call it')}<input className="field" maxLength={120} placeholder={copy('Example: chicken parmesan')} value={dish.dish_type || ''} onChange={event => update({ dish_type: event.target.value })} /></label>
      <label>{copy('Other names, separated by commas')}<input className="field" value={dish.aliasText} onChange={event => update({ aliasText: event.target.value })} /></label>
      <label>{copy('Calories')}<input className="field" type="number" min={0} inputMode="numeric" value={dish.calories ?? ''} onChange={event => update({ calories: event.target.value ? parseInt(event.target.value, 10) : null })} /></label>
      <label>{copy('Link to order it')}<input className="field" inputMode="url" value={dish.order_url || ''} onChange={event => update({ order_url: event.target.value })} /></label></details>
    {alertBox}<button type="submit" className="main" disabled={busy || uploading || !dish.name.trim()}>{copy(busy ? 'Saving…' : 'Save')}</button>
    {dish.id && <button type="button" className="text danger" disabled={busy} onClick={() => sure ? void removeDish() : setSure(true)}>{copy(sure ? 'Tap again to delete' : 'Delete dish')}</button>}
  </form></section>, list); }

  if (view === 'section' && section) { const index = sections.findIndex(item => item.id === section.id), used = dishes.some(item => item.category_id === section.id); return shell(<section><h1>{copy(section.id ? 'Edit section' : 'New section')}</h1><form onSubmit={event => { event.preventDefault(); void saveSection(); }}>
    <label>{copy('Section name')}<input className="field" required maxLength={80} placeholder={copy('Example: Starters')} value={section.name} onChange={event => setSection({ ...section, name: event.target.value })} /></label>
    <label>{copy('Description (optional)')}<input className="field" maxLength={300} value={section.description || ''} onChange={event => setSection({ ...section, description: event.target.value })} /></label>
    <h2>{copy('When is it served?')}</h2><div className="chips">{PERIODS.map(([key, label]) => { const on = (section.meal_period || 'all_day') === key; return <button key={key} type="button" aria-pressed={on} className={on ? 'chip on' : 'chip'} onClick={() => setSection({ ...section, meal_period: key === 'all_day' ? null : key })}>{copy(label)}</button>; })}</div>
    {section.id && sections.length > 1 && <><h2>{copy('Order on the menu')}</h2><div className="two"><button type="button" className="chip" disabled={busy || index < 1} onClick={() => void move(index, -1)}><IoArrowUp size={18} aria-hidden />{copy('Move up')}</button><button type="button" className="chip" disabled={busy || index === sections.length - 1} onClick={() => void move(index, 1)}><IoArrowDown size={18} aria-hidden />{copy('Move down')}</button></div></>}
    {alertBox}<button type="submit" className="main" disabled={busy || !section.name.trim()}>{copy(busy ? 'Saving…' : 'Save')}</button>
    {section.id && (used ? <p className="hint center">{copy('To delete this section, delete or move its dishes first.')}</p> : <button type="button" className="text danger" disabled={busy} onClick={() => sure ? void removeSection() : setSure(true)}>{copy(sure ? 'Tap again to delete' : 'Delete section')}</button>)}
  </form></section>, list); }

  if (view === 'paste') return shell(<section><h1>{copy('Paste your menu')}</h1><label className="hint" style={{ fontWeight: 400 }}>{copy('Copy it from your website, a PDF or a document. We sort the sections, dishes and prices.')}<textarea className="field" rows={foundCount ? 5 : 11} style={{ marginTop: 12 }} placeholder={'Starters\nBurrata, tomato, basil  16\nFried calamari  14'} value={pasted} onChange={event => setPasted(event.target.value)} /></label>
    {!!foundCount && <div className="preview">{found.map((item, index) => <div key={index}><h2>{item.name}</h2>{item.dishes.map((entry, place) => <p key={place}><span>{entry.name}</span><span>{money({ price: entry.price, price_label: entry.priceLabel })}</span></p>)}</div>)}</div>}
    {pasted.trim().length > 20 && !foundCount && <p className="note" role="status">{copy('We could not find dishes with prices. Put each dish and its price on one line.')}</p>}
    {alertBox}<button type="button" className="main" disabled={!foundCount || busy} onClick={() => void addPasted()}>{copy(busy ? 'Adding…' : 'Add to my menu')}{!busy && !!foundCount && ` (${foundCount})`}</button></section>, list);

  if (view === 'design' && menu) return shell(<section style={{ '--border': 'var(--line)', '--text-secondary': 'var(--muted)' } as React.CSSProperties}><h1>{copy('Menu design')}</h1><MenuAppearanceSettings value={menu} onChange={next => setMenu({ ...menu, ...next })} />
    {toggle(!!menu.show_cover, 'Show a cover first', () => setMenu({ ...menu, show_cover: !menu.show_cover }))}{menu.show_cover && <label className="big" style={{ marginTop: 12 }}>{menu.cover_image_url ? <img src={menu.cover_image_url} alt="" /> : <span><IoCameraOutline size={30} aria-hidden /><b>{copy(uploading ? 'Uploading…' : 'Add a photo')}</b></span>}<input type="file" accept="image/jpeg,image/png,image/webp" aria-label={copy('Add a photo')} disabled={uploading} onChange={event => void upload(event, url => setMenu((value: any) => ({ ...value, cover_image_url: url })))} /></label>}
    {alertBox}<button type="button" className="main" disabled={busy || uploading} onClick={() => { const now = menuAppearance(menu); void saveMenu(['show_cover', 'cover_image_url'], { style: now.style, photo_gallery_enabled: now.galleryEnabled }); }}>{copy(busy ? 'Saving…' : 'Save')}</button></section>, () => { void load(true); list(); });

  if (view === 'extras' && menu) { const set = (next: Record<string, unknown>) => setMenu({ ...menu, ...next }), pick = (key: string, label: string) => <label>{copy(label)}<select className="field" value={menu[key] || ''} onChange={event => set({ [key]: event.target.value || null })}><option value="">{copy('None')}</option>{dishes.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>; return shell(<section><h1>{copy('Specials')}</h1>
    <div className="stack">{toggle(!!menu.happy_hour_enabled, 'Happy hour', () => set({ happy_hour_enabled: !menu.happy_hour_enabled }))}{menu.happy_hour_enabled && <div><label>{copy('What is the offer?')}<input className="field" value={menu.happy_hour_text || ''} onChange={event => set({ happy_hour_text: event.target.value })} /></label><label>{copy('When?')}<input className="field" value={menu.happy_hour_times || ''} onChange={event => set({ happy_hour_times: event.target.value })} /></label></div>}
      {toggle(!!menu.promo_banner_enabled, 'Promotion', () => set({ promo_banner_enabled: !menu.promo_banner_enabled }))}{menu.promo_banner_enabled && <label>{copy('What is the offer?')}<input className="field" value={menu.promo_banner_text || ''} onChange={event => set({ promo_banner_text: event.target.value })} /></label>}
      {toggle(!!menu.seasonal_special_enabled, 'Seasonal special', () => set({ seasonal_special_enabled: !menu.seasonal_special_enabled }))}{menu.seasonal_special_enabled && <label>{copy('What is the special?')}<input className="field" value={menu.seasonal_special_text || ''} onChange={event => set({ seasonal_special_text: event.target.value })} /></label>}</div>
    <h2>{copy('On the cover')}</h2>{pick('dish_of_day_id', 'Dish of the day')}{pick('chef_recommendation_id', 'Chef’s pick')}<label>{copy('Short line under your name')}<input className="field" maxLength={160} value={menu.tagline || ''} onChange={event => set({ tagline: event.target.value })} /></label><label>{copy('Welcome message')}<textarea className="field" rows={2} maxLength={500} value={menu.welcome_message || ''} onChange={event => set({ welcome_message: event.target.value })} /></label>
    {alertBox}<button type="button" className="main" disabled={busy} onClick={() => void saveMenu(['happy_hour_enabled', 'happy_hour_text', 'happy_hour_times', 'chef_recommendation_id', 'dish_of_day_id', 'promo_banner_text', 'promo_banner_enabled', 'seasonal_special_text', 'seasonal_special_enabled', 'welcome_message', 'tagline'])}>{copy(busy ? 'Saving…' : 'Save')}</button></section>, () => { void load(true); list(); }); }

  const card = (icon: React.ReactNode, title: string, detail: string, open: () => void) => <button type="button" className="kind" onClick={open}><span className="sq">{icon}</span><span className="tx"><b>{copy(title)}</b><small>{copy(detail)}</small></span><IoChevronForward size={18} aria-hidden /></button>;
  const newSection = () => { setSection({ name: '', description: null, meal_period: null, sort_order: nextOrder(sections) }); go('section'); };
  return shell(<section className={isDark ? 'editor dark' : 'editor'}><p className="kicker">{placeName}</p><h1>{copy(sections.length ? 'Your menu' : 'Add your menu')}</h1>
    {!sections.length ? <div className="stack">{card(<IoClipboardOutline size={22} />, 'Paste your menu', 'Add every dish in one go.', () => go('paste'))}{card(<IoRestaurantOutline size={22} />, 'Add dishes one by one', 'Start with a section, like Starters.', newSection)}</div> : <>
      <div className="stack">{card(<IoColorPaletteOutline size={22} />, 'Menu design', 'Text, photos or both.', () => go('design'))}{card(<IoPricetagOutline size={22} />, 'Specials', 'Happy hour, dish of the day and offers.', () => go('extras'))}{card(<IoClipboardOutline size={22} />, 'Paste more dishes', 'Add every dish in one go.', () => go('paste'))}</div>{alertBox}
      {sections.map(item => <div key={item.id}><div className="head"><h2>{item.name}</h2><button type="button" className="text" aria-label={`${copy('Edit section')}: ${item.name}`} onClick={() => { setSection(item); go('section'); }}>{copy('Edit')}</button></div><div className="dishes">{dishes.filter(row => row.category_id === item.id).map(row => <button key={row.id} type="button" className={row.is_available === false ? 'dishrow off' : 'dishrow'} onClick={() => openDish(row)}>{row.image_url && <img src={row.image_url} alt="" loading="lazy" />}<span className="tx"><b>{row.name}</b>{(row.is_available === false || row.description) && <small>{row.is_available === false ? copy('Sold out') : row.description}</small>}</span><span className="p">{money(row)}</span></button>)}<button type="button" className="dishrow add" onClick={() => openDish(null, item.id)}><IoAdd size={20} aria-hidden />{copy('Add a dish')}</button></div></div>)}
      <button type="button" className="main" onClick={newSection}>{copy('Add a section')}</button></>}</section>, leave);
}
export const getServerSideProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
