/** Address search built for typing (Photon / OpenStreetMap), worldwide. */
const US_STATES: Record<string, string> = Object.fromEntries('Alabama:AL,Alaska:AK,Arizona:AZ,Arkansas:AR,California:CA,Colorado:CO,Connecticut:CT,Delaware:DE,District of Columbia:DC,Florida:FL,Georgia:GA,Hawaii:HI,Idaho:ID,Illinois:IL,Indiana:IN,Iowa:IA,Kansas:KS,Kentucky:KY,Louisiana:LA,Maine:ME,Maryland:MD,Massachusetts:MA,Michigan:MI,Minnesota:MN,Mississippi:MS,Missouri:MO,Montana:MT,Nebraska:NE,Nevada:NV,New Hampshire:NH,New Jersey:NJ,New Mexico:NM,New York:NY,North Carolina:NC,North Dakota:ND,Ohio:OH,Oklahoma:OK,Oregon:OR,Pennsylvania:PA,Puerto Rico:PR,Rhode Island:RI,South Carolina:SC,South Dakota:SD,Tennessee:TN,Texas:TX,Utah:UT,Vermont:VT,Virginia:VA,Washington:WA,West Virginia:WV,Wisconsin:WI,Wyoming:WY'.split(',').map(item => item.split(':') as [string, string]));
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
  const zip = p.postcode || (p.osm_value === 'postcode' ? p.name : '') || '', state = (p.countrycode === 'US' && US_STATES[p.state]) || p.state || '', country = p.country || '';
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
/** Towns and ZIP codes only, for forms where a street would be too much to ask. United States first. */
export async function searchArea(query: string, signal?: AbortSignal): Promise<FoundAddress[]> {
  const response = await fetch(`https://photon.komoot.io/api/?${new URLSearchParams({ q: query.trim(), limit: '12', lang: 'en' })}`, { signal });
  if (!response.ok) throw new Error('Area search failed');
  const found = new Map<string, FoundAddress>(), features = [...((await response.json()).features || [])].sort((a: any, b: any) => Number(b.properties?.countrycode === 'US') - Number(a.properties?.countrycode === 'US'));
  for (const feature of features) { const item = toAddress(feature); if (!item?.city) continue; const label = [item.city, [item.state, item.zip].filter(Boolean).join(' '), feature.properties?.countrycode === 'US' ? '' : item.country].filter(Boolean).join(', '); if (!found.has(label)) found.set(label, { ...item, line1: '', place: '', label }); }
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
