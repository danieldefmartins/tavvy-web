/** Edit profile: a photo, a name, a few words. Everything else is optional and typed the way people know it. */
import React, { useCallback, useEffect, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoCameraOutline, IoChevronBack, IoLocationOutline, IoPersonOutline } from 'react-icons/io5';
import AppLayout from '../../../components/AppLayout';
import StepForm from '../../../components/StepForm';
import { useAuth } from '../../../contexts/AuthContext';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
import { searchAddress } from '../../../lib/geoSearch';
import { PROFILE_SOCIALS, socialHandle, socialUrl } from '../../../lib/profileSocials';
import { supabase } from '../../../lib/supabaseClient';

type Area = { city: string; state: string; country: string; zip_code: string };
const NO_AREA: Area = { city: '', state: '', country: '', zip_code: '' };
const areaLabel = (area: Area) => [area.city, area.state, area.country].filter(Boolean).join(', ');

export default function EditProfileScreen() {
  const copy = useReleaseCopy(), router = useRouter(), auth = useAuth(), user = auth.user;
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading'), [busy, setBusy] = useState(false), [uploading, setUploading] = useState(false), [problem, setProblem] = useState(''), [saved, setSaved] = useState(false);
  const [form, setForm] = useState({ display_name: '', username: '', bio: '', avatar_url: '' }), [socials, setSocials] = useState<Record<string, string>>({});
  const [area, setArea] = useState<Area>(NO_AREA), [areaText, setAreaText] = useState(''), [areas, setAreas] = useState<Area[]>([]);
  const update = (change: Partial<typeof form>) => { setSaved(false); setForm(value => ({ ...value, ...change })); };
  const load = useCallback(async () => {
    if (!user) return; setState('loading');
    const { data, error } = await supabase.from('profiles').select('display_name, username, bio, avatar_url, city, state, country, zip_code, instagram_url, tiktok_url, youtube_url, twitter_url').eq('user_id', user.id).maybeSingle();
    // Never show empty boxes after a failed load: saving them would erase the real profile.
    if (error) { console.error('[profile]', error); setState('failed'); return; }
    const known = (user.user_metadata || {}) as Record<string, string>;
    setForm({ display_name: data?.display_name || known.full_name || known.display_name || '', username: data?.username || '', bio: data?.bio || '', avatar_url: data?.avatar_url || known.avatar_url || '' });
    const place = { city: data?.city || '', state: data?.state || '', country: data?.country || '', zip_code: data?.zip_code || '' }; setArea(place); setAreaText(areaLabel(place));
    setSocials(Object.fromEntries(PROFILE_SOCIALS.map(item => [item.key, socialHandle(item, (data as any)?.[item.key])]))); setState('ready');
  }, [user]);
  useEffect(() => { if (auth.loading) return; if (!user) { void router.replace('/app/login?returnUrl=/app/profile/edit'); return; } void load();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.loading, user?.id]);
  useEffect(() => {
    if (areaText.trim().length < 3 || areaText === areaLabel(area)) { setAreas([]); return; }
    const stop = new AbortController(), timer = setTimeout(() => { searchAddress(areaText, stop.signal).then(list => { const found = new Map<string, Area>(); for (const item of list) { const next = { city: item.city, state: item.state, country: item.country, zip_code: item.zip }; if (next.city && !found.has(areaLabel(next))) found.set(areaLabel(next), next); } setAreas([...found.values()].slice(0, 4)); }).catch(() => {}); }, 350);
    return () => { clearTimeout(timer); stop.abort(); };
  }, [areaText, area]);
  const photo = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; event.target.value = ''; if (!file || !user || uploading) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) { setProblem('Use a JPG, PNG or WebP photo under 10 MB.'); return; }
    setUploading(true); setProblem('');
    try { const path = `${user.id}/avatar-${Date.now()}.${file.type.split('/')[1]}`, { error } = await supabase.storage.from('avatars').upload(path, file, { contentType: file.type }); if (error) throw error; update({ avatar_url: supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl }); }
    catch (failure) { console.error('[profile photo]', failure); setProblem('That photo did not upload. Please try again.'); }
    finally { setUploading(false); }
  };
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); if (!user || busy) return;
    const links: Record<string, string | null> = {};
    for (const item of PROFILE_SOCIALS) { const url = socialUrl(item, socials[item.key] || ''); if (url === undefined) { setProblem(`${item.label}: ${copy('Name or username')}`); return; } links[item.key] = url; }
    setBusy(true); setProblem('');
    const place = areaText.trim() ? area : NO_AREA;
    const { error } = await supabase.from('profiles').upsert({ user_id: user.id, display_name: form.display_name.trim(), username: form.username.trim() || null, bio: form.bio.trim(), avatar_url: form.avatar_url || null, ...place, ...links, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
    setBusy(false);
    if (error) { console.error('[profile save]', error); setProblem(error.code === '23505' ? 'That username is taken. Try another one.' : 'Your profile was not saved. Please try again.'); return; }
    setAreaText(areaLabel(place)); setSaved(true);
  };
  const leaveArea = () => setTimeout(() => { setAreas([]); setAreaText(text => text.trim() ? areaLabel(area) : ''); }, 200);

  return <AppLayout hideTabBar><Head><title>{copy('Edit profile')} | Tavvy</title></Head><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}>
    <header><button type="button" className="round" aria-label={copy('Back')} onClick={() => void router.push('/app/profile')}><IoChevronBack size={22} /></button></header>
    <section><h1>{copy('Edit profile')}</h1>
      {state === 'loading' && <p className="hint" role="status">{copy('Loading…')}</p>}
      {state === 'failed' && <div className="note" role="alert">{copy('Your profile could not load.')} <button type="button" className="text" onClick={() => void load()}>{copy('Try again')}</button></div>}
      {state === 'ready' && <form onSubmit={event => void save(event)}>
        <label className="face" aria-busy={uploading}><span>{form.avatar_url ? <img src={form.avatar_url} alt="" /> : <IoPersonOutline size={40} aria-hidden />}</span><b><IoCameraOutline size={19} aria-hidden /> {copy(uploading ? 'Uploading…' : 'Change photo')}</b><input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => void photo(event)} /></label>
        <label>{copy('Your name')}<input className="field" autoComplete="name" required maxLength={80} value={form.display_name} onChange={event => update({ display_name: event.target.value })} /></label>
        <label>{copy('Username')}<input className="field" autoCapitalize="none" autoComplete="username" maxLength={30} value={form.username} onChange={event => update({ username: event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') })} /></label>
        <label>{copy('About you')}<textarea className="field" rows={3} maxLength={300} value={form.bio} onChange={event => update({ bio: event.target.value })} /></label>
        <label>{copy('Where you live')}<input className="field" autoComplete="off" placeholder={copy('City or ZIP code')} value={areaText} onBlur={leaveArea} onChange={event => { setSaved(false); setAreaText(event.target.value); }} /></label>
        {!!areas.length && <div className="list tight" style={{ marginTop: -7 }}>{areas.map(item => <button key={areaLabel(item)} type="button" className="row" onMouseDown={event => event.preventDefault()} onClick={() => { setArea(item); setAreaText(areaLabel(item)); setAreas([]); }}><span><IoLocationOutline size={19} aria-hidden />{areaLabel(item)}</span></button>)}</div>}
        <details open={Object.values(socials).some(Boolean)}><summary>{copy('Your social accounts')}</summary>{PROFILE_SOCIALS.map(item => <label key={item.key}>{item.label}<input className="field" dir="ltr" autoCapitalize="none" autoComplete="off" placeholder="@" value={socials[item.key] || ''} onChange={event => { setSaved(false); setSocials(value => ({ ...value, [item.key]: event.target.value })); }} /></label>)}</details>
        {!!problem && <p className="note" role="alert">{copy(problem)}</p>}
        <button type="submit" className="main" disabled={busy || uploading || !form.display_name.trim()}>{copy(busy ? 'Saving…' : saved ? 'Saved' : 'Save')}</button><span role="status" className="sr">{saved ? copy('Saved') : ''}</span>
      </form>}
    </section><style jsx global>{`.ask .face{position:relative;display:flex;flex-direction:column;align-items:center;gap:10px;margin:0 auto 24px;width:max-content;cursor:pointer}.ask .face>span{width:104px;height:104px;border-radius:50%;overflow:hidden;background:var(--tint);color:var(--link);display:grid;place-items:center}.ask .face img{width:100%;height:100%;object-fit:cover}.ask .face b{display:flex;align-items:center;gap:7px;color:var(--link);font-size:16px}.ask .face input{position:absolute;inset:0;opacity:0;cursor:pointer}.ask .face:focus-within{outline:3px solid var(--link);outline-offset:6px;border-radius:20px}.ask .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}`}</style>
  </StepForm></AppLayout>;
}
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
