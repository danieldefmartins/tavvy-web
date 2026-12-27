/** The one list of services, so a customer's words and a pro's words are always the same. */
import React, { useEffect, useMemo, useState } from 'react';
import { IoSearch } from 'react-icons/io5';
import { useCatalogCopy } from '../../hooks/useCatalogCopy';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { supabase } from '../../lib/supabaseClient';

export type Service = { id: string; name: string; slug?: string; parent_id: string | null };
export default function ServicePicker({ value, onPick, onReady }: { value?: string; onPick: (service: Service) => void; onReady?: (services: Service[]) => void }) {
  const copy = useReleaseCopy(), word = useCatalogCopy(), [services, setServices] = useState<Service[]>([]), [failed, setFailed] = useState(false), [retry, setRetry] = useState(0), [search, setSearch] = useState('');
  useEffect(() => {
    let active = true; setFailed(false);
    supabase.from('service_categories').select('id, name, slug, parent_id').eq('is_active', true).order('display_order', { ascending: true }).order('name', { ascending: true })
      .then(({ data, error }) => { if (!active) return; if (error || !data) setFailed(true); else { setServices(data as Service[]); onReady?.(data as Service[]); } });
    return () => { active = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retry]);
  const groups = useMemo(() => {
    const words = search.trim().toLowerCase();
    return services.filter(item => !item.parent_id).map(parent => ({ parent, items: services.filter(item => item.parent_id === parent.id && (!words || `${item.name} ${parent.name} ${word(item.name)} ${word(parent.name)}`.toLowerCase().includes(words))) })).filter(group => group.items.length);
  }, [services, search, word]);
  return <>
    <label className="search"><IoSearch size={20} aria-hidden /><input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder={copy('Search services')} aria-label={copy('Search services')} /></label>
    {failed && <div role="alert" className="note">{copy('Services could not be loaded.')} <button type="button" className="text" onClick={() => setRetry(n => n + 1)}>{copy('Try again')}</button></div>}
    {!failed && !services.length && <div aria-busy="true" className="chips">{Array.from({ length: 12 }, (_, i) => <span key={i} className="ghost" style={{ width: 90 + (i * 37) % 80 }} />)}</div>}
    {groups.map(({ parent, items }) => <div key={parent.id} className="group"><h2>{word(parent.name)}</h2><div className="chips">{items.map(item => <button key={item.id} type="button" className={value === item.id ? 'chip on' : 'chip'} onClick={() => onPick(item)}>{word(item.name)}</button>)}</div></div>)}
  </>;
}
