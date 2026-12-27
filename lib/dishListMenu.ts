/**
 * Some restaurants have a plain dish list but no menu set up by an owner. This turns that list into a
 * full menu, so they get the text and the illustrated menu too. Read only: nothing is saved, and a
 * menu made by the owner always comes first. Same file on web and mobile.
 */
const SECTIONS: { key: string; name: string }[] = [
  { key: 'appetizer', name: 'Starters' }, { key: 'main', name: 'Mains' }, { key: 'side', name: 'Sides' },
  { key: 'dessert', name: 'Desserts' }, { key: 'drink', name: 'Drinks' },
];
export function buildDishListMenu(placeId: string, rows: any[]) {
  const menu = { id: `dishes-${placeId}`, name: 'Menu', style: 'elegant_ivory', photo_gallery_enabled: true, cover_image_url: null, show_cover: false,
    happy_hour_enabled: false, happy_hour_text: null, happy_hour_times: null, chef_recommendation_id: null, dish_of_day_id: null,
    promo_banner_text: null, promo_banner_enabled: false, seasonal_special_text: null, seasonal_special_enabled: false, welcome_message: null, tagline: null };
  const known = new Set(SECTIONS.map(section => section.key));
  const others = [...new Set(rows.map(row => row.category || 'More'))].filter(key => !known.has(key)).map(key => ({ key, name: key }));
  const categories = [...SECTIONS, ...others].map((section, index) => ({
    id: `${menu.id}-${section.key}`, name: section.name, description: null, image_url: null, meal_period: null, sort_order: index,
    items: rows.filter(row => (row.category || 'More') === section.key).map((row, order) => ({
      id: row.id, name: row.item_name, description: row.description, price: row.price == null ? null : Number(row.price), price_label: null, image_url: row.image_url,
      dietary_tags: row.dietary_tags || [], linked_photo_ids: [], calories: null, order_url: null, is_popular: false, is_new: false, is_available: true, sort_order: order,
      category_id: `${menu.id}-${section.key}`, category_name: section.name, meal_period: null,
    })),
  })).filter(category => category.items.length);
  return { menu, categories, items: categories.flatMap(category => category.items) };
}
export async function loadDishListMenu(db: any, placeId: string) {
  const { data, error } = await db.from('restaurant_menu_items').select('id,item_name,description,price,category,dietary_tags,image_url').eq('place_id', placeId).eq('is_available', true).order('item_name').limit(500);
  if (error) throw error;
  return data?.length ? buildDishListMenu(placeId, data) : null;
}
/** Whether a place page should offer a menu at all. */
export async function placeHasMenu(db: any, placeId: string): Promise<boolean> {
  const { data } = await db.from('menus').select('id').eq('place_id', placeId).eq('is_active', true).limit(1).maybeSingle();
  if (data) return true;
  const { data: dishes } = await db.from('restaurant_menu_items').select('id').eq('place_id', placeId).eq('is_available', true).limit(1);
  return !!dishes?.length;
}
