import Head from 'next/head';
import Link from 'next/link';
import { useTranslation } from 'next-i18next';
import { useThemeContext } from '../../contexts/ThemeContext';

/**
 * No card to show. `missing`: nothing lives at this address (404). Otherwise the page could not be read
 * right now (503) and trying again may work, so it never says the card is gone.
 * The words are existing translations; this file has no other imports on purpose (see ecard-public-availability.test).
 */
export default function PublicCardUnavailable({ missing = false }: { missing?: boolean }) {
  const { t } = useTranslation('common');
  const { isDark } = useThemeContext();
  const title = t(missing ? 'release.day21' : 'errors.generic'), link = isDark ? '#d9a8f5' : '#6c2496';
  const main = { display: 'grid', placeItems: 'center', width: '100%', minHeight: 54, border: 0, borderRadius: 17, background: isDark ? '#8a3bb8' : '#6c2496', color: '#fff', font: 'inherit', fontSize: 17, fontWeight: 700, textDecoration: 'none', cursor: 'pointer' } as const;
  const quiet = { display: 'inline-block', marginTop: 8, padding: 12, color: link, fontSize: 17, fontWeight: 700, textDecoration: 'none' } as const;
  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: isDark ? '#111018' : '#f7f7fa', color: isDark ? '#f8fafc' : '#202124' }}>
      <Head><title>{`${title} | Tavvy`}</title><meta name="robots" content="noindex" /></Head>
      <section role={missing ? undefined : 'alert'} style={{ width: '100%', maxWidth: 400, textAlign: 'center' }}>
        <h1 style={{ fontSize: 30, lineHeight: 1.14, letterSpacing: '-.03em', fontWeight: 700, margin: '0 0 24px' }}>{title}</h1>
        {missing ? <>
          <Link href="/app" style={main}>{t('release.hlp-32')}</Link>
          <Link href="/ecard" style={quiet}>{t('release.createECard')}</Link>
        </> : <>
          <p style={{ fontSize: 17, lineHeight: 1.5, margin: '-12px 0 24px' }}>{t('errors.serverError')}</p>
          <button type="button" onClick={() => window.location.reload()} style={main}>{t('common.retry')}</button>
          <Link href="/app" style={quiet}>{t('navigation.home')}</Link>
        </>}
      </section>
    </main>
  );
}
