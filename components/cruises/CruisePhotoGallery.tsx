/** More photos of the ship. Nothing is shown when the photo at the top is the only one. */
import React, { useEffect, useState } from 'react';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { CruiseGalleryPhoto, galleryWithCover } from '../../lib/cruises/gallery';
import { getCruiseGallery } from '../../lib/cruises/service';

export default function CruisePhotoGallery({ shipId, cover }: { shipId: string; cover: { url: string; alt: string } | null }) {
  const copy = useReleaseCopy(), [photos, setPhotos] = useState<CruiseGalleryPhoto[]>([]), [error, setError] = useState(false), [retry, setRetry] = useState(0), [limit, setLimit] = useState(12);
  useEffect(() => { let active = true; setPhotos([]); setError(false); setLimit(12); getCruiseGallery(shipId).then(rows => { if (active) setPhotos(rows); }).catch(() => { if (active) setError(true); }); return () => { active = false; }; }, [shipId, retry]);
  const all = galleryWithCover(photos, cover), only = all.length === 1 && !!cover && all[0].url === cover.url && !all[0].caption;
  if (!error && (!all.length || only)) return null;
  return <div className="ship-photos"><h2>{copy('Photos')}</h2>
    {!only && all.length > 0 && <div className="grid">{all.slice(0, limit).map(photo => <figure key={photo.id}><a href={photo.url} target="_blank" rel="noopener noreferrer" aria-label={photo.alt || copy('Photo')}><img loading="lazy" src={photo.url} alt={photo.alt} /></a>{photo.caption && <figcaption>{photo.caption}</figcaption>}</figure>)}</div>}
    {all.length > limit && <button type="button" className="main soft" onClick={() => setLimit(limit + 12)}>{copy('Show more')}</button>}
    {error && <p className="note" role="alert">{copy('Photos could not be loaded.')} <button type="button" className="text" onClick={() => setRetry(retry + 1)}>{copy('Try again')}</button></p>}
    <style jsx global>{`
.ship-photos .grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.ship-photos figure{margin:0;min-width:0}.ship-photos a{display:block}.ship-photos img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:18px;background:var(--panel)}.ship-photos figcaption{padding:8px 4px;font-size:15px;line-height:1.4;color:var(--muted)}.ship-photos .main{display:block;margin-inline:auto}.ship-photos .note .text{padding:0}
@media(min-width:760px){.ship-photos .grid{grid-template-columns:repeat(4,minmax(0,1fr))}}
    `}</style></div>;
}
