/** Work out what someone pasted, so they never pick a type or write a title themselves. */
const HOSTS: [string, string, RegExp][] = [
  ['instagram', 'Instagram', /(^|\.)instagram\.com$/], ['tiktok', 'TikTok', /(^|\.)tiktok\.com$/],
  ['youtube', 'YouTube', /(^|\.)(youtube\.com|youtu\.be)$/], ['twitter', 'X', /(^|\.)(twitter|x)\.com$/],
  ['linkedin', 'LinkedIn', /(^|\.)linkedin\.com$/], ['facebook', 'Facebook', /(^|\.)(facebook\.com|fb\.me)$/],
  ['whatsapp', 'WhatsApp', /(^|\.)(wa\.me|whatsapp\.com)$/], ['telegram', 'Telegram', /(^|\.)(t\.me|telegram\.me)$/],
  ['spotify', 'Spotify', /(^|\.)spotify\.com$/], ['github', 'GitHub', /(^|\.)github\.com$/],
  ['discord', 'Discord', /(^|\.)discord\.(gg|com)$/], ['snapchat', 'Snapchat', /(^|\.)snapchat\.com$/],
  ['pinterest', 'Pinterest', /(^|\.)(pinterest\.com|pin\.it)$/], ['twitch', 'Twitch', /(^|\.)twitch\.tv$/],
];
const TITLES: [string, RegExp][] = [
  ['Book a time', /(^|\.)(calendly\.com|cal\.com|acuityscheduling\.com)$/], ['Reserve a table', /(^|\.)(opentable\.com|resy\.com)$/],
  ['Order online', /(^|\.)(doordash|ubereats|grubhub)\.com$/], ['Send a payment', /(^|\.)(paypal\.(com|me)|venmo\.com|cash\.app)$/],
  ['Get directions', /(^|\.)(maps\.google\.com|maps\.apple\.com|goo\.gl)$/],
];
export interface PastedLink { platform: string; title: string; url: string }
export function readPastedLink(input: string): PastedLink | null {
  const text = (input || '').trim();
  if (!text || text.length > 2000) return null;
  const mail = text.replace(/^mailto:/i, '');
  if (/^[^\s@/]+@[^\s@/]+\.[a-z]{2,}$/i.test(mail)) return { platform: 'email', title: 'Email me', url: `mailto:${mail}` };
  const phone = text.replace(/^tel:/i, '');
  if (/^\+?[\d\s().-]{7,20}$/.test(phone) && phone.replace(/\D/g, '').length >= 7) return { platform: 'phone', title: 'Call me', url: `tel:${phone.replace(/[^\d+]/g, '')}` };
  if (/\s/.test(text)) return null;
  let url: URL;
  try { url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`); } catch { return null; }
  if (!/^https?:$/.test(url.protocol) || url.username || url.password || !/\.[a-z]{2,}$/i.test(url.hostname)) return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, ''), address = /^https?:\/\//i.test(text) ? text : `https://${text}`;
  const known = HOSTS.find(([, , pattern]) => pattern.test(host));
  if (known) return { platform: known[0], title: known[1], url: address };
  const purpose = TITLES.find(([, pattern]) => pattern.test(host));
  return { platform: 'website', title: purpose?.[0] || host, url: address };
}
