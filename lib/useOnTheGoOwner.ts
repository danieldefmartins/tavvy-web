import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from './supabaseClient';
import { enableMobilePlaceDetails } from './onthegoDetails';
import { validCoordinates } from './onthego';
import { ownerCategory, parseOwnerData, parseStartedSession, OwnerPlace, OwnerSession } from './onthegoOwnerContract';
export const OWNER_CATEGORIES = ['Food Trucks', 'Coffee', 'Ice Cream', 'Mobile Car Wash', 'Mobile Detailing', 'Mobile Mechanic', 'Mobile Tire Service', 'Mobile Pet Grooming', 'Mobile Dog Training', 'Mobile Vet', 'Mobile Hair Stylist', 'Mobile Barber', 'Mobile Nail Tech', 'Mobile Massage', 'Mobile Notary', 'Mobile DJ', 'Mobile Photo Booth', 'Mobile Services'];
export function useOnTheGoOwner() {
  const requestInFlight = useRef<symbol | null>(null);
  const actorId = useRef<string | null>(null);
  const mounted = useRef(true);
  const generation = useRef(0);
  const selectedId = useRef('');
  const [busy, setBusy] = useState(false);
  const [recovering, setRecovering] = useState(true);
  const [message, setMessage] = useState('');
  const [scheduleVersion,setScheduleVersion]=useState(0);
  const [places, setPlaces] = useState<OwnerPlace[]>([]);
  const [sessions, setSessions] = useState<OwnerSession[]>([]);
  const [placeId, setPlaceId] = useState('');
  const [address, setAddress] = useState('');
  const [signedIn, setSignedIn] = useState(false);
  const session = sessions.find(s => s.tavvy_place_id === placeId && Date.parse(s.scheduled_end_at) > Date.now());
  const sessionId = session?.id || '';
  const clear = useCallback(() => { selectedId.current = ''; setPlaceId(''); setPlaces([]); setSessions([]); setAddress(''); }, []);
  const recover = useCallback(async () => {
    if (!mounted.current) return;
    const current = ++generation.current;
    setRecovering(true);
    try {
      const { data: auth } = await supabase.auth.getSession();
      if (current !== generation.current) return;
      const nextActor = auth.session?.user?.id || null;
      if (actorId.current !== nextActor) { clear(); requestInFlight.current = null; setBusy(false); setMessage(''); }
      actorId.current = nextActor; setSignedIn(!!nextActor);
      if (!auth.session) { clear(); return; }
      const { data, error } = await supabase.functions.invoke('my-active-session', { method: 'GET' });
      if (error) throw error;
      const recovered = parseOwnerData(data);
      if (current !== generation.current) return;
      setPlaces(recovered.places); setSessions(recovered.sessions);
      const id = recovered.places.some(p => p.id === selectedId.current) ? selectedId.current : recovered.places[0]?.id || '';
      selectedId.current = id; setPlaceId(id);
      setAddress(recovered.sessions.find(s => s.tavvy_place_id === id)?.session_address || '');
    } catch { if (current === generation.current) setMessage('We could not load this. Check your internet and try again.'); }
    finally { if (current === generation.current) setRecovering(false); }
  }, [clear]);
  useEffect(() => {
    mounted.current = true;
    void recover();
    const { data: listener } = supabase.auth.onAuthStateChange((event, authSession) => {
      const nextActor = authSession?.user?.id || null;
      if (nextActor !== actorId.current || event === 'SIGNED_OUT') {
        ++generation.current; actorId.current = nextActor; requestInFlight.current = null;
        clear(); setSignedIn(!!nextActor); setBusy(false); setMessage(''); setRecovering(!!nextActor);
        if (nextActor) setTimeout(() => { if (mounted.current && actorId.current === nextActor) void recover(); }, 0);
      }
    });
    return () => { mounted.current = false; ++generation.current; requestInFlight.current = null; listener.subscription.unsubscribe(); };
  }, [recover, clear]);
  useEffect(() => {
    if (!session) return;
    const timeout = setTimeout(() => { setSessions(current => current.filter(s => s.id !== session.id)); setMessage('Your time is up, so your pin is off the map.'); void recover(); }, Math.max(0, Date.parse(session.scheduled_end_at) - Date.now()));
    return () => clearTimeout(timeout);
  }, [session, recover]);
  const run = async (name: string, body: Record<string, unknown>, success: (data: any) => void): Promise<boolean> => {
    if (requestInFlight.current || !mounted.current) return false;
    const request = Symbol('owner request'), current = generation.current, actor = actorId.current;
    const valid = () => mounted.current && current === generation.current && actor === actorId.current;
    requestInFlight.current = request; setBusy(true); setMessage('');
    try {
      const { data: auth } = await supabase.auth.getSession();
      if (!valid()) return false;
      if (!actor || auth.session?.user?.id !== actor) throw new Error('Sign in again to continue.');
      // Bind the write to the identity that initiated it, even if another account signs in mid-request.
      const { data, error } = await supabase.functions.invoke(name, { body, headers: { Authorization: `Bearer ${auth.session.access_token}` } });
      if (!valid()) return false;
      if (error || !data?.success) {
        let detail = data?.error || data?.message;
        if (!detail && error?.context instanceof Response) { try { detail = (await error.context.clone().json()).error; } catch {} }
        throw new Error(/wait until/i.test(detail || '') ? 'You just stopped. You can go live again in about 30 minutes.' : 'That did not save. Check your internet and try again.');
      }
      if (valid()) success(data);
      return true;
    } catch (e) { if (valid()) setMessage(e instanceof Error ? e.message : 'That did not save. Check your internet and try again.'); return false; }
    finally { if (requestInFlight.current === request) { requestInFlight.current = null; if (mounted.current) setBusy(false); } }
  };
  const enableDetails = async () => {
    if (requestInFlight.current || !placeId || !mounted.current) return null;
    const request = Symbol('enable details'), current = generation.current, actor = actorId.current;
    const valid = () => mounted.current && current === generation.current && actor === actorId.current;
    requestInFlight.current = request; setBusy(true); setMessage('');
    try {
      const { data: auth } = await supabase.auth.getSession();
      if (!valid()) return null;
      if (!actor || auth.session?.user?.id !== actor) throw new Error('Sign in again to continue.');
      const id = await enableMobilePlaceDetails(placeId);
      if (!valid()) return null;
      setMessage(''); return id;
    } catch(e) { if (valid()) setMessage(e instanceof Error?e.message:'That did not save. Check your internet and try again.'); return null; }
    finally { if (requestInFlight.current === request) { requestInFlight.current = null; if (mounted.current) setBusy(false); } }
  };
  return { enableDetails, scheduleVersion, busy: busy || recovering, message, placeId, sessionId, session, address, setAddress, confirmed: !!session?.address_confirmed, registered: !!placeId, places, signedIn, recover,
    selectPlace: (id: string) => { selectedId.current = id; setPlaceId(id); setAddress(sessions.find(s => s.tavvy_place_id === id)?.session_address || ''); setMessage(''); },
    register: (name: string, category: string, area: string) => {
      if (!name.trim() || !area.trim()) { setMessage('Add your business name and the area you cover.'); return; }
      return run('create-onthego-place', { name: name.trim(), ...ownerCategory(category), service_area: area.trim() }, data => {
        if (typeof data.place?.id !== 'string') { setMessage(''); void recover(); return; }
        setPlaces(current => [...current, data.place]); selectedId.current = data.place.id; setPlaceId(data.place.id);
        setMessage('');
        // Give it a full Tavvy page (reviews, photos, menu) right away, so there is nothing to switch on.
        void enableMobilePlaceDetails(data.place.id).catch(() => undefined);
      });
    },
    /** One tap for the owner: share the spot and its address together. True once customers can see it. */
    goLive: async (lat: number, lng: number, where: string, hours: number, note: string) => {
      if (!placeId || !validCoordinates(lat, lng) || !where.trim()) { setMessage('Pick a spot on the list first.'); return false; }
      let id = sessionId;
      const show = (started: Partial<OwnerSession>) => setSessions(current => current.some(s => s.id === id) ? current.map(s => s.id === id ? { ...s, ...started } : s) : [...current.filter(s => s.tavvy_place_id !== placeId), started as OwnerSession]);
      const placed = id ? await run('go-live-update', { session_id: id, session_lat: lat, session_lng: lng, today_note: note }, data => show({ ...data.session, address_confirmed: false, session_address: null }))
        : await run('go-live-start', { tavvy_place_id: placeId, latitude: lat, longitude: lng, duration_hours: hours, today_note: note }, data => { const started = parseStartedSession(data); id = started.id; show(started); });
      return placed && await run('go-live-confirm-address', { session_id: id, confirmed_address: where.trim() }, () => { show({ address_confirmed: true, session_address: where.trim() }); setAddress(where.trim()); setMessage(''); });
    },
    end: () => sessionId && run('go-live-end', { session_id: sessionId }, () => { setSessions(current => current.filter(s => s.id !== sessionId)); setMessage(''); }),
    schedule: (name: string, address: string, lat: number, lng: number, start: string, end: string) => {
      const a = Date.parse(start), b = Date.parse(end);
      if (!placeId || !name.trim() || !validCoordinates(lat, lng) || !Number.isFinite(a) || !Number.isFinite(b) || a <= Date.now() || b <= a) { setMessage('Pick a time that has not passed yet.'); return; }
      return run('schedule-event', { tavvy_place_id: placeId, location_name: name.trim(), location_address: address, latitude: lat, longitude: lng, scheduled_start: new Date(a).toISOString(), scheduled_end: new Date(b).toISOString() }, () => {setMessage('');setScheduleVersion(v=>v+1);});
    },
  };
}
