/** Pick a spot: where I am now, or type an address. */
import React, { useEffect, useState } from 'react';
import { IoLocationOutline, IoNavigateOutline } from 'react-icons/io5';
import { useReleaseCopy } from '../hooks/useReleaseCopy';
import { addressAt, FoundAddress, searchAddress } from '../lib/geoSearch';

export default function AddressPick({ onPick }: { onPick: (address: FoundAddress) => void }) {
  const copy = useReleaseCopy(), [text, setText] = useState(''), [found, setFound] = useState<FoundAddress[]>([]), [none, setNone] = useState(false), [locating, setLocating] = useState(false), [problem, setProblem] = useState(false);
  useEffect(() => {
    if (text.trim().length < 3) { setFound([]); setNone(false); return; }
    const stop = new AbortController(), wait = setTimeout(() => searchAddress(text, stop.signal).then(list => { setFound(list); setNone(!list.length); }).catch(() => { if (!stop.signal.aborted) { setFound([]); setNone(true); } }), 350);
    return () => { clearTimeout(wait); stop.abort(); };
  }, [text]);
  const locate = () => {
    setProblem(false); if (!navigator.geolocation) { setProblem(true); return; } setLocating(true);
    navigator.geolocation.getCurrentPosition(async ({ coords }) => { const address = await addressAt(coords.latitude, coords.longitude); setLocating(false); onPick(address); }, () => { setLocating(false); setProblem(true); }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
  };
  return <><button type="button" className="main first" disabled={locating} onClick={locate}><IoNavigateOutline size={19} />{copy(locating ? 'Finding you…' : 'Use where I am now')}</button>
    {problem && <p className="note" role="alert">{copy('We could not find where you are. Type the address instead.')}</p>}
    <label className="search"><IoLocationOutline size={20} /><input aria-label={copy('Or type an address')} placeholder={copy('Or type an address')} value={text} onChange={event => setText(event.target.value)} /></label>
    {!!found.length && <div className="list tight">{found.map(address => <button type="button" className="row" key={address.label} onClick={() => onPick(address)}>{address.label}</button>)}</div>}
    {none && <p className="hint" role="status">{copy('We could not find that address. Try the street and town.')}</p>}</>;
}
