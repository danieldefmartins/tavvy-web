import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import AuthScreen from '../../../components/auth/AuthScreen';
export default function Page() { return <AuthScreen mode="password" />; }
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
