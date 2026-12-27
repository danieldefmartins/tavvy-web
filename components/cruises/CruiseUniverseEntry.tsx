import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import AppLayout from '../AppLayout';
import StepForm from '../StepForm';
import ToolHeader from '../ToolHeader';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { CruiseShipDetail } from '../../lib/cruises/catalog';
import { getCruiseShip } from '../../lib/cruises/service';
import CruiseReviewPanel from './CruiseReviewPanel';
import CruiseShipView from './CruiseShipView';

export default function CruiseUniverseEntry({ slug, universeId, initialDetail = null, initialError = '' }: { slug?: string; universeId?: string; initialDetail?: CruiseShipDetail | null; initialError?: string }) {
  const copy = useReleaseCopy(), router = useRouter();
  const [detail, setDetail] = useState<CruiseShipDetail | null>(initialDetail), [error, setError] = useState(!!initialError), [loading, setLoading] = useState(!initialDetail && !initialError), [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!slug && !universeId) return;
    if (retry === 0 && initialDetail && (initialDetail.ship.slug === slug || initialDetail.ship.universe_id === universeId)) { setDetail(initialDetail); setError(false); setLoading(false); return; }
    let active = true; setLoading(true); setError(false);
    void getCruiseShip(universeId ? { universeId } : { slug: slug! }).then(value => { if (active) setDetail(value); }).catch(() => { if (active) setError(true); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [slug, universeId, retry, initialDetail]);
  if (!loading && !error && detail) return <CruiseShipView detail={detail} reviews={<CruiseReviewPanel ship={detail.ship} />} />;
  const list = () => void router.push('/app/cruises', undefined, { locale: router.locale });
  return <AppLayout><ToolHeader title="Cruises" onBack={list} /><StepForm step={0} of={0} onBack={() => {}} onClose={() => {}}><section>
    {loading ? <p className="hint" role="status">{copy('Loading…')}</p>
      : error ? <><p className="note" role="alert">{copy('We could not load this. Check your internet and try again.')}</p><button type="button" className="text" onClick={() => setRetry(retry + 1)}>{copy('Try again')}</button></>
      : <><h1>{copy('This ship is no longer listed')}</h1><button type="button" className="main" onClick={list}>{copy('See other ships')}</button></>}
  </section></StepForm></AppLayout>;
}
