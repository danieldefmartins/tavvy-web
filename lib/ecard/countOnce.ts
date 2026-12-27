/** Adds one without losing another visitor's count that lands at the same moment. */
export async function addOneVisit(db: any, cardId: string): Promise<boolean> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const { data: card, error } = await db.from('digital_cards').select('id, view_count').eq('id', cardId).eq('is_published', true).maybeSingle();
    if (error || !card) return false;
    const seen = card.view_count, next = (seen || 0) + 1;
    const update = db.from('digital_cards').update({ view_count: next }).eq('id', cardId);
    const { data: saved, error: failed } = await (seen === null ? update.is('view_count', null) : update.eq('view_count', seen)).select('id');
    if (failed) return false;
    if (saved?.length) return true;
  }
  return false;
}
/** Link previews, search engines and uptime checks open cards too. They are not visits. */
export const isAutomatedVisit = (agent: string) => !agent || /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|slack|discord|embed|headless|lighthouse|monitor|curl|wget|python|axios|node-fetch/i.test(agent);
export const isCardId = (value: unknown): value is string => typeof value === 'string' && /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(value);
