/**
 * Messages left through a card's own contact form.
 * POST { cardId, values } stores one message. GET ?cardId= lists them for the card's owner only.
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { createClient } from '@supabase/supabase-js';
import { isCardId } from '../../../lib/ecard/countOnce';
import { visibleFormBlock } from '../../../lib/ecard/formBlock';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '', service = process.env.SUPABASE_SERVICE_ROLE_KEY || '', anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const recent = new Map<string, number[]>();
/** Six messages per person per card in ten minutes is plenty for people and useless for spam. */
function tooMany(key: string, now = Date.now()) {
  const times = (recent.get(key) || []).filter(time => now - time < 600000);
  if (recent.size > 5000) recent.clear();
  recent.set(key, [...times, now]);
  return times.length >= 6;
}
export function readFormValues(input: unknown): Record<string, string> | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const entries = Object.entries(input as Record<string, unknown>).slice(0, 30)
    .map(([key, value]) => [key.trim().slice(0, 80), typeof value === 'string' ? value.trim().slice(0, 4000) : ''] as const)
    .filter(([key, value]) => key && value);
  return entries.length ? Object.fromEntries(entries) : null;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const cardId = req.method === 'GET' ? req.query.cardId : req.body?.cardId;
  if (!isCardId(cardId)) return res.status(400).json({ error: 'A card is required' });
  if (!url || !service) return res.status(503).json({ error: 'Messages are unavailable' });
  const db = createClient(url, service, options);
  try {
    if (req.method === 'POST') {
      const values = readFormValues(req.body?.values);
      if (!values) return res.status(400).json({ error: 'Please add a message' });
      const from = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
      if (tooMany(`${cardId}:${from}`)) return res.status(429).json({ error: 'Too many messages. Please try again later.' });
      const { data: card, error } = await db.from('digital_cards').select('id, form_block').eq('id', cardId).eq('is_published', true).maybeSingle();
      if (error) throw error;
      if (!card || !visibleFormBlock(card.form_block)) return res.status(404).json({ error: 'This form is not available' });
      const { error: failed } = await db.from('form_submissions').insert({ card_id: cardId, form_data: values, submitted_at: new Date().toISOString() });
      if (failed) throw failed;
      return res.status(200).json({ success: true });
    }
    const token = (req.headers.authorization || '').replace(/^Bearer /, '');
    if (!token) return res.status(401).json({ error: 'Authentication required' });
    const { data: { user } } = await createClient(url, anon, options).auth.getUser(token);
    if (!user) return res.status(401).json({ error: 'Invalid session' });
    const { data: card, error } = await db.from('digital_cards').select('user_id').eq('id', cardId).maybeSingle();
    if (error) throw error;
    if (!card || card.user_id !== user.id) return res.status(403).json({ error: 'Only the card owner can read these messages' });
    const { data, error: failed } = await db.from('form_submissions').select('id, form_data, submitted_at').eq('card_id', cardId).order('submitted_at', { ascending: false }).limit(200);
    if (failed) throw failed;
    return res.status(200).json({ success: true, messages: (data || []).map((row: any) => ({ id: row.id, values: row.form_data || {}, sentAt: row.submitted_at })) });
  } catch (error) {
    console.error('[eCard form]', (error as Error).message);
    return res.status(500).json({ error: 'Messages could not be reached' });
  }
}
