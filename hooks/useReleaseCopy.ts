import { useTranslation } from 'next-i18next';
import { RELEASE_COPY_KEYS, EXISTING_COPY_KEYS } from '../lib/releaseCopy';
// "See all" and "See All" are the same phrase; lowercase IDs such as "female" are left alone.
const RELEASE_ANY_CASE = Object.fromEntries(Object.entries(RELEASE_COPY_KEYS).map(([text, key]) => [text.toLowerCase(), key]));
/** Explicit UI copy only; user/place content must not be passed here. */
export function useReleaseCopy() {
 const { t, i18n } = useTranslation('common');
 return (message: string): string => {
  if ((i18n.resolvedLanguage || i18n.language || 'en').split('-')[0] === 'en') return message;
  const lower = message.toLowerCase(), exact = RELEASE_COPY_KEYS[message], any = /^[A-Z]/.test(message) ? RELEASE_ANY_CASE[lower] : undefined;
  const key = exact ? 'release.' + exact : EXISTING_COPY_KEYS[lower] || (any && 'release.' + any);
  return key ? String(t(key, { defaultValue: message })) : message;
 };
}
