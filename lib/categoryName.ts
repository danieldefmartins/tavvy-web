/** "[Landmarks and Outdoors > Beach]" and "coffee_shop" become "Beach" and "Coffee shop". */
export const categoryName = (raw?: string | null) => {
  const text = (raw || '').split('>').at(-1)!.replace(/[\[\]"]/g, '').replace(/_/g, ' ').trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
};
