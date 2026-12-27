/** Which editing sheet opens when the owner taps a part of their own card. */
export const ECARD_EDIT_MESSAGE = 'tavvy-ecard-edit';
export const EDIT_PARTS = ['profile', 'contact', 'social', 'links', 'design', 'type', 'images', 'media', 'pro', 'civic', 'menu', 'publish'] as const;
export type EditPart = typeof EDIT_PARTS[number];
type CardText = Record<string, any>;
const squash = (value: unknown) => String(value ?? '').toLowerCase().replace(/\s+/g, ' ').trim();

export function partForText(text: string, card: CardText): EditPart | null {
  const value = squash(text);
  if (!value) return null;
  const has = (keys: string[]) => keys.some(key => { const saved = squash(card[key]); return saved.length > 1 && (value === saved || (value.length <= saved.length + 24 && value.includes(saved))); });
  if (has(['phone', 'email', 'website', 'website_label', 'address_1', 'city'])) return 'contact';
  if (has(['ballot_number', 'party_name', 'office_running_for', 'campaign_slogan', 'region'])) return 'civic';
  if (has(['full_name', 'title', 'title_role', 'company', 'bio', 'pronouns'])) return 'profile';
  return null;
}
export function editPartFor(target: Element, root: Element, card: CardText): EditPart {
  const marked = target.closest('[data-edit]')?.getAttribute('data-edit') as EditPart | null | undefined;
  if (marked && EDIT_PARTS.includes(marked)) return marked;
  if (target.closest('.link-btn')) return 'links';
  const image = target.closest('img')?.getAttribute('src');
  if (image) return image === card.profile_photo_url ? 'profile' : 'images';
  // Climb a few levels so a tap on an icon or on spacing still finds the row it belongs to.
  for (let node: Element | null = target, step = 0; node && node !== root && step < 5; node = node.parentElement, step++) {
    if ((node.textContent || '').length > 600) break;
    const part = partForText(node.textContent || '', card);
    if (part) return part;
  }
  return 'design';
}
export function readEditMessage(data: unknown): EditPart | null {
  const value = data as { type?: unknown; part?: unknown } | null;
  return value && typeof value === 'object' && value.type === ECARD_EDIT_MESSAGE && EDIT_PARTS.includes(value.part as EditPart) ? value.part as EditPart : null;
}
