/** Opening hours arrive in English from our own server; this says them in the reader's language and clock. */
type Copy = (english: string) => string;
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
export const dayWord = (day: string, locale = 'en') => { const at = DAYS.indexOf(day.trim().toLowerCase()); return at < 0 ? day : new Date(Date.UTC(2023, 0, 1 + at)).toLocaleDateString(locale, { weekday: 'long', timeZone: 'UTC' }); };
export const timeWords = (text: string, locale = 'en') => text.replace(/\b(\d{1,2})(?::(\d{2}))?\s?([AP])\.?M\.?\b/gi, (_all, hour, minute, half) => new Date(Date.UTC(2023, 0, 1, (Number(hour) % 12) + (/p/i.test(half) ? 12 : 0), Number(minute || 0))).toLocaleTimeString(locale, { hour: 'numeric', ...(minute || !locale.startsWith('en') ? { minute: '2-digit' as const } : {}), timeZone: 'UTC' }));
export const rangeWords = (range: string, copy: Copy, locale = 'en') => /^(closed|open 24 hours|hours unavailable)$/i.test(range.trim()) ? copy(range.trim()) : timeWords(range, locale);
export function openWords(line: string, copy: Copy, locale = 'en'): string {
  const open = line.match(/^Open till (.+)$/); if (open) return copy('Open until {{time}}').replace('{{time}}', timeWords(open[1], locale));
  const shut = line.match(/^Closed · opens (?:(tomorrow|[A-Z][a-z]+day) )?(.+)$/); if (!shut) return copy(line);
  const time = timeWords(shut[2], locale);
  return shut[1] === 'tomorrow' ? copy('Closed, opens tomorrow at {{time}}').replace('{{time}}', time) : shut[1] ? copy('Closed, opens {{day}} at {{time}}').replace('{{day}}', dayWord(shut[1], locale)).replace('{{time}}', time) : copy('Closed, opens at {{time}}').replace('{{time}}', time);
}
