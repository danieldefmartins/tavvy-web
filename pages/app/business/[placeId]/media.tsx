/** The owner's own photos, stories and highlights (groups of stories). */
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoCameraOutline } from 'react-icons/io5';
import { useEffect, useRef, useState } from 'react';
import RestaurantOwnerLayout from '../../../../components/RestaurantOwnerLayout';
import { useAuth } from '../../../../contexts/AuthContext';
import { useReleaseCopy } from '../../../../hooks/useReleaseCopy';
import { supabase } from '../../../../lib/supabaseClient';
import { isPlaceId } from '../../../../lib/restaurantOwner';
import { getOwnerMedia, OwnerHighlight, OwnerMediaPage, OwnerStory, publishOwnerPhoto, removeOwnerPhoto, removeOwnerStory, setOwnerCover } from '../../../../lib/restaurantOwnerMedia';
import { deleteOwnerHighlight, saveOwnerHighlight, StoryPublishError, storyMediaDetails } from '../../../../lib/storyPublishing';

type MediaTab = 'photos' | 'stories' | 'highlights';
const merge = <T extends { id: string }>(old: T[], incoming: T[]) => Array.from(new Map([...old, ...incoming].map(item => [item.id, item])).values());
export default function RestaurantMediaPage() {
  const copy = useReleaseCopy(), router = useRouter(), { user, loading: authLoading } = useAuth();
  const placeId = typeof router.query.placeId === 'string' ? router.query.placeId : '';
  const [media, setMedia] = useState<OwnerMediaPage | null>(null), [loading, setLoading] = useState(true), [busy, setBusy] = useState(false);
  const [error, setError] = useState(''), [message, setMessage] = useState(''), [tab, setTab] = useState<MediaTab>('photos');
  const [file, setFile] = useState<File | null>(null), [caption, setCaption] = useState('');
  const [picked, setPicked] = useState('');
  useEffect(() => { if (!file) { setPicked(''); return; } const url = URL.createObjectURL(file); setPicked(url); return () => URL.revokeObjectURL(url); }, [file]);
  const fileInput = useRef<HTMLInputElement>(null), pendingUpload = useRef<{ file: File; path: string } | null>(null);
  const [editing, setEditing] = useState<OwnerHighlight | 'new' | null>(null), [title, setTitle] = useState(''), [selectedStories, setSelectedStories] = useState<string[]>([]);
  const load = async (append = false) => {
    setLoading(true);
    try {
      const result = await getOwnerMedia(supabase, placeId, append && media ? media.nextOffset : 0);
      setMedia(previous => append && previous ? { ...result, photos: merge(previous.photos, result.photos), stories: merge(previous.stories, result.stories), highlights: merge(previous.highlights, result.highlights) } : result);
      setError('');
    } catch (failure) { setError((failure as Error).message); }
    finally { setLoading(false); }
  };
  useEffect(() => {
    setMedia(null);
    if (user && isPlaceId(placeId)) void load();
    else if (!authLoading) setLoading(false);
  }, [user?.id, placeId, authLoading]);
  const run = async (action: () => Promise<void>, success: string) => {
    setBusy(true); setError(''); setMessage('');
    try { await action(); await load(); setMessage(success); }
    catch (failure) { setError((failure as Error).message); }
    finally { setBusy(false); }
  };
  const upload = async (event: React.FormEvent) => {
    event.preventDefault(); if (!file || !user || !media) return;
    await run(async () => {
      const details = storyMediaDetails(file.name, file.type);
      if (!details || details.type !== 'image') throw new Error('Choose a JPEG, PNG, WebP or HEIC photo.');
      if (file.size > media.maxPhotoBytes) throw new Error('Choose a photo smaller than 10 MB.');
      let path = pendingUpload.current?.file === file ? pendingUpload.current.path : '';
      if (!path) {
        path = `${user.id}/${placeId}/${crypto.randomUUID()}.${details.extension}`;
        const { error: uploadError } = await supabase.storage.from('place-photos').upload(path, file, { contentType: details.mime, upsert: false });
        if (uploadError) {
          try { await supabase.storage.from('place-photos').remove([path]); } catch {}
          throw new Error('The photo upload did not finish. Please try again.');
        }
        pendingUpload.current = { file, path };
      }
      try { await publishOwnerPhoto(supabase, placeId, path, caption); }
      catch (failure) { if (failure instanceof StoryPublishError && !failure.keepUpload) pendingUpload.current = null; throw failure; }
      pendingUpload.current = null; setFile(null); setCaption(''); if (fileInput.current) fileInput.current.value = '';
    }, 'Photo added to your restaurant.');
  };
  const startHighlight = (highlight: OwnerHighlight | 'new') => {
    setEditing(highlight); setTitle(highlight === 'new' ? '' : highlight.title);
    setSelectedStories(highlight === 'new' ? [] : highlight.stories.map(story => story.id));
  };
  const saveHighlight = async (event: React.FormEvent) => {
    event.preventDefault(); if (!editing) return;
    await run(async () => {
      await saveOwnerHighlight(supabase, placeId, title, selectedStories, editing === 'new' ? undefined : editing.id, editing === 'new' ? true : editing.is_active);
      setEditing(null);
    }, 'Highlight saved.');
  };
  const storyChoices = merge(media?.stories.filter(story => story.story_kind === 'owner_highlight') || [], editing && editing !== 'new' ? editing.stories : []);
  const preview = (story: OwnerStory) => story.media_type === 'video'
    ? <video src={story.media_url} controls preload="metadata" playsInline aria-label={story.caption || copy('Restaurant story')} />
    : <img src={story.media_url} alt={story.caption || copy('Restaurant story')} loading="lazy" />;
  const addStoryHref = `/app/add-story?placeId=${placeId}&placeName=${encodeURIComponent(media?.place.name || '')}&storyKind=owner_highlight`;
  const chip = (label: string, action: () => void, disabled = busy) => <button type="button" className="chip" disabled={disabled} onClick={action}>{label}</button>;
  return <RestaurantOwnerLayout title={copy('Photos & stories')} back={`/app/business/${placeId}`} wide>
    <h1>{copy('Photos & stories')}</h1>{media && <p className="lead">{media.place.name}</p>}
    {authLoading || (loading && !media) ? <p className="hint" role="status">{copy('Loading your media…')}</p> : !user ? <><p className="lead">{copy('Sign in to change your photos and stories.')}</p><Link className="main slim" href={`/app/login?returnUrl=${encodeURIComponent(router.asPath)}`}>{copy('Sign in')}</Link></>
    : !media ? <><p className="note" role="alert">{copy(error || 'Your photos could not load.')}</p><button type="button" className="main slim" onClick={() => void load()}>{copy('Try again')}</button><Link className="text skip" href={`/app/business/${placeId}`}>{copy('Your restaurant')}</Link></> : <>
      <div className="chips" role="tablist" aria-label={copy('Photos & stories')}>
        {([['photos', 'Photos'], ['stories', 'Stories'], ['highlights', 'Highlights']] as [MediaTab, string][]).map(([key, label]) => <button key={key} type="button" role="tab" aria-selected={tab === key} aria-controls={`media-${key}`} id={`tab-${key}`} className={tab === key ? 'chip on' : 'chip'} onClick={() => { setTab(key); setEditing(null); setMessage(''); setError(''); }}>{copy(label)}</button>)}
      </div>
      {error && <p className="note" role="alert">{copy(error)}</p>}{message && <p className="note" role="status">{copy(message)}</p>}
      {tab === 'photos' && <div id="media-photos" role="tabpanel" aria-labelledby="tab-photos">
        <form onSubmit={upload} className="slim"><label className="pick" htmlFor="owner-photo">{picked ? <img src={picked} alt="" /> : <span><IoCameraOutline size={28} aria-hidden /><b>{copy('Add a photo')}</b></span>}<input ref={fileInput} id="owner-photo" type="file" accept="image/jpeg,image/png,image/webp,image/heic" disabled={busy} onChange={event => { setFile(event.target.files?.[0] || null); setMessage(''); }} /></label>
          {file ? <><label htmlFor="photo-caption">{copy('What is in the photo? (optional)')}<input className="field" id="photo-caption" value={caption} maxLength={500} disabled={busy} onChange={event => setCaption(event.target.value)} /></label><button type="submit" className="main" style={{ marginTop: 0 }} disabled={busy}>{copy(busy ? 'Saving…' : 'Upload photo')}</button></> : <p className="hint">{copy('Food, the room, your team. Choose one as your cover.')}</p>}</form>
        {!media.photos.length ? <p className="note slim">{copy('No photos uploaded yet.')}</p> : <div className="media-grid">{media.photos.map(photo => { const cover = photo.url === media.place.cover_image_url; return <article className="media-card" key={photo.id}><img src={photo.url} alt={photo.caption || media.place.name} loading="lazy" />{photo.caption && <p>{photo.caption}</p>}<div className="chips">{chip(copy(cover ? 'Current cover' : 'Use as cover'), () => void run(() => setOwnerCover(supabase, placeId, photo.id), 'Cover photo updated.'), busy || cover)}{chip(copy('Remove'), () => { if (window.confirm(copy('Remove this photo?'))) void run(() => removeOwnerPhoto(supabase, placeId, photo.id), 'Photo removed.'); })}</div></article>; })}</div>}
      </div>}
      {tab === 'stories' && <div id="media-stories" role="tabpanel" aria-labelledby="tab-stories"><p className="hint slim">{copy('Stories from your restaurant stay until you remove them.')}</p><Link className="main slim" href={addStoryHref}>{copy('Add a story')}</Link>
        {!media.stories.length ? <p className="note slim">{copy('No stories published yet.')}</p> : <div className="media-grid">{media.stories.map(story => <article className="media-card" key={story.id}>{preview(story)}{story.caption && <p>{story.caption}</p>}<p className="soft-text">{copy(story.story_kind === 'owner_highlight' ? 'From the restaurant' : 'Your guest story')}{story.story_kind === 'customer' && story.expires_at && Date.parse(story.expires_at) < Date.now() ? ` · ${copy('Expired')}` : ''}</p><div className="chips">{chip(copy('Remove'), () => { if (window.confirm(copy('Remove this story?'))) void run(() => removeOwnerStory(supabase, story), 'Your story was removed.'); })}</div></article>)}</div>}</div>}
      {tab === 'highlights' && <div id="media-highlights" role="tabpanel" aria-labelledby="tab-highlights">{!editing ? <><p className="hint slim">{copy('Put stories together, like Food, Our space or Meet the team.')}</p><button type="button" className="main slim" onClick={() => startHighlight('new')}>{copy('Create highlight')}</button>
        {!media.highlights.length ? <p className="note slim">{copy('No highlight collections yet.')}</p> : <div className="media-grid">{media.highlights.map(highlight => <article className="media-card" key={highlight.id}>{highlight.stories[0] && preview(highlight.stories[0])}<h2>{highlight.title}</h2>{!highlight.is_active && <p className="soft-text">{copy('Hidden')}</p>}<div className="chips">{chip(copy('Edit'), () => startHighlight(highlight))}{chip(copy(highlight.is_active ? 'Hide' : 'Show'), () => void run(async () => { await saveOwnerHighlight(supabase, placeId, highlight.title, undefined, highlight.id, !highlight.is_active); }, highlight.is_active ? 'Highlight hidden.' : 'Highlight is visible.'))}{chip(copy('Remove'), () => { if (window.confirm(copy('Remove this highlight? Its stories stay.'))) void run(() => deleteOwnerHighlight(supabase, highlight.id), 'Highlight removed.'); })}</div></article>)}</div>}</>
        : <form onSubmit={saveHighlight} style={{ marginTop: 18 }}><label className="slim" htmlFor="highlight-title">{copy('Name')}<input className="field" id="highlight-title" value={title} maxLength={80} required disabled={busy} onChange={event => setTitle(event.target.value)} placeholder={copy('Example: Our food')} /></label>
          {!storyChoices.length ? <p className="note slim"><Link className="text" href={addStoryHref}>{copy('Publish a restaurant story first')}</Link></p> : <><p className="hint slim">{copy('Choose up to 30 stories, in the order you want.')}</p><div className="media-grid">{storyChoices.map(story => <div className="media-card" key={story.id}>{preview(story)}<label className="tickbox"><input type="checkbox" checked={selectedStories.includes(story.id)} disabled={busy || (!selectedStories.includes(story.id) && selectedStories.length >= 30)} onChange={() => setSelectedStories(previous => previous.includes(story.id) ? previous.filter(id => id !== story.id) : [...previous, story.id])} />{selectedStories.includes(story.id) ? `${selectedStories.indexOf(story.id) + 1}. ` : ''}{story.caption || copy('Restaurant story')}</label></div>)}</div></>}
          <button type="submit" className="main slim" disabled={busy || !title.trim()}>{copy(busy ? 'Saving…' : 'Save highlight')}</button><button type="button" className="text skip" disabled={busy} onClick={() => setEditing(null)}>{copy('Cancel')}</button></form>}</div>}
      {media.hasMore && <button type="button" className="main soft slim" disabled={loading || busy} onClick={() => void load(true)}>{copy(loading ? 'Loading…' : 'Show more')}</button>}
    </>}
    <style jsx global>{`.ask .own .slim{display:block;max-width:600px;width:100%}.ask .own a.main.slim{display:flex}.ask .own form.slim{margin-top:18px}.ask .own p.slim{margin-top:18px}.ask .own .pick{position:relative;display:grid;place-items:center;height:200px;border-radius:22px;overflow:hidden;background:var(--panel);color:var(--link);cursor:pointer}.ask .own .pick span{display:grid;justify-items:center;gap:8px;font-size:16px}.ask .own .pick img{width:100%;height:100%;object-fit:cover}.ask .own .pick input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}.ask .own .pick:focus-within{outline:3px solid var(--link);outline-offset:2px}
.ask .own .media-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,280px),1fr));gap:14px;margin:22px 0}.ask .own .media-card{min-width:0;background:var(--panel);border-radius:20px;padding:12px}.ask .own .media-card img,.ask .own .media-card video{display:block;width:100%;height:190px;object-fit:cover;border-radius:14px;background:var(--tint)}.ask .own .media-card p,.ask .own .media-card h2{margin:10px 4px 0;font-size:16px;line-height:1.4;overflow-wrap:anywhere}.ask .own .media-card .chips{margin-top:12px}.ask .own .media-card .chip{background:var(--bg)}.ask .own .media-card .chip:disabled{opacity:.55;cursor:default}.ask .own .media-card label.tickbox{margin:12px 4px 4px}`}</style>
  </RestaurantOwnerLayout>;
}
export const getServerSideProps = async ({ locale }: { locale?: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
