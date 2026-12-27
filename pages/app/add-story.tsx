/** Post a story: pick the photo, confirm the place, done. */
import React, { useEffect, useRef, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoAdd, IoCheckmark, IoChevronBack, IoClose, IoImagesOutline, IoLocationOutline } from 'react-icons/io5';
import AppLayout from '../../components/AppLayout';
import StepForm from '../../components/StepForm';
import { useAuth } from '../../contexts/AuthContext';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { findPlacesAtAddress } from '../../lib/addPlaceFlow';
import { getStoryPublishAccess, hasStoryOwnerAccess, publishUploadedStory, StoryKind, StoryLocation, StoryPublishError, storyMediaDetails } from '../../lib/storyPublishing';
import { supabase } from '../../lib/supabaseClient';

type Place = { id: string; name: string; cover_image_url: string | null; detail?: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const toPlace = (row: any): Place => ({ id: row.id, name: row.name, cover_image_url: row.cover_image_url || null, detail: [row.street, row.city].filter(Boolean).join(', ') });
const where = () => new Promise<StoryLocation>((resolve, reject) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude }), reject, { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }) : reject(new Error('unavailable')));

export default function AddStoryPage() {
  const copy = useReleaseCopy(), router = useRouter(), { user, loading: signingIn } = useAuth();
  const one = (key: string) => typeof router.query[key] === 'string' ? router.query[key] as string : '';
  const universeId = one('universeId'), universeName = one('universeName'), fixedId = one('placeId');
  const [place, setPlace] = useState<Place | null>(null), [text, setText] = useState(''), [list, setList] = useState<Place[]>([]), [near, setNear] = useState<Place[]>([]), [inside, setInside] = useState<string[] | null>(null), [none, setNone] = useState(false);
  const [file, setFile] = useState<File | null>(null), [preview, setPreview] = useState(''), [caption, setCaption] = useState(''), [owner, setOwner] = useState(false), [keep, setKeep] = useState(false);
  const [busy, setBusy] = useState(false), [problem, setProblem] = useState(''), [done, setDone] = useState(false);
  const pending = useRef<{ file: File; placeId: string; path: string } | null>(null), working = useRef(false);

  useEffect(() => { if (router.isReady && !signingIn && !user) void router.replace(`/app/login?returnUrl=${encodeURIComponent(router.asPath)}`); }, [router, signingIn, user]);
  useEffect(() => {
    if (!fixedId) return; let active = true; const query = supabase.from('places').select('id, name, cover_image_url, street, city').limit(1);
    void (UUID.test(fixedId) ? query.or(`id.eq.${fixedId},source_id.eq.${fixedId}`) : query.eq('source_id', fixedId)).then(({ data }) => { if (active && data?.[0]) setPlace(toPlace(data[0])); });
    return () => { active = false; };
  }, [fixedId]);
  // Inside a Universe, offer its own places. The person always chooses: a story must never land on a guessed place.
  useEffect(() => {
    if (!universeId || fixedId) return; let active = true;
    void supabase.from('atlas_universe_places').select('place_id').eq('universe_id', universeId).limit(1000).then(({ data }) => { if (active) setInside((data || []).map(row => row.place_id)); });
    return () => { active = false; };
  }, [universeId, fixedId]);
  useEffect(() => {
    if (!router.isReady || fixedId || !user) return; let active = true;
    void where().then(spot => findPlacesAtAddress(spot)).then(rows => { if (active) setNear(rows.map(toPlace)); }).catch(() => {});
    return () => { active = false; };
  }, [router.isReady, fixedId, user]);
  useEffect(() => {
    const words = text.trim(); setNone(false); if (place || (words.length < 2 && !inside)) { setList([]); return; }
    let active = true; const timer = setTimeout(async () => {
      let query = supabase.from('places').select('id, name, cover_image_url, street, city').order('name').limit(8);
      if (inside) query = query.in('id', inside.slice(0, 200)); if (words.length >= 2) query = query.ilike('name', `%${words.replace(/[%_\\]/g, '\\$&')}%`);
      const { data } = await query; if (active) { setList((data || []).map(toPlace)); setNone(words.length >= 2 && !data?.length); }
    }, words ? 350 : 0);
    return () => { active = false; clearTimeout(timer); };
  }, [text, place, inside]);
  useEffect(() => {
    let active = true; setOwner(false); setKeep(false);
    if (place && user) void hasStoryOwnerAccess(supabase, place.id).then(allowed => { if (active) { setOwner(allowed); setKeep(allowed && router.query.storyKind === 'owner_highlight'); } });
    return () => { active = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place?.id, user?.id]);
  useEffect(() => { if (!file) { setPreview(''); return; } const url = URL.createObjectURL(file); setPreview(url); return () => URL.revokeObjectURL(url); }, [file]);

  const media = file ? storyMediaDetails(file.name, file.type) : null;
  const choose = (event: React.ChangeEvent<HTMLInputElement>) => {
    const next = event.target.files?.[0]; event.target.value = ''; if (!next) return; setProblem('');
    if (!storyMediaDetails(next.name, next.type)) { setProblem('Choose a JPEG, PNG, WebP, HEIC, MP4, MOV or WebM file.'); return; }
    if (next.size > 50 * 1024 * 1024) { setProblem('Choose a photo or video smaller than 50 MB.'); return; }
    setFile(next);
  };
  const post = async () => {
    if (!file || !media || !place || !user || working.current) return; working.current = true; setBusy(true); setProblem('');
    const kind: StoryKind = keep ? 'owner_highlight' : 'customer';
    try {
      const location = keep ? null : await where().catch(() => { throw new Error('Allow location access to share a customer story from this place.'); });
      // An uncertain publish is retried with the same upload, so nothing is posted twice.
      let path = pending.current?.file === file && pending.current.placeId === place.id ? pending.current.path : '';
      if (!path) {
        const access = await getStoryPublishAccess(supabase, place.id, kind, location);
        if (file.size > access.max_media_bytes) throw new Error('Choose a photo or video smaller than 50 MB.');
        path = `${user.id}/${place.id}/${crypto.randomUUID()}.${media.extension}`;
        const { error } = await supabase.storage.from('place-stories').upload(path, file, { contentType: media.mime, upsert: false });
        if (error) { try { await supabase.storage.from('place-stories').remove([path]); } catch { /* Nothing was published. */ } throw new Error('The upload did not finish. Check your connection and try again.'); }
        pending.current = { file, placeId: place.id, path };
      }
      await publishUploadedStory(supabase, { placeId: place.id, mediaPath: path, mediaType: media.type, kind, caption, location, universeId: universeId || null });
      pending.current = null; setDone(true); window.scrollTo({ top: 0 });
    } catch (failure) { if (failure instanceof StoryPublishError && !failure.keepUpload) pending.current = null; console.error('[story]', failure); setProblem(failure instanceof Error ? failure.message : 'We could not finish this story request. Check your connection and try again.'); }
    finally { working.current = false; setBusy(false); }
  };
  const row = (item: Place) => <button key={item.id} type="button" className="kind" onClick={() => { setPlace(item); setText(''); }}><span className="sq">{item.cover_image_url ? <img src={item.cover_image_url} alt="" /> : <IoLocationOutline size={22} aria-hidden />}</span><span className="tx"><b>{item.name}</b>{item.detail && <small>{item.detail}</small>}</span></button>;
  const suggestions = near.filter(item => !inside || inside.includes(item.id)).slice(0, 4);

  return <AppLayout hideTabBar><Head><title>{copy('Add a story')} | Tavvy</title></Head><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}>
    {done && place ? <section className="done"><span className="tick"><IoCheckmark size={34} aria-hidden /></span><h1>{copy('Your story is live')}</h1><p>{copy(keep ? 'People can see it until you remove it.' : 'People can see it for 72 hours.')}</p><button type="button" className="main" onClick={() => void router.push(`/app/place/${place.id}`)}>{copy('Open the place')}</button></section> : <>
      <header><button type="button" className="round" aria-label={copy('Back')} onClick={() => router.back()}><IoChevronBack size={22} /></button></header>
      <section>{universeName && <p className="kicker">{universeName}</p>}<h1 style={{ marginBottom: 8 }}>{copy('Add a story')}</h1><p className="kicker" style={{ marginBottom: 18 }}>{copy(keep ? 'It stays until you remove it.' : 'Post it while you are there. People see it for 72 hours.')}</p>
        <label className={file ? 'media has' : 'media'}>{file && preview ? media?.type === 'video' ? <video src={preview} muted playsInline autoPlay loop /> : <img src={preview} alt="" /> : <span><IoImagesOutline size={34} aria-hidden /><b>{copy('Add a photo or video')}</b></span>}{file && <em>{copy('Change photo or video')}</em>}<input type="file" accept="image/jpeg,image/png,image/webp,image/heic,video/mp4,video/quicktime,video/webm" aria-label={copy(file ? 'Change photo or video' : 'Add a photo or video')} disabled={busy} onChange={choose} /></label>
        {place ? <div className="kind" style={{ cursor: 'default', marginTop: 14 }}><span className="sq">{place.cover_image_url ? <img src={place.cover_image_url} alt="" /> : <IoLocationOutline size={22} aria-hidden />}</span><span className="tx"><b>{place.name}</b>{place.detail && <small>{place.detail}</small>}</span>{!fixedId && <button type="button" className="round" aria-label={copy('Change')} disabled={busy} onClick={() => setPlace(null)}><IoClose size={20} /></button>}</div>
          : <><h2 id="which">{copy('Which place is it?')}</h2><input className="field" type="search" autoComplete="off" aria-labelledby="which" placeholder={copy('Search a place by name')} value={text} onChange={event => setText(event.target.value)} />
            {!text && !!suggestions.length && <><h2>{copy('Places near you')}</h2><div className="list">{suggestions.map(row)}</div></>}{!!list.length && <div className="list tight">{list.map(row)}</div>}
            {none && <p className="hint" role="status">{copy('No place found with that name.')} <button type="button" className="text" onClick={() => void router.push('/app/add')}><IoAdd size={16} aria-hidden /> {copy('Add a place')}</button></p>}</>}
        <label style={{ marginTop: 18 }}>{copy('Say something (optional)')}<textarea className="field" rows={2} maxLength={500} value={caption} onChange={event => setCaption(event.target.value)} /></label>
        {owner && <button type="button" role="switch" aria-checked={keep} className="switch" onClick={() => setKeep(!keep)}><span><b>{copy('Keep it on the page')}</b><small>{copy(keep ? 'It stays until you remove it.' : 'Off: it disappears after 72 hours.')}</small></span><i className={keep ? 'on' : ''} /></button>}
        {!!problem && <p className="note" role="alert">{copy(problem)}</p>}
        <button type="button" className="main" disabled={!file || !place || busy} onClick={() => void post()}>{copy(busy ? 'Posting…' : 'Post story')}</button>
      </section></>}
    <style jsx global>{`.ask .media{position:relative;display:grid;place-items:center;height:240px;border-radius:26px;overflow:hidden;background:var(--panel);color:var(--link);cursor:pointer;margin:0}.ask .media.has{height:min(56vh,480px);background:#000}.ask .media span{display:grid;justify-items:center;gap:10px;font-size:17px}.ask .media img,.ask .media video{width:100%;height:100%;object-fit:contain}.ask .media em{position:absolute;bottom:14px;font-style:normal;font-size:15px;background:rgba(0,0,0,.62);color:#fff;padding:9px 16px;border-radius:20px}.ask .media input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}.ask .media:focus-within{outline:3px solid var(--link);outline-offset:3px}`}</style>
  </StepForm></AppLayout>;
}
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
