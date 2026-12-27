/** Turn a name in any language into a short web address. Pure, no network. */
const PLAIN: Record<string, string> = { ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', đ: 'd', ð: 'd', þ: 'th', ł: 'l', ı: 'i' };
export function slugBase(name: string): string {
  return (name || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[ßæœøđðþłı]/g, letter => PLAIN[letter]).replace(/[^a-z0-9]/g, '').substring(0, 30);
}
/** Same address with a short ending, used when the plain one is taken. */
export function slugWithSuffix(slug: string, suffix: string): string {
  return `${(slug || 'card').substring(0, 29 - suffix.length)}-${suffix}`;
}
export const randomSuffix = (): string => Math.random().toString(36).substring(2, 6).padEnd(4, '0');
