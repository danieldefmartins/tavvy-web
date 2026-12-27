/** One list of saved places for the website and the iPhone app. Keep both copies the same.
 * saved_places holds Tavvy places; saved_external_places holds places we only know from the wider map.
 * user_favorites is an older list: read and cleaned up, never written. */
export type SavedPlace = { key: string; id: string; placeId: string; source: 'place' | 'external'; name: string; category: string; where: string; photo: string | null; savedAt: string };
const FIELDS = 'id,name,tavvy_category,tavvy_subcategory,city,region,cover_image_url,photos';
export const readable = (value?: string | null) => { const text = String(value || '').replace(/[_-]+/g, ' ').trim(); return text ? text[0].toUpperCase() + text.slice(1) : ''; };
const firstPhoto = (place: any): string | null => { const photo = place.cover_image_url || (Array.isArray(place.photos) ? place.photos[0] : null), url = typeof photo === 'string' ? photo : photo?.url; return typeof url === 'string' && /^https:\/\//.test(url) ? url : null; };
export async function placesById(db: any, ids: string[]): Promise<Map<string, any>> {
  const found = new Map<string, any>(), all = Array.from(new Set(ids));
  for (let at = 0; at < all.length; at += 80) {
    const { data, error } = await db.from('places').select(FIELDS).in('id', all.slice(at, at + 80));
    if (error) throw error;
    for (const place of data || []) found.set(place.id, place);
  }
  return found;
}
export const placeSummary = (place: any) => ({ name: String(place.name || ''), category: readable(place.tavvy_subcategory || place.tavvy_category), where: [place.city, place.region].filter(Boolean).join(', '), photo: firstPhoto(place) });
export async function listSavedPlaces(db: any, userId: string): Promise<SavedPlace[]> {
  const [current, older, external] = await Promise.all([
    db.from('saved_places').select('id,place_id,created_at').eq('user_id', userId).order('created_at', { ascending: false }),
    db.from('user_favorites').select('id,place_id,created_at').eq('user_id', userId).order('created_at', { ascending: false }),
    db.from('saved_external_places').select('id,external_id,place_name,category,city,region,created_at').eq('user_id', userId).order('created_at', { ascending: false }),
  ]);
  const failed = current.error || external.error;
  if (failed) throw failed;
  const newest = new Map<string, any>();
  for (const row of [...(current.data || []), ...(older.error ? [] : older.data || [])]) if (row.place_id && !newest.has(row.place_id)) newest.set(row.place_id, row);
  const places = await placesById(db, Array.from(newest.keys()));
  const known: SavedPlace[] = Array.from(newest.values()).filter(row => places.has(row.place_id)).map(row => ({ key: `place:${row.place_id}`, id: row.id, placeId: row.place_id, source: 'place', savedAt: row.created_at || '', ...placeSummary(places.get(row.place_id)) }));
  const outside: SavedPlace[] = (external.data || []).map((row: any) => ({ key: `external:${row.external_id}`, id: row.id, placeId: row.external_id, source: 'external', name: row.place_name, category: readable(row.category), where: [row.city, row.region].filter(Boolean).join(', '), photo: null, savedAt: row.created_at || '' }));
  return [...known, ...outside].sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}
export async function isPlaceSaved(db: any, userId: string, placeId: string): Promise<boolean> {
  const [current, older] = await Promise.all(['saved_places', 'user_favorites'].map(table => db.from(table).select('id').eq('user_id', userId).eq('place_id', placeId).limit(1)));
  if (current.error) throw current.error;
  return !!current.data?.length || (!older.error && !!older.data?.length);
}
export async function savePlace(db: any, userId: string, placeId: string): Promise<void> {
  const { error } = await db.from('saved_places').insert({ user_id: userId, place_id: placeId });
  if (error && error.code !== '23505') throw error; // Already saved is fine.
}
export async function removeSavedPlace(db: any, userId: string, placeId: string, source: SavedPlace['source'] = 'place'): Promise<void> {
  if (source === 'external') { const { error } = await db.from('saved_external_places').delete().eq('user_id', userId).eq('external_id', placeId); if (error) throw error; return; }
  const results = await Promise.all(['saved_places', 'user_favorites'].map(table => db.from(table).delete().eq('user_id', userId).eq('place_id', placeId)));
  const failed = results.find(result => result.error);
  if (failed) throw failed.error;
}
/** Undo for a place that was just removed. */
export async function restoreSavedPlace(db: any, userId: string, place: SavedPlace): Promise<void> {
  if (place.source === 'place') return savePlace(db, userId, place.placeId);
  const [city, region] = place.where.split(', ');
  const { error } = await db.from('saved_external_places').insert({ user_id: userId, external_id: place.placeId, place_name: place.name.slice(0, 200), category: (place.category || 'Place').slice(0, 120), city: city || null, region: region || null });
  if (error && error.code !== '23505') throw error;
}
