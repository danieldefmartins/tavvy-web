/** Turns a pasted menu into sections and dishes. Forgiving on purpose: owners paste from Word, PDFs and websites. */
export interface PastedDish { name: string; description: string; price: number | null; priceLabel: string | null }
export interface PastedSection { name: string; dishes: PastedDish[] }
const AMOUNT = String.raw`(?:R\$|US\$|[$€£¥₹])?\s?\d{1,5}(?:[.,]\d{1,2})?\s?(?:€|£)?`;
const PRICE = new RegExp(String.raw`(?:^|[\s.…·•:_–—-]+)(${AMOUNT}(?:\s?[/|]\s?${AMOUNT}){0,3})\s*$`);
const toNumber = (text: string) => { const value = Number((text.match(/\d+(?:[.,]\d{1,2})?/)?.[0] || '').replace(',', '.')); return Number.isFinite(value) && value > 0 ? value : null; };
/** "STARTERS" reads calmer as "Starters". */
const calm = (text: string) => text === text.toUpperCase() && text !== text.toLowerCase() ? text.toLowerCase().replace(/(^|[\s/&-])(\p{L})/gu, (_, gap, letter) => gap + letter.toUpperCase()) : text;
const tidy = (text: string) => text.replace(/^[\s•*·▪–—-]+/, '').replace(/[\s.…·_–—:-]+$/, '').replace(/\s+/g, ' ').trim();

export function parseMenu(text: string): PastedSection[] {
  const lines = text.replace(/\r/g, '').split('\n').map(line => line.replace(/\t+/g, '  ').trim()), sections: PastedSection[] = [];
  const priced = (line: string | undefined) => { const match = line?.match(PRICE); return match && tidy(line!.slice(0, match.index)) ? match : null; };
  const nextLine = (from: number) => lines.slice(from + 1).find(Boolean);
  const section = () => sections.at(-1) || (sections.push({ name: 'Menu', dishes: [] }), sections[0]);
  lines.forEach((line, index) => {
    if (!line) return;
    const match = priced(line);
    if (match) {
      const body = tidy(line.slice(0, match.index)), split = body.match(/^(.{2,70}?)\s+[–—-]\s+(.+)$/) || body.match(/^([^:]{2,60}):\s+(.+)$/), amounts = match[1].split(/[/|]/);
      section().dishes.push({ name: tidy(split ? split[1] : body).slice(0, 160), description: split ? tidy(split[2]) : '', price: toNumber(amounts[0]), priceLabel: amounts.length > 1 ? match[1].replace(/\s+/g, ' ').trim() : null });
      return;
    }
    const previous = sections.at(-1)?.dishes.at(-1), alone = !lines[index - 1], bare = line.match(new RegExp(`^${AMOUNT}$`));
    if (bare) { if (previous && previous.price === null) previous.price = toNumber(line); return; }
    const following = nextLine(index), heading = line.length <= 45 && !/[.,;]$/.test(line) && (/:$/.test(line) || (line === line.toUpperCase() && /\p{L}/u.test(line)) || ((alone || !previous) && (!!priced(following) || !!nextLine(index + 1)?.match(PRICE))));
    // "Name" on one line and its price alone on the next is also common.
    if (following?.match(new RegExp(`^${AMOUNT}$`)) && lines[index + 1]) { section().dishes.push({ name: tidy(line).slice(0, 160), description: '', price: null, priceLabel: null }); return; }
    if (heading) { sections.push({ name: calm(tidy(line)).slice(0, 80), dishes: [] }); return; }
    if (previous) previous.description = [previous.description, tidy(line)].filter(Boolean).join(' ').slice(0, 600);
    else sections.push({ name: tidy(line).slice(0, 80), dishes: [] });
  });
  return sections.filter(item => item.dishes.length);
}
