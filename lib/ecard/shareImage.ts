/** The 1200×630 picture shown when a card link is shared. Uses the card's own colours and photo. Server only. */
import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import sharp from 'sharp';
import { Resvg } from '@resvg/resvg-js';
import { getTemplateById } from '../../config/eCardTemplates';

const W = 1200, H = 630, PAD = 76, PHOTO = 430;
const HEX = /^#[0-9a-f]{6}$/i;

// Only the scripts a card really uses are downloaded, once per server start.
const SCRIPTS: [RegExp, string][] = [
  [/[぀-ヿ]/, 'Noto+Sans+JP'], [/[가-힯]/, 'Noto+Sans+KR'], [/[一-鿿]/, 'Noto+Sans+SC'],
  [/[؀-ۿ]/, 'Noto+Sans+Arabic'], [/[ऀ-ॿ]/, 'Noto+Sans+Devanagari'], [/[฀-๿]/, 'Noto+Sans+Thai'], [/[֐-׿]/, 'Noto+Sans+Hebrew'],
];
const fontFiles = new Map<string, Promise<string>>();
function font(family: string, weight: number): Promise<string> {
  const key = `${family}-${weight}`;
  let file = fontFiles.get(key);
  if (!file) {
    file = (async () => {
      const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${family}:wght@${weight}`, { headers: { 'User-Agent': 'curl/8' }, signal: AbortSignal.timeout(8000) })).text();
      const url = css.match(/https:\/\/fonts\.gstatic\.com\/[^)]+/)?.[0];
      if (!url) throw new Error(`Font unavailable: ${key}`);
      const target = path.join(os.tmpdir(), `tavvy-${key.replace(/\W/g, '-')}.ttf`);
      await fs.writeFile(target, Buffer.from(await (await fetch(url, { signal: AbortSignal.timeout(15000) })).arrayBuffer()));
      return target;
    })();
    file.catch(() => fontFiles.delete(key));
    fontFiles.set(key, file);
  }
  return file;
}
async function fontsFor(text: string): Promise<string[]> {
  const latin = await Promise.all([font('Inter', 500), font('Inter', 700)]);
  const other = await Promise.all(SCRIPTS.filter(([test]) => test.test(text)).map(([, family]) => font(family, 700).catch(() => '')));
  return [...latin, ...other.filter(Boolean)];
}

// The matching font goes first: joined scripts such as Hindi only draw correctly in their own font.
const familyFor = (value: string) => { const own = SCRIPTS.find(([test]) => test.test(value))?.[1].replace(/\+/g, ' '); return own ? `${own}, Inter` : 'Inter'; };
const escape = (value: string) => value.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
/** Emoji have no letterform in these fonts and would print as empty boxes. */
export const plainText = (value: unknown) => typeof value === 'string' ? value.replace(/[\p{Extended_Pictographic}‍️\u{1f1e6}-\u{1f1ff}\p{Cc}]/gu, ' ').replace(/\s+/g, ' ').trim() : '';

/** Resvg misplaces Hindi vowel signs, so those lines are drawn by sharp's text engine and placed as pictures. */
async function hindiLine(line: string, size: number, color: string, file: string) {
  const { data, info } = await sharp({ text: { text: `<span foreground="${color}">${escape(line)}</span>`, font: `Noto Sans Devanagari Bold ${size * 2}`, fontfile: file, rgba: true, dpi: 72 } }).png().toBuffer({ resolveWithObject: true });
  return { href: `data:image/png;base64,${data.toString('base64')}`, width: info.width / 2, height: info.height / 2 };
}

function luminance(hex: string): number {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const contrast = (a: string, b: string) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const mix = (a: string, b: string, share: number) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - share) + parseInt(b.slice(i, i + 2), 16) * share).toString(16).padStart(2, '0')).join('');

/** Two background colours and a text colour that stays readable on both. */
export function sharePalette(card: Record<string, any>) {
  const scheme = getTemplateById(card.template_id || '')?.colorSchemes.find(item => item.id === card.color_scheme_id);
  let from = [card.gradient_color_1, scheme?.primary].find(color => HEX.test(color || '')) || '#6B1F8F';
  let to = [card.gradient_color_2, scheme?.secondary, from].find(color => HEX.test(color || ''))!;
  const worst = (text: string) => Math.min(contrast(text, from), contrast(text, to));
  const text = worst('#FFFFFF') >= Math.min(4, worst('#17131D')) ? '#FFFFFF' : '#17131D';
  const base = text === '#FFFFFF' ? '#000000' : '#FFFFFF';
  for (let i = 0; i < 12 && contrast(text, from) < 4.5; i++) from = mix(from, base, 0.12);
  for (let i = 0; i < 12 && contrast(text, to) < 4.5; i++) to = mix(to, base, 0.12);
  return { from, to, text };
}

/** Public photos only: no local addresses, no endless downloads. Any format becomes a clean square PNG. */
async function photoData(address: unknown): Promise<string> {
  try {
    const url = new URL(String(address || ''));
    if (url.protocol !== 'https:' || url.port || /^[\d.]+$|:|^localhost$|\.(local|internal|localhost)$/i.test(url.hostname)) return '';
    const response = await fetch(url, { signal: AbortSignal.timeout(7000), redirect: 'error' });
    if (!response.ok || Number(response.headers.get('content-length') || 0) > 15e6) return '';
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > 15e6) return '';
    const meta = await sharp(bytes).metadata(), wide = (meta.width || 1) / (meta.height || 1);
    // Wide or tall logos are shown whole on white; portraits fill the frame.
    const whole = wide > 1.6 || wide < 0.5 || meta.format === 'svg';
    const png = await sharp(bytes).rotate().resize(PHOTO * 2, PHOTO * 2, { fit: whole ? 'contain' : 'cover', position: 'top', background: '#FFFFFF' }).flatten({ background: '#FFFFFF' }).png().toBuffer();
    return `data:image/png;base64,${png.toString('base64')}`;
  } catch { return ''; }
}

export async function renderShareImage(card: Record<string, any>): Promise<Buffer> {
  const civic = /^(civic-card|politician)/.test(card.template_id || '');
  const name = plainText(card.full_name) || plainText(card.company) || 'Tavvy eCard';
  const place = [card.city, card.state].map(plainText).filter(Boolean).join(', ');
  const role = civic ? [card.office_running_for, card.region].map(plainText).filter(Boolean).join(' · ') || plainText(card.title) : plainText(card.title);
  const company = plainText(card.company);
  const second = civic ? plainText(card.party_name) : [company.toLowerCase() === name.toLowerCase() ? '' : company, place].filter(Boolean).join(' · ');
  const address = `tavvy.com/${card.slug}`;
  const [files, photo] = await Promise.all([fontsFor([name, role, second].join(' ')), photoData(card.profile_photo_url)]);
  const options = { font: { fontFiles: files, loadSystemFonts: false, defaultFontFamily: 'Inter' } };
  const { from, to, text } = sharePalette(card);

  const widths = new Map<string, number>();
  const measure = (value: string, weight: number) => {
    const key = `${weight}:${value}`; let width = widths.get(key);
    if (width === undefined) { width = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="6000" height="200"><text x="0" y="120" font-family="${familyFor(value)}" font-weight="${weight}" font-size="100">${escape(value)}</text></svg>`, options).getBBox()?.width || 0; widths.set(key, width); }
    return width / 100;
  };
  const room = W - PAD * 2 - PHOTO - 56;
  const wrap = (value: string, size: number, weight: number, most: number): string[] | null => {
    const fits = (line: string) => measure(line, weight) * size <= room, lines: string[] = []; let line = '';
    for (const word of value.split(' ')) {
      if (line && fits(`${line} ${word}`)) { line += ` ${word}`; continue; }
      if (line) lines.push(line);
      line = word;
      while (!fits(line)) { // languages without spaces, or one very long word
        if (/^[\u0000-ɏ]+$/.test(line)) return null;
        let cut = [...line]; while (cut.length > 1 && !fits(cut.join(''))) cut = cut.slice(0, -1);
        lines.push(cut.join('')); line = [...line].slice(cut.length).join('');
      }
    }
    if (line) lines.push(line);
    return lines.length <= most ? lines : null;
  };
  const fit = (value: string, sizes: number[], weight: number, most: number) => {
    if (!value) return { size: 0, lines: [] as string[] };
    for (const size of sizes) { const lines = wrap(value, size, weight, most); if (lines) return { size, lines }; }
    const size = sizes[sizes.length - 1]; let short = [...value];
    while (short.length > 1) { short = short.slice(0, -2); const lines = wrap(short.join('').trim() + '…', size, weight, most); if (lines) return { size, lines }; }
    return { size, lines: [] };
  };
  const large = [88, 78, 68, 60, 52].find(size => wrap(name, size, 700, 2));
  const blocks = [
    { ...fit(name, large ? [large] : [50, 44, 38], 700, large ? 2 : 3), weight: 700, opacity: 1, gap: 0, lead: 1.08 },
    { ...fit(role, [36, 32, 29], 500, 2), weight: 500, opacity: 0.92, gap: 24, lead: 1.25 },
    { ...fit(second, [30, 27, 24], 500, 1), weight: 500, opacity: 0.74, gap: 14, lead: 1.25 },
  ].filter(block => block.lines.length);
  const ballot = civic ? plainText(card.ballot_number) : '';
  const total = blocks.reduce((sum, b, i) => sum + b.lines.length * b.size * b.lead + (i ? b.gap : 0), 0) + (ballot ? 104 : 0);
  let y = (H - 60 - total) / 2 + 6; const parts: string[] = [];
  const hindiFont = files.find(file => file.includes('Devanagari'));
  for (const [i, b] of blocks.entries()) {
    if (i) y += b.gap;
    for (const line of b.lines) {
      if (hindiFont && /[\u0900-\u097f]/.test(line)) {
        const drawn = await hindiLine(line, b.size, text, hindiFont);
        parts.push(`<image href="${drawn.href}" x="${PAD}" y="${(y + (b.size * b.lead - drawn.height) / 2).toFixed(1)}" width="${drawn.width}" height="${drawn.height}" opacity="${b.opacity}"/>`); y += b.size * b.lead; continue;
      }
      parts.push(`<text x="${PAD}" y="${(y + b.size * 0.86).toFixed(1)}" font-family="${familyFor(line)}" font-weight="${b.weight}" font-size="${b.size}" ${b.size > 40 && familyFor(line) === 'Inter' ? 'letter-spacing="-0.02em"' : ''} fill="${text}" fill-opacity="${b.opacity}">${escape(line)}</text>`); y += b.size * b.lead;
    }
  }
  if (ballot) {
    const width = measure(ballot, 700) * 48 + 56;
    parts.push(`<rect x="${PAD}" y="${y + 30}" width="${width}" height="74" rx="22" fill="${text}"/><text x="${PAD + 28}" y="${y + 84}" font-family="Inter" font-weight="700" font-size="48" fill="${from}">${escape(ballot)}</text>`);
  }
  const px = W - PAD - PHOTO, py = (H - PHOTO) / 2;
  const initials = [...name.split(' ').filter(Boolean).map(word => [...word][0])].slice(0, /[\u0590-\u06ff]/.test(name) ? 1 : 2).join('').toUpperCase();
  const picture = photo
    ? `<image href="${photo}" x="${px}" y="${py}" width="${PHOTO}" height="${PHOTO}" clip-path="url(#p)"/>`
    : `<rect x="${px}" y="${py}" width="${PHOTO}" height="${PHOTO}" rx="96" fill="${text}" fill-opacity="0.14"/><text x="${px + PHOTO / 2}" y="${H / 2 + 54}" text-anchor="middle" font-family="${familyFor(initials)}" font-weight="700" font-size="150" fill="${text}">${escape(initials)}</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient><clipPath id="p"><rect x="${px}" y="${py}" width="${PHOTO}" height="${PHOTO}" rx="96"/></clipPath></defs><rect width="${W}" height="${H}" fill="url(#g)"/>${parts.join('')}${picture}<text x="${PAD}" y="${H - 58}" font-family="Inter" font-weight="700" font-size="25" fill="${text}" fill-opacity="0.8">${escape(address)}</text></svg>`;
  return Buffer.from(new Resvg(svg, options).render().asPng());
}
