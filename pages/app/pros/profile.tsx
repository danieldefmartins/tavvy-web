import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import ProBusinessForm from '../../../components/pros/ProBusinessForm';

export default function Page() { return <ProBusinessForm mode="edit" />; }
export const getStaticProps = async ({ locale }: { locale: string }) => ({ props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) } });
