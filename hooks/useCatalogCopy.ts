import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/router';

const loaded: Record<string, Promise<Record<string, string>>> = {};
/** Names of services and categories. Long list, so it is fetched only by the forms that show it; English until then. */
export function useCatalogCopy(): (english: string) => string {
  const { locale } = useRouter(), [words, setWords] = useState<Record<string, string>>({});
  useEffect(() => {
    let active = true; setWords({}); if (!locale || locale === 'en') return;
    loaded[locale] ||= fetch(`/locales/${locale}/catalog.json`).then(response => response.ok ? response.json() : {}).catch(() => { delete loaded[locale]; return {}; });
    void loaded[locale].then(value => { if (active) setWords(value || {}); });
    return () => { active = false; };
  }, [locale]);
  return useCallback((english: string) => words[english.toLowerCase()] || english, [words]);
}
