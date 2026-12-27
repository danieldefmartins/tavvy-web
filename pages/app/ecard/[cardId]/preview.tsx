/** The editor now shows the full card, so the old preview address opens it. */
import type { GetServerSideProps } from 'next';
export default function Moved() { return null; }
export const getServerSideProps: GetServerSideProps = async ({ params, locale, defaultLocale }) => ({
  redirect: { destination: `${locale && locale !== defaultLocale ? `/${locale}` : ''}${`/app/ecard/${encodeURIComponent(String(params?.cardId || ''))}/edit`}`, permanent: false },
});
