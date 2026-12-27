/** POST /api/ecard/visit { cardId }: counts one real visit to a published card. The owner's own visits are not counted. */
import type { NextApiRequest, NextApiResponse } from 'next';
import { createClient } from '@supabase/supabase-js';
import { addOneVisit, isAutomatedVisit, isCardId } from '../../../lib/ecard/countOnce';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '', service = process.env.SUPABASE_SERVICE_ROLE_KEY || '', anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const options = { auth: { persistSession: false, autoRefreshToken: false } };

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const cardId = req.body?.cardId;
  if (!isCardId(cardId)) return res.status(400).json({ error: 'A card is required' });
  if (isAutomatedVisit(String(req.headers['user-agent'] || ''))) return res.status(200).json({ counted: false });
  if (!url || !service) return res.status(503).json({ error: 'Visits are unavailable' });
  try {
    const db = createClient(url, service, options), token = (req.headers.authorization || '').replace(/^Bearer /, '');
    if (token) {
      const [{ data }, { data: card }] = await Promise.all([createClient(url, anon, options).auth.getUser(token), db.from('digital_cards').select('user_id').eq('id', cardId).maybeSingle()]);
      if (data?.user && card?.user_id === data.user.id) return res.status(200).json({ counted: false });
    }
    return res.status(200).json({ counted: await addOneVisit(db, cardId) });
  } catch (error) {
    console.error('[eCard visit]', (error as Error).message);
    return res.status(500).json({ error: 'The visit was not counted' });
  }
}
