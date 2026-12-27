/** Miles or kilometers: chosen in Settings, otherwise a good guess from the person's own device. */
const KEY = 'tavvy-distance-unit';
export type DistanceUnit = 'miles' | 'kilometers';
export function distanceUnit(): DistanceUnit {
  if (typeof window === 'undefined') return 'miles';
  try { const saved = localStorage.getItem(KEY); if (saved) return saved.startsWith('k') ? 'kilometers' : 'miles'; } catch { /* private window */ }
  return /-(US|GB|LR|MM)$/i.test(navigator.language || '') || navigator.language === 'en' ? 'miles' : 'kilometers';
}
export function saveDistanceUnit(unit: DistanceUnit) { try { localStorage.setItem(KEY, unit); } catch { /* private window */ } }
export function formatDistance(meters?: number | null, unit = distanceUnit()): string {
  if (typeof meters !== 'number' || !Number.isFinite(meters) || meters <= 0) return '';
  if (unit === 'kilometers') return meters < 1000 ? `${Math.max(10, Math.round(meters / 10) * 10)} m` : `${(meters / 1000).toFixed(1)} km`;
  const miles = meters / 1609.34;
  return miles < 0.1 ? `${Math.round(miles * 5280)} ft` : `${miles.toFixed(1)} mi`;
}
