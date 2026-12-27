/** The signed-in person's own reviews. Keep the website and iPhone copies the same.
 * The list needs supabase/migrations/20261227010000_my_place_reviews.sql. Until that runs, only the count is known,
 * and the screen says so instead of claiming there are none. */
import { placesById, placeSummary } from './savedPlaces';
export type MyReview = { id: string; placeId: string; place: string; where: string; photo: string | null; date: string; note: string | null; signals: string[] };
export type MyReviews = { total: number; reviews: MyReview[] | null };
export async function loadMyReviews(db: any): Promise<MyReviews> {
  const [count, list] = await Promise.all([db.rpc('get_my_place_review_count'), db.rpc('get_my_place_reviews_v1', { p_limit: 100 })]);
  if (list.error || !Array.isArray(list.data)) {
    if (count.error || !Number.isInteger(count.data)) throw count.error || new Error('Reviews are unavailable.');
    return { total: count.data, reviews: count.data === 0 ? [] : null };
  }
  const places = await placesById(db, list.data.map((row: any) => row.place_id));
  const reviews = list.data.filter((row: any) => places.has(row.place_id)).map((row: any): MyReview => { const { name, where, photo } = placeSummary(places.get(row.place_id)); return { id: row.id, placeId: row.place_id, place: name, where, photo, date: row.visited_at || row.created_at, note: row.public_note || null, signals: Array.isArray(row.signals) ? row.signals.filter((label: any) => typeof label === 'string') : [] }; });
  return { total: Number.isInteger(count.data) ? count.data : reviews.length, reviews };
}
