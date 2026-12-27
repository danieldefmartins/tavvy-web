import Head from 'next/head';
import React, { useEffect, useState } from 'react';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { CardPreviewContent } from '../../../components/ecard/CardPreview';
import { ECARD_EDIT_MESSAGE, editPartFor } from '../../../lib/ecard/editTarget';
import { ECARD_PREVIEW_READY, parseECardPreviewMessage, isECardPreviewEventAllowed } from '../../../lib/ecard/previewBridge';

export default function ECardStudioPreview() {
  const [preview, setPreview] = useState<ReturnType<typeof parseECardPreviewMessage>>(null);
  const [editable, setEditable] = useState(false);
  useEffect(() => {
    setEditable(new URLSearchParams(window.location.search).get('edit') === '1' && (window.parent !== window || !!(window as any).ReactNativeWebView));
    const receive = (event: MessageEvent) => {
      if (!isECardPreviewEventAllowed(event.origin, event.source === window || event.source == null || (window.parent !== window && event.source === window.parent && event.origin === window.location.origin), window.location.origin, !!(window as any).ReactNativeWebView)) return;
      const data = parseECardPreviewMessage(event.data);
      if (data) setPreview(data);
    };
    window.addEventListener('message', receive);
    document.addEventListener('message', receive as EventListener);
    (window as any).ReactNativeWebView?.postMessage(ECARD_PREVIEW_READY);
    if (window.parent !== window) window.parent.postMessage(ECARD_PREVIEW_READY, window.location.origin);
    return () => { window.removeEventListener('message', receive); document.removeEventListener('message', receive as EventListener); };
  }, []);
  // The card never follows its own links here. In the editor a tap reports which part was touched.
  const tap = (event: React.MouseEvent<HTMLElement>) => {
    event.preventDefault();
    if (!editable || !preview) return;
    event.stopPropagation();
    const touched = { type: ECARD_EDIT_MESSAGE, part: editPartFor(event.target as Element, event.currentTarget, preview.card) };
    // The iPhone app shows this same page and receives the same message as text.
    const app = (window as any).ReactNativeWebView;
    if (app) app.postMessage(JSON.stringify(touched)); else window.parent.postMessage(touched, window.location.origin);
  };
  return <><Head><title>Card preview | Tavvy</title><meta name="robots" content="noindex,nofollow" /></Head>
    <main data-preview-scroll="true" tabIndex={0} aria-label="Card preview" onClickCapture={tap} onSubmitCapture={event => event.preventDefault()}>
      {preview ? <div className={editable ? 'editable-card' : undefined} style={{ pointerEvents: editable ? 'auto' : 'none' }}><CardPreviewContent card={preview.card} links={preview.links} /></div> : <p style={{ padding: 24, fontFamily: 'system-ui', color: '#64748b' }}>Preparing your card preview…</p>}
    </main><style jsx global>{`html,body,#__next{margin:0;height:100%;background:transparent;overflow:hidden}main{width:100%;height:100dvh;margin:0 auto;overflow-x:hidden;overflow-y:auto;overscroll-behavior-y:contain;scrollbar-width:thin;scroll-behavior:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y;outline:none}.editable-card,.editable-card *{cursor:pointer!important}.editable-card iframe,.editable-card video{pointer-events:none}@media(hover:hover){.editable-card [data-edit]:hover,.editable-card .link-btn:hover{outline:2px solid #8A05BE;outline-offset:3px;border-radius:12px}}`}</style></>;
}

export const getServerSideProps = async ({ locale }: { locale: string }) => ({
  props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) },
});
