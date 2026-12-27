import lookup from '@photostructure/tz-lookup';
/** The place's own clock, worked out from where it is, so "open now" is right for travelers too. */
export function placeTimeZone(latitude?: unknown, longitude?: unknown): string | undefined {
  const lat = Number(latitude), lng = Number(longitude);
  if (latitude == null || longitude == null || !Number.isFinite(lat) || !Number.isFinite(lng) || (!lat && !lng)) return undefined;
  try { return lookup(lat, lng); } catch { return undefined; }
}
