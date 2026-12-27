/** The editor now shows the full card, so the old preview address opens it. */
import type { GetServerSideProps } from 'next';
export default function Moved() { return null; }
export const getServerSideProps: GetServerSideProps = async ({ query, locale, defaultLocale }) => ({
  redirect: { destination: `${locale && locale !== defaultLocale ? `/${locale}` : ''}${query.cardId ? `/app/ecard/${encodeURIComponent(String(query.cardId))}/edit` : '/app/ecard'}`, permanent: false },
});
