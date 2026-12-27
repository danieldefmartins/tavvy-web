/** A mobile business that has no full Tavvy page yet. The rest go straight to their place page. */
import React, { useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import AppLayout from '../../../components/AppLayout';
import { OnTheGoStatusContent } from '../../../components/OnTheGoStatus';
import StepForm from '../../../components/StepForm';
import ToolHeader from '../../../components/ToolHeader';
import { useCatalogCopy } from '../../../hooks/useCatalogCopy';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
import { safeBusinessUrl } from '../../../lib/onthego';
import { useOnTheGoDetails } from '../../../lib/useOnTheGoDetails';

export default function MobileBusinessPage() {
  const router = useRouter(), id = typeof router.query.id === 'string' ? router.query.id : undefined, copy = useReleaseCopy(), word = useCatalogCopy();
  const state = useOnTheGoDetails({ tavvyPlaceId: id }), place = state.data?.place, full = place?.canonical_place_id;
  useEffect(() => { if (full && id) void router.replace(`/app/place/${full}?mobile=${encodeURIComponent(id)}`, undefined, { locale: router.locale }); }, [full, id]);
  const photos = [...new Set([place?.cover_image_url, ...(place?.photos || [])].map(url => safeBusinessUrl(url)).filter((url): url is string => !!url))];
  return <AppLayout><Head><title>{`${place?.name || copy('On The Go')} | Tavvy`}</title></Head><ToolHeader title="On The Go" /><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section className="on">
    {!id || state.loading || full ? <p className="hint" role="status">{copy('Loading…')}</p>
      : state.error ? <><p className="note" role="alert">{copy('We could not load this. Check your internet and try again.')}</p><button type="button" className="main" onClick={state.retry}>{copy('Try again')}</button></>
      : !place ? <><h1>{copy('This business is no longer here')}</h1><Link className="main" href="/app/onthego">{copy('See who is out')}</Link></>
      : <>{photos[0] && <img className="cover" src={photos[0]} alt="" />}<h1>{place.name}</h1><p className="lead">{word(place.tavvy_subcategory || place.tavvy_category || 'Mobile Services')}</p>{place.description && <p className="about">{place.description}</p>}<OnTheGoStatusContent data={state.data!} loadMore={state.loadMore} />{photos.slice(1).map(url => <img className="cover" key={url} src={url} alt="" loading="lazy" />)}</>}
  </section></StepForm></AppLayout>;
}
export async function getServerSideProps({ locale }: { locale: string }) { return { props: { ...(await serverSideTranslations(locale || 'en', ['common'])) } }; }
