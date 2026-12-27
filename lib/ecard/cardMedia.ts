/** Which stored files belong to a card, and which are safe to remove with it. */
type MediaCard = Record<string, any>;

export function cardMediaPaths(card: MediaCard | null | undefined): string[] {
  if (!card) return [];
  const list = (value: any) => Array.isArray(value) ? value.map(item => item?.url) : [];
  const urls = [card.profile_photo_url, card.banner_image_url, card.background_image_url, ...list(card.gallery_images), ...list(card.videos)];
  const paths = urls.map(url => typeof url === 'string' ? url.match(/ecard-assets\/([^?#]+)/)?.[1] : undefined);
  return Array.from(new Set(paths.filter((path): path is string => !!path)));
}

/** A copied card shares its photos with the original, so a file any other card still shows must stay. */
export function removableMediaPaths(card: MediaCard, otherCards: MediaCard[]): string[] {
  const inUse = JSON.stringify(otherCards);
  return cardMediaPaths(card).filter(path => !inUse.includes(path));
}
