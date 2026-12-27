import type { CruiseFact, CruiseFactKey, CruiseKind, CruiseSource, CruiseVenueKind } from '../../lib/cruises/catalog';
/** Plain names for ship data. Everything here is shown through copy(), or through the catalog for kinds of places. */
export const SHIP_KIND: Record<CruiseKind, string> = { ocean: 'Ocean', river: 'River', expedition: 'Expedition' };
export const SHIP_SIZE = { under150: 'Small', '150to250': 'Medium', over250: 'Large' } as const;
export const SHIP_YEAR = { '2020plus': '2020 or newer', '2010s': '2010 to 2019', before2010: 'Before 2010' } as const;
export const SHIP_GUESTS = { family_activities: 'Families', adults_only: 'Adults only' } as const;
export const SHIP_STATUS = { operating: 'Already sailing', announced: 'Not sailing yet' } as const;
export const VENUE_KIND: Record<CruiseVenueKind, string> = { restaurant: 'Restaurant', cafe: 'Cafe', bar: 'Bar', shop: 'Shop', theatre: 'Theater', entertainment: 'Entertainment', pool: 'Pool', spa: 'Spa', fitness: 'Fitness', kids_club: 'Kids club', other: 'Other' };
export const PROGRAM_KIND: Record<string, string> = { show: 'Show', music: 'Music', enrichment: 'Talks and classes', activity: 'Activity' };
export const SHIP_FACTS: Record<CruiseFactKey, string> = {
  year_built: 'Year built', entered_service: 'First sailed', last_refurbished: 'Last big update', length_m: 'Length',
  gross_tonnage: 'Space inside (gross tonnage)', guests_double_occupancy: 'Guests with two in each cabin', guests_lower_berths: 'Guests in regular beds only', guests_maximum: 'Most guests it can carry',
  crew: 'Crew', decks_total: 'Decks', decks_passenger: 'Decks for guests', restaurants: 'Restaurants', dining_outlets: 'Places to eat', cafes: 'Cafes', bars: 'Bars', shops: 'Shops', pools: 'Pools',
  deck_plan_url: 'Deck map', accessibility_url: 'Accessibility',
};
/** The few facts most people look for first. */
export const MAIN_FACTS: CruiseFactKey[] = ['year_built', 'guests_double_occupancy', 'guests_lower_berths', 'guests_maximum', 'decks_passenger'];
export const cruiseDay = (day: string, locale?: string) => new Date(day).toLocaleDateString(locale, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
/** Every source behind what is on the screen, once each. */
export const sourcesOf = (items: { source_ids: string[] }[], sources: CruiseSource[]) => { const ids = new Set(items.flatMap(item => item.source_ids)); return sources.filter(source => ids.has(source.id)); };
/** "example.com/ships/age": tells two pages of the same company apart. */
export const shortUrl = (url: string) => { try { const page = new URL(url); return (page.hostname.replace(/^www\./, '') + page.pathname).replace(/\/$/, ''); } catch { return ''; } };
export const metersAndFeet = (fact: CruiseFact, shown: string, locale?: string) => ({ meters: shown, feet: Math.round(Number(fact.value) / 0.3048).toLocaleString(locale) });
