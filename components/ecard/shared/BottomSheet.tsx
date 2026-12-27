/** One sheet for every eCard task: slides up on phones, sits in the middle on wide screens. */
import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { IoClose } from 'react-icons/io5';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';

export default function BottomSheet({ title, onClose, children, isDark = false }: { title: string; onClose: () => void; children: React.ReactNode; isDark?: boolean }) {
  const copy = useReleaseCopy();
  const panel = useRef<HTMLDivElement>(null), close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null, overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); close.current(); return; }
      if (event.key !== 'Tab') return;
      const items = Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),a[href]') || []);
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = overflow; previous?.focus?.({ preventScroll: true }); };
  }, []);
  return createPortal(<div className={`sheet-backdrop ${isDark ? 'dark' : ''}`} onClick={() => close.current()}>
    <div ref={panel} className="sheet-panel" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} onClick={event => event.stopPropagation()}>
      <div className="sheet-top"><h2>{title}</h2><button type="button" onClick={() => close.current()} aria-label={copy('Close')}><IoClose size={22} aria-hidden="true"/></button></div>
      {children}
    </div>
    <style jsx>{`
      .sheet-backdrop{--sheet:#fff;--sheet-text:#202124;--sheet-muted:#5f6673;--sheet-soft:#f3f2f6;position:fixed;inset:0;z-index:10000;display:flex;align-items:flex-end;justify-content:center;background:rgba(15,12,20,.5);animation:sheet-fade .18s ease-out}
      .sheet-backdrop.dark{--sheet:#1d1a26;--sheet-text:#f5f3f7;--sheet-muted:#b8b1c3;--sheet-soft:#2b2636}
      .sheet-panel{box-sizing:border-box;width:100%;max-width:480px;max-height:92dvh;overflow:auto;overscroll-behavior:contain;background:var(--sheet);color:var(--sheet-text);border-radius:28px 28px 0 0;padding:18px 20px calc(20px + env(safe-area-inset-bottom));outline:none;animation:sheet-up .28s cubic-bezier(.2,.8,.2,1)}
      .sheet-top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px}.sheet-top h2{font-size:21px;line-height:1.25;letter-spacing:-.02em;margin:0}
      .sheet-top button{display:flex;align-items:center;justify-content:center;width:44px;height:44px;flex:none;border:0;border-radius:22px;background:var(--sheet-soft);color:inherit;cursor:pointer}
      @keyframes sheet-up{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}@keyframes sheet-fade{from{opacity:0}to{opacity:1}}
      @media(min-width:640px){.sheet-backdrop{align-items:center;padding:24px}.sheet-panel{border-radius:28px;padding-bottom:24px}}
      @media(prefers-reduced-motion:reduce){.sheet-backdrop,.sheet-panel{animation:none}}
    `}</style>
  </div>, document.body);
}
