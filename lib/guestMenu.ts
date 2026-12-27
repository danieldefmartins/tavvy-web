/** What guests see of a restaurant's menu. The text menu, the photo menu and table ordering all read it from here. */
import { loadDishListMenu } from './dishListMenu';
import { demoMenu, isDemoRestaurant, readDemoCategories } from './demoRestaurant';
import { readDemoMenuAppearance } from './menuAppearance';
import { DIETARY_FILTERS } from './placePresentation';
import { supabase } from './supabaseClient';

export type GuestDish = { id: string; name: string; description: string | null; price: number | null; price_label: string | null; image_url: string | null; is_popular: boolean; is_new: boolean; dietary_tags: string[] | null; calories: number | null; order_url: string | null; category_id: string; category_name: string; meal_period: string | null };
export type GuestSection = { id: string; name: string; description: string | null; meal_period: string | null; items: GuestDish[] };
export type GuestMenuInfo = { id: string; name: string; style: string | null; photo_gallery_enabled?: boolean; cover_image_url: string | null; show_cover: boolean; happy_hour_enabled: boolean; happy_hour_text: string | null; happy_hour_times: string | null; chef_recommendation_id: string | null; dish_of_day_id: string | null; promo_banner_text: string | null; promo_banner_enabled: boolean; seasonal_special_text: string | null; seasonal_special_enabled: boolean; welcome_message: string | null; tagline: string | null };
/** `ours` = we named the sections ourselves (a plain dish list), so those names can be translated. */
export type GuestMenu = { placeName: string; menu: GuestMenuInfo | null; sections: GuestSection[]; ours: boolean };

export const PERIODS: [string, string][] = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'], ['all_day', 'All day']];
const TAGS: Record<string, string> = { ...Object.fromEntries(DIETARY_FILTERS.map(({ key, label }) => [key, label])), gf: 'Gluten-free', spicy: 'Spicy', spicy_2: 'Spicy', spicy_3: 'Very spicy' };
/** Words for a dish's tags. A tag we do not know is shown the way the restaurant wrote it. */
export const dishTags = (tags: string[] | null | undefined, copy: (text: string) => string) => (tags || []).map(tag => { const known = TAGS[tag.toLowerCase().replace(/-/g, '_')]; return known ? copy(known) : tag.replace(/[_-]/g, ' '); });
export const inPeriod = (row: { meal_period: string | null }, period: string) => !period || row.meal_period === period || row.meal_period === 'all_day' || !row.meal_period;
export const periodsOf = (sections: GuestSection[]) => PERIODS.filter(([key]) => sections.some(section => section.meal_period === key));
export const money = (value: number, locale = 'en') => new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' }).format(value);
export const dishPrice = (dish: { price: number | null; price_label: string | null }, locale?: string) => dish.price_label || (dish.price === null || dish.price === undefined ? '' : money(Number(dish.price), locale));

/** The menu, or `menu: null` when the restaurant has none. Throws when it could not be read: that is not the same as having no menu. */
export async function loadGuestMenu(placeId: string): Promise<GuestMenu> {
  const fill = (rows: any[]): GuestSection[] => rows.map(row => ({ ...row, items: row.items.map((item: any) => ({ ...item, category_id: row.id, category_name: row.name, meal_period: row.meal_period })) }));
  if (isDemoRestaurant(placeId)) return { placeName: 'Trattoria Tavvy', menu: { ...demoMenu, ...readDemoMenuAppearance() }, sections: fill(readDemoCategories()), ours: false };
  const [place, menus] = await Promise.all([
    supabase.from('places').select('name').eq('id', placeId).maybeSingle(),
    supabase.from('menus').select('*').eq('place_id', placeId).eq('is_active', true).order('created_at', { ascending: false }).limit(1),
  ]);
  if (place.error) throw place.error; if (menus.error) throw menus.error;
  const placeName = place.data?.name || '', menu = menus.data?.[0];
  if (!menu) {
    const list = await loadDishListMenu(supabase, placeId);
    return list ? { placeName, menu: list.menu as GuestMenuInfo, sections: fill(list.categories), ours: true } : { placeName, menu: null, sections: [], ours: false };
  }
  const sections = await supabase.from('menu_categories').select('*').eq('menu_id', menu.id).order('sort_order', { ascending: true }); if (sections.error) throw sections.error;
  const ids = (sections.data || []).map((row: any) => row.id); if (!ids.length) return { placeName, menu, sections: [], ours: false };
  const dishes = await supabase.from('menu_items').select('*').in('category_id', ids).eq('is_available', true).order('sort_order', { ascending: true }); if (dishes.error) throw dishes.error;
  return { placeName, menu, sections: fill(sections.data.map((row: any) => ({ ...row, items: (dishes.data || []).filter((dish: any) => dish.category_id === row.id) }))), ours: false };
}
