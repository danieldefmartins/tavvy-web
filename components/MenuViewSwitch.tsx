import React from 'react';
import Link from 'next/link';

/** Text | Photos: the two menus every restaurant has. Hidden when a verified owner keeps only one. */
export default function MenuViewSwitch({ placeId, current, dark }: { placeId: string; current: 'text' | 'photos'; dark?: boolean }) {
  const item = (on: boolean): React.CSSProperties => ({
    minHeight: 40, padding: '0 14px', display: 'inline-flex', alignItems: 'center', borderRadius: 20, fontSize: 14, fontWeight: 600, textDecoration: 'none',
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    color: dark ? (on ? '#111' : '#fff') : on ? '#fff' : '#28251F', background: on ? (dark ? '#fff' : '#28251F') : 'transparent',
  });
  return <nav aria-label="Menu type" data-menu-switch style={{ display: 'inline-flex', flexShrink: 0, padding: 2, borderRadius: 24, border: `1px solid ${dark ? 'rgba(255,255,255,.28)' : 'rgba(40,37,31,.22)'}`, background: dark ? 'rgba(0,0,0,.45)' : 'transparent' }}>
    <Link href={`/place/${placeId}/menu?view=list`} replace style={item(current === 'text')} aria-label="Text menu" aria-current={current === 'text' ? 'page' : undefined}>Text</Link>
    <Link href={`/place/${placeId}/menu-gallery`} replace style={item(current === 'photos')} aria-label="Photo menu" aria-current={current === 'photos' ? 'page' : undefined}>Photos</Link>
  </nav>;
}
