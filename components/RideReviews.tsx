import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import PlaceReviewGrid from './PlaceReviewGrid';
import { useReleaseCopy } from '../hooks/useReleaseCopy';
import { loadReviewSummaries } from '../lib/reviewSummaryLoader';
import { buildPlaceReviewSummary, PlaceReviewSummary } from '../lib/placeReviewSummary';

/** The same short answer as every other place, from the ride's recent reviews. */
export default function RideReviews({ id, subcategory }: { id: string; subcategory?: string }) {
  const router = useRouter();
  const copy = useReleaseCopy();
  const subject = { id, category: 'attraction', subcategory };
  const [summary, setSummary] = useState<PlaceReviewSummary>(() => buildPlaceReviewSummary(null, subject, 'loading'));
  useEffect(() => {
    let current = true;
    setSummary(buildPlaceReviewSummary(null, subject, 'loading'));
    void loadReviewSummaries([subject]).then(result => { if (current) setSummary(result[id]); });
    return () => { current = false; };
  }, [id, subcategory]);
  const seeAll = () => router.push(`/app/place/${encodeURIComponent(id)}`);
  return <PlaceReviewGrid mode="answer" summary={summary} onOpen={seeAll} action={<button type="button" onClick={seeAll} style={{ minHeight: 44, border: 0, background: 'transparent', color: 'inherit', font: 'inherit', fontSize: 15, fontWeight: 600, cursor: 'pointer' }}>{copy('See experiences')}</button>} />;
}
