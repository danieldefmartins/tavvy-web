/** Table ordering: add the tables, set the tax, then start taking orders. */
import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoChevronForward, IoReceiptOutline } from 'react-icons/io5';
import RestaurantOwnerLayout from '../../../components/RestaurantOwnerLayout';
import { useReleaseCopy } from '../../../hooks/useReleaseCopy';
import { configureOrdering, setOrderingTable } from '../../../lib/orderService';
import { supabase } from '../../../lib/supabaseClient';

export default function OrderingSettings() {
    const router = useRouter(), id = typeof router.query.id === 'string' ? router.query.id : '';
    const copy = useReleaseCopy();
    const [allowed, setAllowed] = useState(false), [loading, setLoading] = useState(true), [error, setError] = useState(''), [message, setMessage] = useState(''), [enabled, setEnabled] = useState(false), [tax, setTax] = useState(''), [tables, setTables] = useState<{
        id: string;
        table_number: string;
        is_active: boolean;
    }[]>([]), [table, setTable] = useState(''), [qrTable, setQrTable] = useState(''), [busy, setBusy] = useState(false), [spot, setSpot] = useState<'tables' | 'orders'>('orders');
    const qrElement = useRef<HTMLDivElement>(null), qr = useRef<any>(null);
    const load = async (tablesOnly = false) => { if (!id)
        return; try {
        const { data: access, error: e } = await supabase.rpc('has_verified_restaurant_claim', { p_place_id: id });
        if (e || !access)
            throw new Error('Sign in with a verified restaurant owner account.');
        setAllowed(true);
        const [settings, rows] = await Promise.all([supabase.from('place_ordering_settings').select('*').eq('place_id', id).maybeSingle(), supabase.from('restaurant_tables').select('id,table_number,is_active').eq('place_id', id).order('table_number')]);
        if (settings.error || rows.error)
            throw new Error('Your table settings could not load. Please try again.');
        // Adding a table must not undo a tax or a switch that is not saved yet.
        if (!tablesOnly) { setEnabled(!!settings.data?.enabled); setTax(settings.data?.tax_basis_points === null || settings.data?.tax_basis_points === undefined ? '' : String(settings.data.tax_basis_points / 100)); }
        setTables(rows.data || []);
    }
    catch (e) {
        setError(e instanceof Error ? e.message : 'Your table settings could not load. Please try again.');
    }
    finally {
        setLoading(false);
    } };
    useEffect(() => { void load(); }, [id]);
    useEffect(() => { let cancelled = false; if (!qrTable)
        return; import('qr-code-styling').then(({ default: QRCode }) => { if (cancelled || !qrElement.current)
        return; qrElement.current.innerHTML = ''; qr.current = new QRCode({ width: 220, height: 220, type: 'svg', data: `https://tavvy.com/place/${id}/order?table=${encodeURIComponent(qrTable)}`, margin: 12, qrOptions: { errorCorrectionLevel: 'M' } }); qr.current.append(qrElement.current); }); return () => { cancelled = true; }; }, [qrTable, id]);
    const save = async () => { setSpot('orders'); const rate = Number(tax); if (!tax.trim() || !Number.isFinite(rate) || rate < 0 || rate > 100 || Math.abs(rate * 10000 - Math.round(rate * 10000)) > .00001) {
        setMessage(''); setError('Write the tax as a number from 0 to 100. Write 0 if you charge no tax.');
        return;
    } setBusy(true); setError(''); setMessage(''); try {
        await configureOrdering(id, enabled, Math.round(rate * 1000000) / 10000);
        setMessage(enabled ? 'Saved. Guests can order from your tables.' : 'Saved. You are not taking orders now.');
        await load();
    }
    catch (e) {
        setError((e as Error).message);
    }
    finally {
        setBusy(false);
    } };
    const updateTable = async (number: string, active: boolean) => { setSpot('tables'); setBusy(true); setError(''); setMessage(''); try {
        await setOrderingTable(id, number, active);
        setTable('');
        await load(true);
    }
    catch (e) {
        setError((e as Error).message);
    }
    finally {
        setBusy(false);
    } };
    const said = <>{error && <p className="note" role="alert">{copy(error)}</p>}{message && <p className="note" role="status">{copy(message)}</p>}</>;
    return <RestaurantOwnerLayout title={copy('Table ordering')} back={`/app/business/${id}`}><h1>{copy('Table ordering')}</h1>
      {loading ? <p className="hint" role="status">{copy('Loading…')}</p> : !allowed ? <>{said}<Link className="main" href={`/app/login?returnUrl=${encodeURIComponent(router.asPath)}`}>{copy('Sign in')}</Link><Link className="text skip" href={`/app/business/${id}`}>{copy('Your restaurant')}</Link></> : <>
        <p className="lead">{copy('Guests scan the code on their table and order from their phone. They pay you, not Tavvy.')}</p>
        <Link href={`/place/${id}/dashboard`} className="kind"><span className="sq"><IoReceiptOutline size={22} aria-hidden /></span><span className="tx"><b>{copy('Kitchen orders')}</b><small>{copy('Orders from your tables show up here.')}</small></span><IoChevronForward size={18} aria-hidden /></Link>
        <h2>{copy('Your tables')}</h2>
        {!!tables.length && <div className="list">{tables.map(row => <div className="box table" key={row.id}><div className="top"><b>{copy('Table')} {row.table_number}</b>{!row.is_active && <span className="hint">{copy('Off')}</span>}</div><div className="chips">{row.is_active && <button type="button" className={qrTable === row.table_number ? 'chip on' : 'chip'} aria-expanded={qrTable === row.table_number} onClick={() => setQrTable(qrTable === row.table_number ? '' : row.table_number)}>{copy('QR code')}</button>}<button type="button" className="chip" disabled={busy} onClick={() => { if (row.is_active && qrTable === row.table_number) setQrTable(''); void updateTable(row.table_number, !row.is_active); }}>{copy(row.is_active ? 'Turn off' : 'Turn on')}</button></div>
          {qrTable === row.table_number && <div className="code"><div ref={qrElement} role="img" aria-label={`${copy('Table')} ${qrTable}`} /><button type="button" className="main" onClick={() => qr.current?.download({ name: `tavvy-table-${qrTable}`, extension: 'svg' })}>{copy('Download')}</button><a className="text skip" href={`/place/${id}/order?table=${encodeURIComponent(qrTable)}`}>{copy('See what guests see')}</a></div>}</div>)}</div>}
        <form className="addtable" onSubmit={event => { event.preventDefault(); void updateTable(table, true); }}><label>{copy('Table number or name')}<input className="field" required maxLength={32} value={table} onChange={event => setTable(event.target.value)} /></label><button type="submit" className="main soft" disabled={busy || !table.trim()}>{copy('Add table')}</button></form>{spot === 'tables' && said}
        <h2>{copy('Taking orders')}</h2>
        <label>{copy('Tax (%)')}<input className="field" type="number" inputMode="decimal" min="0" max="100" step="0.0001" value={tax} onChange={event => setTax(event.target.value)} /></label><p className="hint" style={{ margin: '-6px 2px 14px' }}>{copy('Write 0 if you charge no tax. Prices are in dollars.')}</p>
        <button type="button" role="switch" aria-checked={enabled} className="switch" onClick={() => setEnabled(!enabled)}><span><b>{copy('Take new orders')}</b><small>{copy('You need a menu and at least one table that is on.')}</small></span><i className={enabled ? 'on' : ''} /></button>
        {spot === 'orders' && said}<button type="button" className="main" disabled={busy} onClick={() => void save()}>{copy(busy ? 'Saving…' : 'Save')}</button></>}
      <style jsx global>{`.ask .own .table{margin:0;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:10px;padding:12px 12px 12px 18px}.ask .own .table .top b{font-size:17px;font-weight:600;overflow-wrap:anywhere}.ask .own .table .top .hint{display:block;margin:0}.ask .own .code{grid-column:1/-1;text-align:center;padding:10px 6px 4px 0}.ask .own .code>div{display:inline-block;background:#fff;border-radius:18px;padding:8px;line-height:0}.ask .own .addtable .main{margin-top:0}`}</style>
    </RestaurantOwnerLayout>;
}
export const getServerSideProps = async ({ locale }: { locale?: string }) => ({ props: { ...(await serverSideTranslations(locale || 'en', ['common'])) } });
