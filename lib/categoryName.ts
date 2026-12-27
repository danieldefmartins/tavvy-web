/** "[Landmarks and Outdoors > Beach]", "['Health > Doctor\'s Office'" and "coffee_shop" become "Beach", "Doctor's Office" and "Coffee shop". */
export function categoryName(raw?: string | null): string {
  const first = (raw || '').replace(/\\/g, '').split(/['"]\s*,\s*['"]|\]\s*,/)[0];
  const text = first.split('>').at(-1)!.replace(/[\[\]"]/g, '').replace(/^\s*'|'\s*$/g, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim().replace(/\b(rv|atv|bbq|atm)\b/gi, word => word.toUpperCase());
  return text ? text[0].toUpperCase() + text.slice(1) : '';
}
