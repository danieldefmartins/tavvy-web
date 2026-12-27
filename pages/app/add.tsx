/** Add anything people can review: what it is, where it is, what it is called. Sign-in is only needed at the end. */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoAdd, IoBonfireOutline, IoCalendarOutline, IoCameraOutline, IoCarOutline, IoCardOutline, IoCheckmark, IoChevronForward, IoClose, IoFastFoodOutline, IoHomeOutline, IoLocationOutline, IoNavigateOutline, IoPawOutline, IoStorefrontOutline, IoWaterOutline } from 'react-icons/io5';
import { MdWc } from 'react-icons/md';
import AppLayout from '../../components/AppLayout';
import StepForm from '../../components/StepForm';
import { useAuth } from '../../contexts/AuthContext';
import { ContentSubtype, ContentType, useDrafts } from '../../hooks/useDrafts';
import { useCatalogCopy } from '../../hooks/useCatalogCopy';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { EDITABLE_PLACE_FIELDS, findPlacesAtAddress, PlaceAtAddress, submitEditSuggestion } from '../../lib/addPlaceFlow';
import { BUSINESS_CATEGORIES } from '../../lib/businessCategories';
import { addressAt, FoundAddress, searchAddress } from '../../lib/geoSearch';
import { supabase } from '../../lib/supabaseClient';

type Kind = { id: string; type: ContentType; subtype: ContentSubtype | null; label: string; hint?: string; icon: any };
type Step = 'kind' | 'where' | 'name' | 'done' | 'fix' | 'fixed';
const KINDS: Kind[] = [
  { id: 'place', type: 'business', subtype: 'physical', label: 'A place people visit', hint: 'Restaurant, shop, hotel, park, ride…', icon: IoStorefrontOutline },
  { id: 'service', type: 'business', subtype: 'service', label: 'A business that comes to you', hint: 'Plumber, cleaner, dog walker…', icon: IoHomeOutline },
  { id: 'truck', type: 'business', subtype: 'on_the_go', label: 'A food truck or mobile stand', icon: IoFastFoodOutline },
  { id: 'event', type: 'event', subtype: null, label: 'An event', icon: IoCalendarOutline },
  { id: 'camp', type: 'rv_campground', subtype: 'campground', label: 'An RV park or campground', icon: IoBonfireOutline },
];
const QUICK: Kind[] = [
  { id: 'restroom', label: 'Restroom', icon: MdWc }, { id: 'parking', label: 'Parking', icon: IoCarOutline }, { id: 'atm', label: 'ATM', icon: IoCardOutline },
  { id: 'water_fountain', label: 'Water fountain', icon: IoWaterOutline }, { id: 'pet_relief', label: 'Pet relief area', icon: IoPawOutline }, { id: 'photo_spot', label: 'Photo spot', icon: IoCameraOutline },
].map(item => ({ ...item, type: 'quick_add' as ContentType, subtype: item.id as ContentSubtype }));
const POPULAR: Record<string, string[]> = { place: ['Restaurant', 'Coffee Shop', 'Hotel', 'Park', 'Bar', 'Hair Salon', 'Gym', 'Museum'], service: ['Plumber', 'Electrician', 'Handyman', 'Cleaning Service', 'Landscaping', 'Dog Walker'] };
const EMPTY = { kind: '', address: null as FoundAddress | null, name: '', category: '', start: '', end: '', description: '', phone: '', website: '', email: '', instagram: '', facebook: '', photos: [] as string[] };
type Form = typeof EMPTY;
const DRAFT = '@tavvy_add_form';
const kindOf = (id: string) => [...KINDS, ...QUICK].find(kind => kind.id === id);

