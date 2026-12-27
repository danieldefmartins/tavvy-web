/** GET /api/og/[slug]: the picture shown when someone shares a card link. */
import type { NextApiRequest, NextApiResponse } from 'next';
import { createClient } from '@supabase/supabase-js';
import { renderShareImage } from '../../../lib/ecard/shareImage';

const FIELDS = 'full_name, title, company, city, state, profile_photo_url, slug, template_id, color_scheme_id, gradient_color_1, gradient_color_2, party_name, office_running_for, ballot_number, region';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.status(405).json({ error: 'Method not allowed' });
  const { slug } = req.query;
  if (!slug || typeof slug !== 'string') return res.status(400).json({ error: 'Slug is required' });
  try {
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || '', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '');
    let { data: card, error } = await supabase.from('digital_cards').select(FIELDS).eq('slug', slug).eq('is_published', true).maybeSingle();
    if (error) throw new Error(error.message);
    if (!card) {
      const { data: domain } = await supabase.from('custom_domains').select('card_id').eq('domain', slug).maybeSingle();
      if (domain) card = (await supabase.from('digital_cards').select(FIELDS).eq('id', domain.card_id).eq('is_published', true).maybeSingle()).data;
    }
    if (!card) return res.status(404).json({ error: 'Card not found' });
    const png = await renderShareImage(card);
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
    return res.status(200).send(png);
  } catch (error) {
    // A shared link should never show a broken picture.
    console.error('[og card]', (error as Error).message);
    res.setHeader('Cache-Control', 'no-store');
    return res.redirect(302, '/og-image.png');
  }
}
