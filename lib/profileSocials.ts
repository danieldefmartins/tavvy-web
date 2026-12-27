export const PROFILE_SOCIALS = [
  { key: 'instagram_url', label: 'Instagram', base: 'https://instagram.com/', host: /(^|\.)instagram\.com$/ },
  { key: 'tiktok_url', label: 'TikTok', base: 'https://tiktok.com/@', host: /(^|\.)tiktok\.com$/ },
  { key: 'youtube_url', label: 'YouTube', base: 'https://youtube.com/@', host: /(^|\.)youtube\.com$/ },
  { key: 'twitter_url', label: 'X', base: 'https://x.com/', host: /(^|\.)(x|twitter)\.com$/ },
] as const;
type Social = (typeof PROFILE_SOCIALS)[number];
const parse = (value: string) => { try { return new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`); } catch { return null; } };

/** What people know is their @name, so show that; anything unusual stays exactly as saved. */
export function socialHandle(social: Social, value: string | null | undefined): string {
  const raw = (value || '').trim(), url = raw.includes('/') ? parse(raw) : null;
  if (!url || !social.host.test(url.hostname)) return raw;
  const parts = url.pathname.split('/').filter(Boolean);
  if (parts.length !== 1 || (social.key === 'youtube_url' && !parts[0].startsWith('@'))) return raw;
  return parts[0].replace(/^@/, '');
}
/** Accepts @name, name or a pasted link to that network; null when empty, undefined when it is not usable. */
export function socialUrl(social: Social, value: string): string | null | undefined {
  const raw = value.trim(); if (!raw) return null;
  const handle = socialHandle(social, raw).replace(/^@/, '');
  if (/^[\p{L}\p{N}._-]+$/u.test(handle)) return social.base + handle;
  const url = parse(raw); return url && social.host.test(url.hostname) ? `https://${url.host}${url.pathname}` : undefined;
}
