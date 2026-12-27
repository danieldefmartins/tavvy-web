/** Short, friendly times for food trucks and other businesses that move around. */
type Copy = (english: string) => string;
export const clockWords = (value: string | number, locale?: string) => new Date(value).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
export function dayWords(value: string, copy: Copy, locale?: string, now = Date.now()): string {
  const start = (time: number) => new Date(time).setHours(0, 0, 0, 0), days = Math.round((start(Date.parse(value)) - start(now)) / 86400000);
  return days <= 0 ? copy('Today') : days === 1 ? copy('Tomorrow') : new Date(value).toLocaleDateString(locale, days < 7 ? { weekday: 'long' } : { weekday: 'short', month: 'short', day: 'numeric' });
}
export const stopWords = (start: string, end: string, copy: Copy, locale?: string) => `${dayWords(start, copy, locale)}, ${clockWords(start, locale)} – ${clockWords(end, locale)}`;
/** A stop that ends "before" it starts runs past midnight. */
export function stopTimes(day: string, from: string, to: string): { start: string; end: string } | null {
  const start = Date.parse(`${day}T${from}`); let end = Date.parse(`${day}T${to}`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
  if (end <= start) { const next = new Date(end); next.setDate(next.getDate() + 1); end = next.getTime(); }
  return { start: new Date(start).toISOString(), end: new Date(end).toISOString() };
}
export const localDay = (offset = 0) => { const day = new Date(); day.setDate(day.getDate() + offset); return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`; };
