/** Address search built for typing (Photon / OpenStreetMap), worldwide. */
export interface FoundAddress { line1: string; city: string; state: string; zip: string; country: string; place?: string; label: string; latitude: number; longitude: number }

export function toAddress(feature: any, typed = ''): FoundAddress | null {
  const p = feature?.properties || {}, [longitude, latitude] = feature?.geometry?.coordinates || [];
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  const street = p.street || (p.type === 'street' ? p.name : '') || '';
  // The map often knows the street but not the house, so keep the number the person typed.
  const number = p.housenumber || (street ? typed.match(/^\s*(\d+[a-z]?)\s/i)?.[1] : '') || '';
  const cityLike = ['city', 'town', 'village', 'district', 'locality'].includes(p.type) ? p.name : '';
  const city = p.city || p.town || p.village || cityLike || p.county || '';
  const line1 = street ? [number, street].filter(Boolean).join(' ') : (p.name && p.name !== city && p.osm_value !== 'postcode' ? p.name : '');
  const zip = p.postcode || (p.osm_value === 'postcode' ? p.name : '') || '', state = p.state || '', country = p.country || '';
  const place = p.name && street && p.type === 'house' && p.name !== number ? p.name : '';
  const tail = [line1, city, [state, zip].filter(Boolean).join(' '), p.countrycode && p.countrycode !== 'US' ? country : ''].filter(Boolean).join(', '), label = [place, tail].filter(Boolean).join(', ');
  return label ? { line1, city, state, zip, country, place, label, latitude, longitude } : null;
}
export async function searchAddress(query: string, signal?: AbortSignal): Promise<FoundAddress[]> {
  const response = await fetch(`https://photon.komoot.io/api/?${new URLSearchParams({ q: query.trim(), limit: '10', lang: 'en' })}`, { signal });
  if (!response.ok) throw new Error('Address search failed');
  const found = new Map<string, FoundAddress>();
  for (const feature of (await response.json()).features || []) { const item = toAddress(feature, query); if (item && !found.has(item.label)) found.set(item.label, item); }
  return [...found.values()].slice(0, 5);
}
export async function addressAt(latitude: number, longitude: number): Promise<FoundAddress> {
  const fallback = { line1: '', city: '', state: '', zip: '', country: '', label: `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`, latitude, longitude };
  try {
    const response = await fetch(`https://photon.komoot.io/reverse?${new URLSearchParams({ lat: String(latitude), lon: String(longitude), lang: 'en' })}`);
    const found = response.ok ? toAddress((await response.json()).features?.[0]) : null;
    return found ? { ...found, latitude, longitude } : fallback;
  } catch { return fallback; }
}