export default function AddPlacePage() {
  const copy = useReleaseCopy(), word = useCatalogCopy(), router = useRouter(), { user } = useAuth();
  const universeId = typeof router.query.universeId === 'string' ? router.query.universeId : undefined, universeName = typeof router.query.universeName === 'string' ? router.query.universeName : '';
  const placeType = typeof router.query.placeType === 'string' ? router.query.placeType : undefined;
  const drafts = useDrafts({ ...(universeId ? { universe_id: universeId } : {}), ...(placeType ? { universe_place_type: placeType } : {}) });
  const [step, setStep] = useState<Step>('kind'), [form, setForm] = useState<Form>(EMPTY), [ready, setReady] = useState(false);
  const [text, setText] = useState(''), [found, setFound] = useState<FoundAddress[]>([]), [none, setNone] = useState(false), [locating, setLocating] = useState(false);
  const [here, setHere] = useState<PlaceAtAddress[]>([]), [checking, setChecking] = useState(false);
  const [categoryText, setCategoryText] = useState(''), [uploading, setUploading] = useState(false), [busy, setBusy] = useState(false), [problem, setProblem] = useState('');
  const [fixing, setFixing] = useState<PlaceAtAddress | null>(null), [fixes, setFixes] = useState<Record<string, string>>({}), [fixNote, setFixNote] = useState('');
  const heading = useRef<HTMLHeadingElement>(null), working = useRef(false), first = useRef(true);
  const update = (change: Partial<Form>) => setForm(value => ({ ...value, ...change }));
  const kind = kindOf(form.kind), service = kind?.id === 'service', quick = kind?.type === 'quick_add', needsCategory = kind?.type === 'business' && kind.id !== 'truck' && !placeType;

  // Answers live on this device until the end, so signing in or closing the page never loses them.
  useEffect(() => {
    if (!router.isReady) return;
    let saved: any = null; try { saved = JSON.parse(localStorage.getItem(DRAFT) || 'null'); } catch { /* Start fresh. */ }
    if (saved?.form && (saved.universeId || '') === (universeId || '')) {
      setForm({ ...EMPTY, ...saved.form }); setText(saved.form.address?.label || '');
      if (router.query.continue && kindOf(saved.form.kind) && saved.form.address) setStep('name');
      else if (universeId) setStep('where');
    } else if (universeId) { setForm({ ...EMPTY, kind: 'place' }); setStep('where'); }
    if (!universeId && !router.query.continue && kindOf(String(router.query.kind || '')) && saved?.form?.kind !== router.query.kind) { setForm({ ...EMPTY, kind: String(router.query.kind) }); setStep('where'); }
    setReady(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router.isReady]);
  useEffect(() => {
    if (!ready) return;
    try { if (step === 'done') localStorage.removeItem(DRAFT); else if (form.kind) localStorage.setItem(DRAFT, JSON.stringify({ form, universeId })); } catch { /* A convenience only. */ }
  }, [form, step, ready, universeId]);
  useEffect(() => { if (first.current) { first.current = false; return; } heading.current?.focus(); window.scrollTo({ top: 0 }); }, [step]);
  useEffect(() => {
    if (step !== 'where' || text.trim().length < 3 || text === form.address?.label) { setFound([]); setNone(false); return; }
    const stop = new AbortController(), timer = setTimeout(() => {
      searchAddress(text, stop.signal).then(list => { setFound(list); setNone(!list.length); }).catch(() => { if (!stop.signal.aborted) { setFound([]); setNone(true); } });
    }, 350);
    return () => { clearTimeout(timer); stop.abort(); };
  }, [text, step, form.address]);

  const categories = useMemo(() => {
    const words = categoryText.trim().toLowerCase();
    if (words) { const hit = BUSINESS_CATEGORIES.filter(item => `${item} ${word(item)}`.toLowerCase().includes(words)); return [...hit.filter(item => item.toLowerCase().startsWith(words)), ...hit.filter(item => !item.toLowerCase().startsWith(words))].slice(0, 9); }
    // "Joe's Pizza" already says what it is, so offer that first.
    const name = ` ${form.name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ')} `, guessed = BUSINESS_CATEGORIES.filter(item => item !== 'Other' && name.includes(` ${item.toLowerCase()} `));
    return [...new Set([...guessed, ...(POPULAR[form.kind] || POPULAR.place)])].slice(0, 8);
  }, [categoryText, form.name, form.kind, word]);

  const go = (next: Step) => { setProblem(''); setStep(next); };
  const pickKind = (next: Kind) => { update({ kind: next.id, category: next.id === form.kind ? form.category : '' }); setHere([]); go('where'); };
  const pickAddress = async (address: FoundAddress) => {
    setText(address.label); setFound([]); setNone(false); setHere([]); update({ address });
    // Picking a named spot on the map already answers the next question.
    const named = (known: PlaceAtAddress[]) => { if (address.place && !known.some(item => item.name.toLowerCase() === address.place!.toLowerCase())) setForm(value => ({ ...value, name: value.name || address.place! })); };
    if (kind?.type !== 'business' || service) { if (kind?.type === 'rv_campground') named([]); go('name'); return; }
    setChecking(true);
    const matches = await findPlacesAtAddress({ latitude: address.latitude, longitude: address.longitude, street: address.line1, city: address.city });
    setChecking(false); named(matches); setHere(matches.slice(0, 4)); if (!matches.length) go('name');
  };
  const locate = () => {
    setProblem(''); if (!navigator.geolocation) { setProblem('We could not find where you are. Type the address instead.'); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(async ({ coords }) => { const address = await addressAt(coords.latitude, coords.longitude); setLocating(false); void pickAddress(address); },
      () => { setLocating(false); setProblem('We could not find where you are. Type the address instead.'); }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  };
  const signIn = () => { const query = new URLSearchParams({ ...(universeId ? { universeId, universeName } : {}), ...(placeType ? { placeType } : {}), continue: '1' }); void router.push({ pathname: '/app/login', query: { returnUrl: `/app/add?${query}` } }); };
  const addPhotos = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []).slice(0, 10 - form.photos.length); event.target.value = '';
    if (!files.length || uploading || !user) return;
    setUploading(true); setProblem('');
    try {
      for (const file of files) {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) { setProblem('Use a JPG, PNG or WebP photo under 10 MB.'); continue; }
        const path = `${user.id}/drafts/${crypto.randomUUID()}.${file.type.split('/')[1].replace('jpeg', 'jpg')}`, { error } = await supabase.storage.from('place-photos').upload(path, file, { contentType: file.type });
        if (error) throw error;
        const url = supabase.storage.from('place-photos').getPublicUrl(path).data.publicUrl; setForm(value => ({ ...value, photos: [...value.photos, url] }));
      }
    } catch (failure) { console.error('[add place photo]', failure); setProblem('That photo did not upload. Please try again.'); }
    finally { setUploading(false); }
  };
  const resume = () => {
    const draft = drafts.pendingDraft; if (!draft) return;
    const known = draft.data || {}, subtype = draft.content_subtype || '';
    const id = QUICK.find(item => item.id === subtype)?.id || KINDS.find(item => item.type === draft.content_type && (item.subtype === subtype || item.type !== 'business'))?.id || (subtype === 'service' ? 'service' : subtype === 'on_the_go' ? 'truck' : draft.content_type ? 'place' : '');
    const address = Number.isFinite(draft.latitude as number) && Number.isFinite(draft.longitude as number) ? { line1: draft.address_line1 || '', city: draft.city || '', state: draft.region || '', zip: draft.postal_code || '', country: draft.country || '', label: draft.formatted_address || draft.address_line1 || draft.city || '', latitude: draft.latitude as number, longitude: draft.longitude as number } : null;
    drafts.resumeDraft(draft); setText(address?.label || '');
    setForm({ ...EMPTY, kind: id, address, name: known.name || '', category: BUSINESS_CATEGORIES.find(item => item.toLowerCase() === known.tavvy_category) || '', description: known.description || '', phone: known.phone || '', website: known.website || '', email: known.email || '', instagram: known.instagram || '', facebook: known.facebook || '', photos: (draft.photos || []).filter(url => /^https?:/.test(url)) });
    go(!id ? 'kind' : address ? 'name' : 'where');
  };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); if (!kind || !form.address || working.current || uploading) return;
    if (form.end && form.end <= form.start) { setProblem('The end is before the start.'); return; }
    if (!user) { signIn(); return; }
    working.current = true; setBusy(true); setProblem('');
    try {
      const a = form.address, clean = (value: string) => value.trim() || undefined;
      const website = clean(form.website), location = { latitude: service ? null : a.latitude, longitude: service ? null : a.longitude, address_line1: service ? undefined : clean(a.line1), city: clean(a.city), region: clean(a.state), postal_code: clean(a.zip), country: a.country || 'USA', formatted_address: a.place ? a.label.slice(a.place.length + 2) : a.label };
      if (!drafts.currentDraft && !await drafts.createDraft(location)) throw new Error('draft not saved');
      const saved = await drafts.updateDraft({ ...location, address_line1: location.address_line1 || null, content_type: kind.type, ...(kind.subtype ? { content_subtype: kind.subtype } : {}), photos: form.photos, cover_photo: form.photos[0] || null, status: 'draft_review', current_step: 6,
        data: { name: form.name.trim() || kind.label, description: clean(form.description), tavvy_category: kind.id === 'truck' ? 'food truck' : form.category.toLowerCase() || undefined, phone: clean(form.phone), email: clean(form.email), website: website && !/^https?:\/\//i.test(website) ? `https://${website}` : website, instagram: clean(form.instagram), facebook: clean(form.facebook),
          ...(service ? { has_physical_location: false, service_area: a.label } : {}), ...(kind.type === 'event' ? { start_datetime: new Date(form.start).toISOString(), end_datetime: form.end ? new Date(form.end).toISOString() : undefined } : {}) } }, true);
      if (saved === false) throw new Error('draft not saved');
      const result = await drafts.submitDraft(); if (!result.success) throw new Error(result.error);
      try { localStorage.removeItem(DRAFT); } catch { /* Already published. */ }
      if (result.final_table === 'tavvy_places') {
        const { data } = await supabase.from('places').select('id').eq('source_type', 'user').eq('source_id', result.final_id).maybeSingle();
        if (data?.id) { void router.push(`/app/place/${data.id}?justAdded=true`); return; }
      }
      go('done');
    } catch (failure) { console.error('[add place]', failure); setProblem('It could not be added. Everything you wrote is still here.'); }
    finally { working.current = false; setBusy(false); }
  };
  const sendFix = async (event: React.FormEvent) => {
    event.preventDefault(); if (!fixing) return; if (!user) { signIn(); return; }
    if (!EDITABLE_PLACE_FIELDS.some(({ key }) => (fixes[key] || '').trim() && (fixes[key] || '').trim() !== String(fixing[key] || '').trim())) { setProblem('Change at least one detail first.'); return; }
    setBusy(true); setProblem('');
    try { await submitEditSuggestion({ placeId: fixing.id, userId: user.id, current: fixing, proposed: fixes, reason: fixNote }); try { localStorage.removeItem(DRAFT); } catch { /* Sent already. */ } go('fixed'); }
    catch (failure) { console.error('[suggest changes]', failure); setProblem('Your changes were not sent. Please try again.'); }
    finally { setBusy(false); }
  };
  const back = () => { if (step === 'fix') go('where'); else if (step === 'name') go('where'); else if (step === 'where' && !universeId) go('kind'); else router.back(); };
  const restart = () => { setForm({ ...EMPTY, kind: universeId ? 'place' : '' }); setText(''); setHere([]); setCategoryText(''); go(universeId ? 'where' : 'kind'); };
  const complete = !!form.address && (quick || !!form.name.trim()) && (!needsCategory || !!form.category) && (kind?.type !== 'event' || !!form.start);
  const field = (key: 'phone' | 'website' | 'email' | 'instagram' | 'facebook', label: string, type = 'text') => <label>{copy(label)}<input className="field" type={type} inputMode={key === 'website' ? 'url' : undefined} maxLength={300} value={form[key]} onChange={event => update({ [key]: event.target.value })} /></label>;

  return <><Head><title>{copy('Add a place')} | Tavvy</title></Head><AppLayout hideTabBar>
    <StepForm step={['done', 'fixed'].includes(step) ? 0 : step === 'kind' ? 1 : step === 'name' ? 3 : 2} of={3} onBack={back} onClose={() => void router.push(universeId ? '/app/universes' : '/app')}>
      {step === 'kind' && <section><h1 ref={heading} tabIndex={-1}>{copy('What are you adding?')}</h1>
        {drafts.pendingDraft && !form.kind && <button type="button" className="kind" style={{ marginBottom: 18 }} onClick={resume}><span className="sq"><IoNavigateOutline size={22} aria-hidden /></span><span className="tx"><b>{copy('Finish what you started')}</b><small>{drafts.pendingDraft.data?.name || drafts.pendingDraft.formatted_address || ''}</small></span><IoChevronForward size={18} aria-hidden /></button>}
        {kind && (form.name || form.address) && <button type="button" className="kind" style={{ marginBottom: 18 }} onClick={() => go(form.address ? 'name' : 'where')}><span className="sq"><kind.icon size={22} aria-hidden /></span><span className="tx"><b>{copy('Finish what you started')}</b><small>{form.name || form.address?.label}</small></span><IoChevronForward size={18} aria-hidden /></button>}
        <div className="list">{KINDS.map(item => <button key={item.id} type="button" className="kind" onClick={() => pickKind(item)}><span className="sq"><item.icon size={24} aria-hidden /></span><span className="tx"><b>{copy(item.label)}</b>{item.hint && <small>{copy(item.hint)}</small>}</span><IoChevronForward size={18} aria-hidden /></button>)}</div>
        <h2>{copy('Something quick')}</h2><div className="chips">{QUICK.map(item => <button key={item.id} type="button" className="chip" onClick={() => pickKind(item)}><item.icon size={19} aria-hidden />{copy(item.label)}</button>)}</div>
      </section>}
      {step === 'where' && kind && <section><p className="kicker">{universeName || copy(kind.label)}</p><h1 ref={heading} tabIndex={-1}>{copy('Where is it?')}</h1>
        <input className="field" autoComplete="off" value={text} aria-label={copy(service ? 'City or ZIP code' : 'Street address or place')} placeholder={copy(service ? 'City or ZIP code' : 'Street address or place')} onChange={event => { setText(event.target.value); setHere([]); if (form.address) update({ address: null }); }} />
        {!text && <button type="button" className="row" style={{ marginTop: 10 }} disabled={locating} onClick={locate}><span><IoNavigateOutline size={20} aria-hidden />{copy(locating ? 'Loading…' : 'Use where I am now')}</span></button>}
        {!!found.length && <div className="list tight">{found.map(item => <button key={item.label} type="button" className="row" onClick={() => void pickAddress(item)}><span><IoLocationOutline size={20} aria-hidden style={{ flex: 'none' }} />{item.label}</span></button>)}</div>}
        {none && <p className="hint" role="status">{copy('Nothing found. Try the street and city.')}</p>}{checking && <p className="hint" role="status">{copy('Loading…')}</p>}{!!problem && <p className="note" role="alert">{copy(problem)}</p>}
        {!!here.length && <><h2>{copy('Already on Tavvy here')}</h2><p className="hint" style={{ margin: '0 0 12px' }}>{copy('Is it one of these? Tap to open it.')}</p><div className="list">{here.map(place => <div key={place.id}><button type="button" className="kind" onClick={() => void router.push(`/app/place/${place.id}`)}><span className="sq">{place.cover_image_url ? <img src={place.cover_image_url} alt="" /> : <IoStorefrontOutline size={22} aria-hidden />}</span><span className="tx"><b>{place.name}</b><small>{place.street || place.city}</small></span><IoChevronForward size={18} aria-hidden /></button><button type="button" className="text" onClick={() => { setFixing(place); setFixes(Object.fromEntries(EDITABLE_PLACE_FIELDS.map(({ key }) => [key, String(place[key] || '')]))); setFixNote(''); go('fix'); }}>{copy('Fix details')}</button></div>)}</div></>}
        {form.address && !checking && <button type="button" className="main" onClick={() => go('name')}>{copy(here.length ? 'No, it is a new place' : 'Continue')}</button>}
      </section>}
      {step === 'name' && kind && <section><p className="kicker">{form.address?.label}</p><h1 ref={heading} tabIndex={-1}>{quick ? copy(kind.label) : copy('What is it called?')}</h1><form onSubmit={event => void submit(event)}>
        <input className="field" maxLength={160} required={!quick} value={form.name} aria-label={copy(quick ? 'Name (optional)' : 'What is it called?')} placeholder={copy(quick ? 'Name (optional)' : 'Name')} onChange={event => update({ name: event.target.value })} />
        {kind.type === 'event' && <><label style={{ marginTop: 18 }}>{copy('When does it start?')}<input className="field" type="datetime-local" required value={form.start} onChange={event => update({ start: event.target.value })} /></label><label>{copy('When does it end? (optional)')}<input className="field" type="datetime-local" value={form.end} onChange={event => update({ end: event.target.value })} /></label></>}
        {needsCategory && <><h2 id="category">{copy('What kind of place is it?')}</h2>{form.category ? <button type="button" className="chip on" onClick={() => update({ category: '' })}>{word(form.category)}<IoClose size={18} aria-label={copy('Remove')} /></button> : <><input className="field" autoComplete="off" aria-labelledby="category" placeholder={copy('Pizza, dentist, playground…')} value={categoryText} onChange={event => setCategoryText(event.target.value)} /><div className="chips" style={{ marginTop: 12 }}>{categories.map(item => <button key={item} type="button" className="chip" onClick={() => { update({ category: item }); setCategoryText(''); }}>{word(item)}</button>)}{!categories.length && <button type="button" className="chip" onClick={() => { update({ category: 'Other' }); setCategoryText(''); }}>{copy('Something else')}</button>}</div></>}</>}
        {user && <><h2>{copy('Photos')}</h2><div className="photos">{form.photos.map(url => <div key={url} className="shot"><img src={url} alt="" /><button type="button" aria-label={copy('Remove photo')} onClick={() => update({ photos: form.photos.filter(item => item !== url) })}><IoClose size={22} /></button></div>)}{form.photos.length < 10 && <label className="addshot" aria-busy={uploading}>{uploading ? '…' : <IoAdd size={28} aria-hidden />}<input type="file" accept="image/jpeg,image/png,image/webp" multiple aria-label={copy('Add photos')} disabled={uploading} onChange={event => void addPhotos(event)} /></label>}</div></>}
        <details><summary>{copy('More details (optional)')}</summary><label>{copy('Description')}<textarea className="field" rows={3} maxLength={2000} value={form.description} onChange={event => update({ description: event.target.value })} /></label>{kind.type === 'business' && <>{field('phone', 'Phone', 'tel')}{field('website', 'Website')}{field('email', 'Email', 'email')}{field('instagram', 'Instagram')}{field('facebook', 'Facebook')}</>}</details>
        {!!problem && <p role="alert" className="note">{copy(problem)}</p>}
        <button type="submit" className="main" disabled={!complete || busy || uploading}>{copy(busy ? 'Saving…' : user ? 'Add to Tavvy' : 'Sign in and add it')}</button></form>
      </section>}
      {step === 'fix' && fixing && <section><p className="kicker">{fixing.name}</p><h1 ref={heading} tabIndex={-1}>{copy('Fix details')}</h1><p className="hint" style={{ margin: '-10px 0 18px' }}>{copy('Update what is wrong or missing.')}</p><form onSubmit={event => void sendFix(event)}>
        {EDITABLE_PLACE_FIELDS.map(({ key, label }) => <label key={key}>{copy(label)}<input className="field" maxLength={300} type={key === 'phone' ? 'tel' : 'text'} value={fixes[key] || ''} onChange={event => setFixes(old => ({ ...old, [key]: event.target.value }))} /></label>)}
        <label>{copy('Anything else we should know?')}<textarea className="field" rows={2} maxLength={500} value={fixNote} onChange={event => setFixNote(event.target.value)} /></label>
        {!!problem && <p role="alert" className="note">{copy(problem)}</p>}<button type="submit" className="main" disabled={busy}>{copy(busy ? 'Sending…' : 'Send changes')}</button></form></section>}
      {(step === 'done' || step === 'fixed') && <section className="done"><span className="tick"><IoCheckmark size={34} aria-hidden /></span><h1 ref={heading} tabIndex={-1}>{copy(step === 'done' ? 'It is on Tavvy' : 'Thanks, your changes were sent')}</h1><p>{copy(step === 'done' ? 'Thank you. You just helped the next person who looks for it.' : 'They will show on Tavvy after a quick check.')}</p>{step === 'fixed' && fixing && <button type="button" className="main" onClick={() => void router.push(`/app/place/${fixing.id}`)}>{copy('Open the place')}</button>}<button type="button" className={step === 'done' ? 'main' : 'text'} onClick={restart}>{copy('Add another')}</button></section>}
    </StepForm></AppLayout></>;
}

export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
