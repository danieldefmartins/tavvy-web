/**
 * Every restaurant has two menus made from the same dishes: a plain text menu, like the printed card
 * of a fine restaurant, and an illustrated menu with a picture for every dish. Guests switch between
 * them with Text | Photos. Only a verified owner can keep just one (menu editor → Menu design; the
 * database checks the ownership). Saved in the two existing columns, so older app versions still work:
 *   photo_gallery_enabled = false → text only; style = 'photos_only' → photos only; otherwise both.
 * With both, the design also decides which one opens first: 'visual' opens the photos.
 */
export type MenuTextStyle = 'elegant_ivory' | 'clean_white';
export type MenuStyle = MenuTextStyle | 'visual' | 'photos_only';
export type MenuEntryView = 'list' | 'photos';
export type GuestMenus = 'both' | 'text' | 'photos';
export const GUEST_MENUS: { value: GuestMenus; label: string; description: string }[] = [
  { value: 'both', label: 'Both', description: 'Guests switch between text and photos.' },
  { value: 'text', label: 'Text only', description: 'A simple menu with no pictures.' },
  { value: 'photos', label: 'Photos only', description: 'A full-screen picture for every dish.' },
];
export const MENU_STYLES: { value: MenuTextStyle; label: string; description: string }[] = [
  { value: 'elegant_ivory', label: 'Elegant Ivory', description: 'Warm ivory and serif type.' },
  { value: 'clean_white', label: 'Clean White', description: 'White and simple type.' },
];
type MenuSettings = { style?: string | null; photo_gallery_enabled?: boolean | null };
export function menuAppearance(menu?: MenuSettings | null) {
  const saved = menu?.style;
  const style: MenuStyle = saved === 'elegant_ivory' || saved === 'clean_white' || saved === 'photos_only' ? saved : 'visual';
  const guestMenus: GuestMenus = style === 'photos_only' ? 'photos' : menu?.photo_gallery_enabled === false ? 'text' : 'both';
  const textStyle: MenuTextStyle = style === 'clean_white' ? 'clean_white' : 'elegant_ivory';
  const entryView: MenuEntryView = guestMenus === 'photos' || (guestMenus === 'both' && style === 'visual') ? 'photos' : 'list';
  return { style, guestMenus, textStyle, textEnabled: guestMenus !== 'photos', galleryEnabled: guestMenus !== 'text', entryView,
    serif: textStyle === 'elegant_ivory', background: textStyle === 'elegant_ivory' ? '#F7F3EA' : '#FFFFFF',
    text: '#28251F', secondary: '#635D53', border: '#DED7CA' };
}
/** Turns the owner's choices into the two saved columns. */
export function menuSettings(choice: { guestMenus: GuestMenus; textStyle: MenuTextStyle; opensFirst: MenuEntryView }): { style: MenuStyle; photo_gallery_enabled: boolean } {
  if (choice.guestMenus === 'photos') return { style: 'photos_only', photo_gallery_enabled: true };
  if (choice.guestMenus === 'text') return { style: choice.textStyle, photo_gallery_enabled: false };
  return { style: choice.opensFirst === 'photos' ? 'visual' : choice.textStyle, photo_gallery_enabled: true };
}
export const DEMO_APPEARANCE_KEY = 'tavvy:restaurant-demo:appearance:v1';
export function readDemoMenuAppearance() {
  try { const value = JSON.parse(localStorage.getItem(DEMO_APPEARANCE_KEY) || '{}');
    const appearance = menuAppearance(value);
    return { style: appearance.style, photo_gallery_enabled: appearance.galleryEnabled };
  } catch { return { style: 'visual' as MenuStyle, photo_gallery_enabled: true }; }
}
