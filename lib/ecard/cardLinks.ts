/** Small presentation rules shared by every eCard design. Pure functions, no network. */
export type CardLinkIcon = 'calendar' | 'cart' | 'food' | 'mail' | 'phone' | 'chat' | 'map' | 'play' | 'music' | 'image' | 'gift' | 'heart' | 'money' | 'news' | 'download' | 'work' | 'people' | 'badge' | 'home' | 'globe';

// Emoji may carry variation selectors, skin tones, joiners or be a two-letter flag.
const LEADING_EMOJI = /^((?:\p{Regional_Indicator}{2}|\p{Extended_Pictographic}(?:️|\p{Emoji_Modifier})?(?:‍\p{Extended_Pictographic}(?:️|\p{Emoji_Modifier})?)*))\s*(?=\S)/u;

// First match wins, so specific intents come before general ones. English, Spanish and Portuguese.
const INTENTS: [CardLinkIcon, RegExp][] = [
  ['phone', /^tel:|\b(call (us|me|now)|ligar|llamar)\b/i],
  ['mail', /^mailto:|\b(newsletter|e-?mail|subscribe)\b/i],
  ['chat', /wa\.me|whatsapp|t\.me|\b(chat|message|contact|contato|contacto)\b/i],
  ['food', /opentable|doordash|ubereats|grubhub|\b(menu|menú|cardápio|catering|reservations?|reservas?|recipes?)\b/i],
  ['calendar', /calendly|cal\.com|\b(book (a|an|your|now|online|me)|booking|appointments?|schedule|consult\w*|agend\w+|programação|events?|eventos?|citas?|showing)\b/i],
  ['gift', /\b(gift|regalo|presente)\b/i],
  ['heart', /\b(donate|donation|give|giving|dízimos?|ofertas?|prayer|oração|volunteer)\b/i],
  ['money', /venmo|paypal|cash\.app|stripe|\b(pay|payment|invoice|pix|contribu\w+|estimate|quote|orçamento|valuation|pricing)\b/i],
  ['cart', /etsy|shopify|amazon|\b(shop|store|loja|tienda|buy|order|products?|favorites)\b/i],
  ['music', /spotify|soundcloud|music\.apple|podcasts?\b|\b(listen|music)\b/i],
  ['play', /youtu\.?be|vimeo|tiktok|twitch|\b(watch|videos?|live|tours?|demo)\b/i],
  ['image', /instagram|pinterest|\b(portfolio|gallery|galeria|photos?|fotos?|projects?|lookbook|before (&|and) after)\b/i],
  ['map', /maps\.|goo\.gl\/maps|\b(directions?|location|localização|ubicación|find us|visit us)\b/i],
  ['download', /\.pdf(\?|$)|\b(download|guide|brochure|catalogu?e?|e-?book|template|calendar)\b/i],
  ['home', /zillow|realtor\.com|redfin|\b(listings?|homes?|properties|real estate)\b/i],
  ['badge', /\b(awards?|recognition|certifi\w+|licen[sc]e\w*|press|reviews?)\b/i],
  ['news', /medium\.com|substack|\b(blog|news|articles?|stories|read|report|insights|press|education)\b/i],
  ['people', /\b(about|team|join|members?|membro|community|group|investors?)\b/i],
  ['work', /\b(services?|serviços|work with|packages?|careers?|jobs?|speaking|workshops?|start a project)\b/i],
];

/** A link shows one symbol: the owner's own emoji when there is one, otherwise an icon for what it does. */
export function presentCardLink(title: string, url = ''): { title: string; emoji?: string; icon: CardLinkIcon } {
  const clean = (title || '').trim(), match = LEADING_EMOJI.exec(clean);
  const text = match ? clean.slice(match[0].length) : clean;
  const icon = INTENTS.find(([, pattern]) => pattern.test(text))?.[0] || INTENTS.find(([, pattern]) => pattern.test(url))?.[0] || 'globe';
  return { title: text, ...(match ? { emoji: match[1] } : {}), icon };
}

const INDUSTRY_NAMES: Record<string, string> = { tech_it: 'Technology & IT', health_wellness: 'Health & Wellness', real_estate: 'Real Estate', food_dining: 'Food & Dining', hr: 'Human Resources', it: 'IT' };
/** Saved industry codes such as "tech_it" are never shown to people. */
export function industryLabel(value?: string | null): string {
  const raw = (value || '').trim();
  if (INDUSTRY_NAMES[raw.toLowerCase()]) return INDUSTRY_NAMES[raw.toLowerCase()];
  if (!/^[a-z0-9]+(_[a-z0-9]+)*$/.test(raw)) return raw;
  return raw.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
}

export type SocialPlatform = 'instagram' | 'facebook' | 'linkedin' | 'twitter' | 'tiktok' | 'youtube' | 'snapchat' | 'pinterest' | 'whatsapp' | 'spotify' | 'telegram';
const PREFIX: Record<SocialPlatform, string> = { instagram: 'https://instagram.com/', facebook: 'https://facebook.com/', linkedin: 'https://linkedin.com/in/', twitter: 'https://x.com/', tiktok: 'https://tiktok.com/@', youtube: 'https://youtube.com/@', snapchat: 'https://snapchat.com/add/', pinterest: 'https://pinterest.com/', whatsapp: 'https://wa.me/', spotify: 'https://open.spotify.com/user/', telegram: 'https://t.me/' };
const isPlatform = (value: string): value is SocialPlatform => Object.prototype.hasOwnProperty.call(PREFIX, value);

export function socialHref(platform: SocialPlatform, value: string): string {
  const raw = value.trim();
  if (/^https?:\/\//i.test(raw)) return raw;
  if (/^[\w-]+(\.[\w-]+)+\//.test(raw)) return `https://${raw}`;
  const handle = platform === 'whatsapp' ? raw.replace(/\D/g, '') : raw.replace(/^@/, '');
  return handle ? PREFIX[platform] + (platform === 'whatsapp' ? handle : encodeURI(handle)) : '';
}

/** One row, each network once: the owner's featured networks first, then the rest. Dead entries are left out. */
export function cardSocials(featured: ({ platform: string; url?: string } | string)[] | null | undefined, saved: Partial<Record<SocialPlatform, string | null>>): { platform: SocialPlatform; href: string }[] {
  const out = new Map<SocialPlatform, string>();
  const add = (platform: string, value?: string | null) => {
    if (!isPlatform(platform) || out.has(platform) || !value?.trim()) return;
    const href = socialHref(platform, value); if (href) out.set(platform, href);
  };
  for (const item of featured || []) { const platform = typeof item === 'string' ? item : item.platform; add(platform, (typeof item === 'string' ? '' : item.url) || (isPlatform(platform) ? saved[platform] : '')); }
  for (const [platform, value] of Object.entries(saved)) add(platform, value);
  return Array.from(out, ([platform, href]) => ({ platform, href }));
}
