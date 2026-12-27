/** A photograph of the real card in this design and colour, made by scripts/render-ecard-designs.cjs. */
import React from 'react';
export const designPicture = (templateId: string, schemeId: string) => `/images/ecard-designs/${templateId}--${schemeId}.webp`;
export default function DesignPicture({ templateId, schemeId, alt, eager }: { templateId: string; schemeId: string; alt: string; eager?: boolean }) {
  return <span className="design-picture"><img src={designPicture(templateId, schemeId)} alt={alt} width={360} height={760} loading={eager ? 'eager' : 'lazy'} decoding="async"/>
    <style jsx>{`.design-picture{display:block;box-sizing:border-box;padding:3.2%;border-radius:13% / 6.3%;background:#17151c;box-shadow:0 1px 2px rgba(20,12,30,.12),0 18px 44px rgba(20,12,30,.16)}img{display:block;width:100%;height:auto;border-radius:10.4% / 4.95%;background:#e9e6ee}`}</style></span>;
}
