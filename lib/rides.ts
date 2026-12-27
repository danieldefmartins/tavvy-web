/**
 * What counts as a ride. The "attraction" category also holds thousands of imported listings (farms,
 * stables, bridges); only real theme park rides and shows carry one of these types.
 */
export const RIDE_TYPES = ['thrill_rides', 'family_rides', 'dark_rides', 'water_rides', 'simulators', 'interactive', 'shows', 'characters', 'explore', 'animals'];
/** Shown, marked "Illustration", when a ride has no photo of its own. */
export const RIDE_ILLUSTRATION = 'https://tavvy.com/images/features-v2/rides.jpg';
type RideLike = { id: string; subcategory?: string; cover_image_url?: string };
/** The large card on top: a thrill ride with its own photo, then anything with a photo. */
export function pickFeaturedRide<T extends RideLike>(rides: T[]): T | undefined {
  return rides.find(ride => ride.cover_image_url && ride.subcategory === 'thrill_rides') || rides.find(ride => ride.cover_image_url) || rides[0];
}
/** Rides with their own photo come first, so the page does not open on a wall of the same illustration. */
export function orderRides<T extends RideLike>(rides: T[]): T[] {
  return [...rides.filter(ride => ride.cover_image_url), ...rides.filter(ride => !ride.cover_image_url)];
}
