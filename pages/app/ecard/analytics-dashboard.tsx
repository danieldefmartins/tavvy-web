/** Visits and messages live on each card now. */
import type { GetServerSideProps } from 'next';
export default function Moved() { return null; }
export const getServerSideProps: GetServerSideProps = async ({ locale, defaultLocale }) => ({
  redirect: { destination: `${locale && locale !== defaultLocale ? `/${locale}` : ''}${'/app/ecard'}`, permanent: false },
});
