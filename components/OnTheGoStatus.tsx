/** Where a food truck or mobile service is now, and where it will be next. Shown on its place page. */
import { useRouter } from 'next/router';
import { useReleaseCopy } from '../hooks/useReleaseCopy';
import { useOnTheGoDetails } from '../lib/useOnTheGoDetails';
import { safeBusinessUrl, validCoordinates } from '../lib/onthego';
import { clockWords, stopWords } from '../lib/onthegoWords';
import type { MobilePlaceDetails } from '../lib/onthegoDetails';

/** Can be placed on any place page; null means it does not move around. */
export default function OnTheGoStatus({ canonicalPlaceId, tavvyPlaceId }: { canonicalPlaceId?: string; tavvyPlaceId?: string }) {
  const copy = useReleaseCopy(), state = useOnTheGoDetails({ canonicalPlaceId, tavvyPlaceId });
  if (state.loading || (!state.data && !state.error)) return null;
  return <section aria-label={copy('Where they are')}>
    {state.error && <p role="alert">{copy('We could not load this. Check your internet and try again.')} <button type="button" onClick={state.retry}>{copy('Try again')}</button></p>}
    {state.data && <OnTheGoStatusContent data={state.data} loadMore={state.loadMore} />}
  </section>;
}
const SOCIAL: [string, string][] = [['website', 'Website'], ['instagram', 'Instagram'], ['facebook', 'Facebook'], ['twitter', 'X'], ['tiktok', 'TikTok']];
export function OnTheGoStatusContent({ data, loadMore }: { data: MobilePlaceDetails; loadMore?: () => void }) {
  const { locale } = useRouter(), copy = useReleaseCopy(), { place, live, events } = data;
  const directions = (lat: number, lng: number) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`, phone = safeBusinessUrl(place.phone, 'phone');
  const links = SOCIAL.map(([key, label]) => [label, safeBusinessUrl(place[key as keyof typeof place] as string)] as const).filter(([, url]) => url);
  const specials = (live?.specials || []).filter(item => !item.valid_until || Date.parse(item.valid_until) > Date.now());
  return <div className="mobile-status">
    {live ? <><p className="on"><i aria-hidden="true" />{copy('Here until {{time}}').replace('{{time}}', clockWords(live.scheduled_end_at, locale))}</p><p className="big">{live.session_address || live.location_label}</p>{live.today_note && <p>{live.today_note}</p>}</>
      : <><p className="big">{copy('Not out right now')}</p>{!events.length && <p>{copy('This business moves around. Its next stops will show here.')}</p>}</>}
    {(live || phone) && <div className="do">{live && <a href={directions(live.session_lat, live.session_lng)} target="_blank" rel="noopener noreferrer">{copy('Directions')}</a>}{phone && <a href={phone}>{copy('Call')}</a>}</div>}
    {specials.length > 0 && <><h3>{copy('Specials today')}</h3>{specials.map(item => <article key={item.id}><strong>{item.title}</strong>{item.description && <p>{item.description}</p>}</article>)}</>}
    {!!live?.items?.length && <><h3>{copy('What they have today')}</h3>{live.items.map(item => <article key={item.id}><strong>{item.name}</strong>{item.description && <p>{item.description}</p>}</article>)}</>}
    {events.length > 0 && <><h3>{copy('Coming stops')}</h3>{events.map(event => <article key={event.id}><strong>{event.event_title || event.location_name}</strong><p>{stopWords(event.scheduled_start, event.scheduled_end, copy, locale)}</p>{event.location_address && <p>{event.location_address}</p>}{event.event_description && <p>{event.event_description}</p>}{validCoordinates(event.latitude, event.longitude) && <a href={directions(event.latitude, event.longitude)} target="_blank" rel="noopener noreferrer">{copy('Directions')}</a>}</article>)}
      {data.has_more && loadMore && <button type="button" onClick={loadMore}>{copy('Show more')}</button>}</>}
    {place.service_area && <p className="line"><b>{copy('Service area')}</b> {place.service_area}</p>}
    {place.hours_display && <p className="line"><b>{copy('Usual hours')}</b> {place.hours_display}</p>}
    {links.length > 0 && <div className="links">{links.map(([label, url]) => <a key={label} href={url!} target="_blank" rel="noopener noreferrer">{copy(label)}</a>)}</div>}
    <style jsx>{`
.mobile-status{background:var(--surface,var(--panel,#f6f4f8));color:var(--text,#202124);border-radius:20px;padding:18px;margin:16px 0}
.mobile-status p{font-size:16px;line-height:1.45;margin:4px 0;color:var(--text-secondary,var(--muted,#596170))}
.mobile-status .big{font-size:18px;font-weight:600;color:inherit}
.mobile-status .on{display:flex;align-items:center;gap:9px;font-size:17px;font-weight:700;color:var(--live,#0b6b57)}
.mobile-status .on i{width:10px;height:10px;border-radius:50%;background:currentColor}
.mobile-status .line{margin-top:12px}.mobile-status .line b{color:var(--text,#202124)}
h3{font-size:17px;margin:20px 0 4px}article{padding:10px 0}article strong{font-size:17px}
a{color:var(--link,#6c2496);font-weight:600;font-size:16px;min-height:44px;display:inline-flex;align-items:center;text-decoration:none}
.do{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px}.do a{padding:0 20px;border-radius:22px;background:#6c2496;color:#fff}
.links{display:flex;flex-wrap:wrap;gap:4px 20px;margin-top:8px}
button{min-height:44px;padding:0;border:0;background:none;color:var(--link,#6c2496);font:inherit;font-weight:700;cursor:pointer}
    `}</style>
  </div>;
}
