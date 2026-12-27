import Link from 'next/link';
import { DEMO_RESTAURANT_HREF, shouldOfferDemoRestaurant } from '../../lib/demoPlace';
import { formatDistance } from '../../lib/distanceUnit';
import { canGoBackInApp } from '../../hooks/useAppNavigationHistory';
import { parseSearchQuery } from '../../lib/smartQueryParser';
/** The map: places around you, a search, and a sheet of cards you can pull up. */
import React, { useState, useEffect, useRef, useCallback } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import dynamic from 'next/dynamic';
import { useThemeContext } from '../../contexts/ThemeContext';
import AppLayout from '../../components/AppLayout';
import SignalCard from '../../components/SignalCard';
import { canonicalPlaceId, distanceKm, validCoordinates } from '../../lib/searchIntent';
import { usePlacePreviewSummaries } from '../../hooks/usePlacePreviewSummaries';
// Using API routes instead of direct Supabase calls for runtime env var support
import { PlaceCard as PlaceCardType, SearchResult } from '../../lib/placeService';
import { useCatalogCopy } from '../../hooks/useCatalogCopy';
import { useReleaseCopy } from '../../hooks/useReleaseCopy';
import { categoryName } from '../../lib/categoryName';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { 
  FiArrowLeft, FiSearch, FiX, FiLayers, FiNavigation,
  FiMapPin, FiArrowRight, FiRefreshCw
} from 'react-icons/fi';
import { 
  IoRestaurant, IoCafe, IoBeer, IoCarSport, IoStorefront, IoBed,
  IoThumbsUp, IoTrendingUp, IoWarning, IoClose, IoLocationSharp, IoRefresh
} from 'react-icons/io5';
// Leaflet is imported dynamically in useEffect to avoid SSR issues
let L: typeof import('leaflet') | null = null;
if (typeof window !== 'undefined') {
  L = require('leaflet');
}

// Dynamic import for Leaflet (SSR disabled)
const MapContainer = dynamic(
  () => import('react-leaflet').then((mod) => mod.MapContainer),
  { ssr: false }
);
const TileLayer = dynamic(
  () => import('react-leaflet').then((mod) => mod.TileLayer),
  { ssr: false }
);
const Marker = dynamic(
  () => import('react-leaflet').then((mod) => mod.Marker),
  { ssr: false }
);
const Circle = dynamic(
  () => import('react-leaflet').then((mod) => mod.Circle),
  { ssr: false }
);
const Popup = dynamic(
  () => import('react-leaflet').then((mod) => mod.Popup),
  { ssr: false }
);
// useMap hook for MapUpdater component
let useMapHook: any = null;
if (typeof window !== 'undefined') {
  import('react-leaflet').then((mod) => {
    useMapHook = mod.useMap;
  });
}

// Map tile styles - matching iOS app
const MAP_STYLES = {
  light: {
    name: 'Standard',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '© OpenStreetMap contributors'
  },
  dark: {
    name: 'Dark',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '© OpenStreetMap contributors'
  },
  satellite: {
    name: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '© Esri'
  },
};

// Kinds people look for on a map.
const categories = [
  { id: 'all', name: 'All', icon: null },
  { id: 'restaurants', name: 'Restaurants', icon: IoRestaurant },
  { id: 'cafes', name: 'Cafes', icon: IoCafe },
  { id: 'hotels', name: 'Hotels', icon: IoBed },
  { id: 'bars', name: 'Bars', icon: IoBeer },
  { id: 'gas', name: 'Gas', icon: IoCarSport },
  { id: 'shopping', name: 'Shopping', icon: IoStorefront },
];
// Links may say "Bars" or "bars".
const kindFrom = (value: unknown) => categories.find(kind => kind.id === String(value || '').toLowerCase())?.id || 'all';

// Default location (San Francisco)
const DEFAULT_LOCATION: [number, number] = [37.7749, -122.4194];

// Map location updater component - dynamically updates map center
function MapUpdater({ center, zoom }: { center: [number, number]; zoom?: number }) {
  const [mounted, setMounted] = useState(false);
  const mapRef = useRef<any>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (mounted && typeof window !== 'undefined') {
      // Get the map instance from the parent MapContainer
      const mapElement = document.querySelector('.leaflet-container');
      if (mapElement && (mapElement as any)._leaflet_map) {
        const map = (mapElement as any)._leaflet_map;
        map.flyTo(center, zoom || map.getZoom(), {
          animate: true,
          duration: 1
        });
      }
    }
  }, [center, zoom, mounted]);

  return null;
}

// Inner component that uses useMap hook - created as a separate file-like component
const MapCenterUpdater = dynamic(
  () => import('react-leaflet').then((mod) => {
    const { useMap } = mod;
    return {
      default: function InnerMapUpdater({ center, zoom }: { center: [number, number]; zoom?: number }) {
        const map = useMap();
        
        React.useEffect(() => {
          if (map && center) {
            map.flyTo(center, zoom || map.getZoom(), {
              animate: true,
              duration: 1
            });
          }
        }, [map, center, zoom]);
        
        return null;
      }
    };
  }),
  { ssr: false }
);

// Fits the map to a new result set (nearest dozen), leaving room for the top controls and the sheet.
const MapFitResults = dynamic(
  () => import('react-leaflet').then((mod) => {
    const { useMap } = mod;
    return {
      default: function InnerMapFit({ places, fitKey, bottomPad }: { places: { latitude: number; longitude: number }[]; fitKey: number; bottomPad: number }) {
        const map = useMap();
        React.useEffect(() => {
          if (!map || !fitKey) return;
          const points = places.filter(p => Number.isFinite(p.latitude) && Number.isFinite(p.longitude)).slice(0, 12).map(p => [p.latitude, p.longitude] as [number, number]);
          if (!points.length) return;
          map.fitBounds(points, { paddingTopLeft: [24, 130], paddingBottomRight: [24, bottomPad + 24], maxZoom: 15, animate: true });
        // eslint-disable-next-line react-hooks/exhaustive-deps
        }, [map, fitKey]);
        return null;
      }
    };
  }),
  { ssr: false }
);

// MapEvents component - detects map pan/zoom to show "Search this area" button
const MapEvents = dynamic(
  () => import('react-leaflet').then((mod) => {
    const { useMapEvents } = mod;
    return {
      default: function InnerMapEvents({ onMoveEnd }: { onMoveEnd: (bounds: { minLat: number; maxLat: number; minLng: number; maxLng: number; center: [number, number] }) => void }) {
        useMapEvents({
          moveend: (e) => {
            const map = e.target;
            const bounds = map.getBounds();
            const center = map.getCenter();
            onMoveEnd({
              minLat: bounds.getSouth(),
              maxLat: bounds.getNorth(),
              minLng: bounds.getWest(),
              maxLng: bounds.getEast(),
              center: [center.lat, center.lng],
            });
          },
        });
        return null;
      }
    };
  }),
  { ssr: false }
);

export default function MapScreen() {
  const router = useRouter();
  const locale = router.locale || 'en';
  const copy = useReleaseCopy(), word = useCatalogCopy();
  const { theme, isDark } = useThemeContext();
  
  // Map states
  const [mapReady, setMapReady] = useState(false);
  const [userLocation, setUserLocation] = useState<[number, number]>(DEFAULT_LOCATION);
  const [mapCenter, setMapCenter] = useState<[number, number]>(DEFAULT_LOCATION);
  const [mapZoom, setMapZoom] = useState(14);
  
  // Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMessage, setSearchMessage] = useState('');
  const [showDemoFallback, setShowDemoFallback] = useState(false);
  const [resolvedLocation, setResolvedLocation] = useState('This map area');
  const actualCoordinatesRef = useRef<[number, number] | null>(null);
  const restoredMapRef = useRef(false);
  const [loadedRoute, setLoadedRoute] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const mapViewportRef = useRef<HTMLDivElement>(null);
  const searchRowRef = useRef<HTMLDivElement>(null);
  const restoreListScrollRef = useRef(0);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchSuggestionsList, setSearchSuggestionsList] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showSearchOverlay, setShowSearchOverlay] = useState(false);
  const [showSearchThisArea, setShowSearchThisArea] = useState(false);
  const searchDebounceRef = useRef<NodeJS.Timeout | null>(null);
  const searchIntentRef = useRef(false);
  const placesRequestRef = useRef(0);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const mapBoundsRef = useRef<{ minLat: number; maxLat: number; minLng: number; maxLng: number; center: [number, number] } | null>(null);
  const initialLoadDone = useRef(false);

  // URL owns each submitted search. Back/Forward can restore a prior map entry.
  useEffect(() => {
    if (!router.isReady) return;
    ++placesRequestRef.current;
    setLoadedRoute('');
    setShowSuggestions(false); setShowSearchOverlay(false); setSearchMessage(''); setShowDemoFallback(false);
    try {
      const stored = JSON.parse(sessionStorage.getItem(`tavvy:map:${router.asPath}`) || 'null');
      if (stored && Array.isArray(stored.places) && !stored.places.some((place: any) => place.evidenceStatus === 'loading') && Date.now() - stored.at < 120000) {
        restoredMapRef.current = true; searchIntentRef.current = Boolean(router.query.q);
        setSearchQuery(stored.query); setShowDemoFallback(stored.demoFallback === true); setSelectedPlaceId(null); setPlaces(stored.places); setMapCenter(stored.center); setMapZoom(stored.zoom);
        setSheetHeightPx(Math.max(SNAP_COLLAPSED, Math.min(stored.height, getSnapPoints()[2]))); setSelectedCategory(stored.category); setResolvedLocation(stored.label);
        restoreListScrollRef.current = stored.scrollTop || 0; setLoadedRoute(router.asPath); setLoading(false); return;
      }
    } catch {}
    restoredMapRef.current = false; restoreListScrollRef.current = 0;
    const q = typeof router.query.q === 'string' ? router.query.q.trim() : '';
    setSearchQuery(q); setSelectedPlaceId(null);
    if (q) { searchIntentRef.current = true; setSelectedCategory('all'); void runSearch(q); }
    else { searchIntentRef.current = false; const category = kindFrom(router.query.category); setSelectedCategory(category); void fetchPlaces(category); }
    // runSearch/fetchPlaces read the current URL; result generations discard earlier responses.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router.isReady, router.asPath]);

  // Filter states
  
  // Places data
  const [places, setPlaces] = useState<PlaceCardType[]>([]);
  const previewSummaries = usePlacePreviewSummaries(places);
  const [loading, setLoading] = useState(true);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  
  // Bottom sheet states - draggable with 3 snap points matching iOS
  // Snap points: collapsed (120px peek), half (50vh), expanded (85vh)
  const SNAP_COLLAPSED = 120;
  const SNAP_HALF = typeof window !== 'undefined' ? window.innerHeight * 0.5 : 400;
  const [sheetHeightPx, setSheetHeightPx] = useState(SNAP_HALF);
  // Map controls sit just above the sheet; when it is fully open they get out of the way.
  useEffect(() => { mapViewportRef.current?.style.setProperty('--sheet-h', `${sheetHeightPx}px`); }, [sheetHeightPx]);
  const sheetFull = typeof window !== 'undefined' && sheetHeightPx >= window.innerHeight * 0.8;
  // Fit the map to a fresh result set (nearby or search) so the markers are on screen; pans keep the user's view.
  const [fitKey, setFitKey] = useState(0);
  const sheetRef = useRef<HTMLDivElement>(null);
  const dragStartY = useRef<number>(0);
  const dragStartHeight = useRef<number>(0);
  const isDragging = useRef(false);

  useEffect(() => {
    if (!router.isReady || loading || loadedRoute !== router.asPath) return;
    const save = () => { try { sessionStorage.setItem(`tavvy:map:${router.asPath}`, JSON.stringify({ at: Date.now(), query: typeof router.query.q === 'string' ? router.query.q : '', places, center: mapCenter, zoom: mapZoom, height: sheetHeightPx, category: selectedCategory, label: resolvedLocation, scrollTop: listRef.current?.scrollTop || 0, demoFallback: showDemoFallback })); } catch {} };
    save(); window.addEventListener('pagehide', save); router.events.on('routeChangeStart', save);
    const list = listRef.current; let timer: ReturnType<typeof setTimeout> | undefined;
    const scroll = () => { if (!timer) timer = setTimeout(() => { timer = undefined; save(); }, 120); };
    list?.addEventListener('scroll', scroll, { passive: true });
    return () => { if (timer) clearTimeout(timer); window.removeEventListener('pagehide', save); router.events.off('routeChangeStart', save); list?.removeEventListener('scroll', scroll); };
  }, [router.asPath, router.isReady, loading, places, mapCenter, mapZoom, sheetHeightPx, selectedCategory, resolvedLocation, loadedRoute, showDemoFallback]);

  useEffect(() => {
    if (!loading && listRef.current && restoreListScrollRef.current) { listRef.current.scrollTop = restoreListScrollRef.current; restoreListScrollRef.current = 0; }
  }, [loading, places]);

  // --- Smooth, velocity-aware bottom-sheet dragging ---
  // During a drag we write the height straight to the DOM (rAF-coalesced) so we
  // never trigger a React re-render per frame. On release we pick a snap point
  // based on the FLICK velocity (not just nearest), then let one CSS transition
  // settle it with an iOS-style spring curve.
  const lastY = useRef(0);
  const lastT = useRef(0);
  const velocity = useRef(0);          // px/ms, positive = dragging upward (growing)
  const didDrag = useRef(false);
  const suppressClickUntilRef = useRef(0);
  const mouseCleanupRef = useRef<(() => void) | null>(null);
  const rafId = useRef<number | null>(null);
  const pendingHeight = useRef<number | null>(null);
  const SHEET_EASE = 'height 0.42s cubic-bezier(0.32, 0.72, 0, 1)';

  const getSnapPoints = () => {
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const viewport = mapViewportRef.current?.getBoundingClientRect();
    const searchRow = searchRowRef.current?.getBoundingClientRect();
    // Keep search and Back reachable above the expanded sheet, including landscape.
    const available = viewport && searchRow ? viewport.bottom - searchRow.bottom - 8 : vh * .88;
    const maximum = Math.max(SNAP_COLLAPSED, Math.min(vh * .88, available));
    return [SNAP_COLLAPSED, Math.min(vh * .5, maximum), maximum];
  };

  const flushHeight = () => {
    rafId.current = null;
    if (pendingHeight.current != null && sheetRef.current) {
      sheetRef.current.style.transition = 'none';
      sheetRef.current.style.height = `${pendingHeight.current}px`;
      mapViewportRef.current?.style.setProperty('--sheet-h', `${pendingHeight.current}px`);
    }
  };

  const chooseSnap = (height: number, vel: number) => {
    const snaps = getSnapPoints().sort((a, b) => a - b);
    const FLICK = 0.28; // px/ms — easier to flick the sheet up/down
    if (vel > FLICK) return snaps.find((s) => s > height + 8) ?? snaps[snaps.length - 1];
    if (vel < -FLICK) return [...snaps].reverse().find((s) => s < height - 8) ?? snaps[0];
    return snaps.reduce((best, s) => (Math.abs(s - height) < Math.abs(best - height) ? s : best), snaps[0]);
  };

  const beginDrag = (clientY: number) => {
    isDragging.current = true;
    didDrag.current = false;
    dragStartY.current = clientY;
    dragStartHeight.current = sheetRef.current
      ? sheetRef.current.getBoundingClientRect().height
      : sheetHeightPx;
    lastY.current = clientY;
    lastT.current = performance.now();
    velocity.current = 0; pendingHeight.current = null;
  };

  const moveDrag = (clientY: number) => {
    if (!isDragging.current) return;
    const now = performance.now();
    const dt = now - lastT.current;
    if (dt > 0) {
      const v = (lastY.current - clientY) / dt; // upward positive
      velocity.current = velocity.current * 0.7 + v * 0.3; // smoothed
    }
    lastY.current = clientY;
    lastT.current = now;

    const deltaY = dragStartY.current - clientY;
    if (Math.abs(deltaY) > 5) didDrag.current = true;

    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const min = SNAP_COLLAPSED;
    const max = getSnapPoints()[2];
    let newHeight = dragStartHeight.current + deltaY;
    // Rubber-band resistance past the limits so it feels elastic, not stuck.
    if (newHeight < min) newHeight = min - (min - newHeight) * 0.35;
    if (newHeight > max) newHeight = max + (newHeight - max) * 0.18;
    newHeight = Math.max(70, Math.min(newHeight, vh * 0.95));

    pendingHeight.current = newHeight;
    if (rafId.current == null) rafId.current = requestAnimationFrame(flushHeight);
  };

  const endDrag = () => {
    if (!isDragging.current) return;
    isDragging.current = false;
    if (rafId.current != null) { cancelAnimationFrame(rafId.current); rafId.current = null; }
    const currentHeight = pendingHeight.current ?? sheetRef.current?.getBoundingClientRect().height ?? sheetHeightPx;
    const target = chooseSnap(currentHeight, performance.now() - lastT.current > 100 ? 0 : velocity.current);
    pendingHeight.current = null;
    if (didDrag.current) suppressClickUntilRef.current = performance.now() + 350;
    if (sheetRef.current) {
      sheetRef.current.style.transition = SHEET_EASE;
      sheetRef.current.style.height = `${target}px`;
    }
    setSheetHeightPx(target);
  };

  // Handle event bindings (whole header is grabbable, not just the pill)
  const handleTouchStart = (e: React.TouchEvent) => {
    if ((e.target as HTMLElement).closest('button, a, input')) return;
    beginDrag(e.touches[0].clientY);
  };
  const handleTouchMove = (e: React.TouchEvent) => moveDrag(e.touches[0].clientY);
  const handleTouchEnd = () => endDrag();
  const handleMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button, a, input')) return;
    e.preventDefault(); mouseCleanupRef.current?.();
    beginDrag(e.clientY);
    const onMove = (ev: MouseEvent) => moveDrag(ev.clientY);
    const onUp = () => {
      endDrag();
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
    mouseCleanupRef.current = () => { document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  };
  
  // Let a list gesture expand the sheet first; at full height native scrolling takes over.
  // A downward gesture at the top collapses it. Horizontal filters/buttons remain ordinary controls.
  useEffect(() => {
    const list = listRef.current; if (!list) return;
    let startY = 0, startX = 0, tracking = false, draggingList = false;
    const start = (event: TouchEvent) => { if (event.touches.length !== 1) return; startY = event.touches[0].clientY; startX = event.touches[0].clientX; tracking = true; draggingList = false; };
    const move = (event: TouchEvent) => {
      if (!tracking || event.touches.length !== 1) return;
      const touch = event.touches[0], delta = startY - touch.clientY;
      if (!draggingList) {
        if (Math.abs(delta) < 8 || Math.abs(delta) < Math.abs(startX - touch.clientX)) return;
        const height = sheetRef.current?.getBoundingClientRect().height || 0;
        const atTop = list.scrollTop <= 1;
        if (!atTop || (delta > 0 && height >= getSnapPoints()[2] - 8)) return;
        draggingList = true; beginDrag(startY);
      }
      if (event.cancelable) event.preventDefault();
      moveDrag(touch.clientY);
    };
    const end = () => { tracking = false; if (draggingList) endDrag(); draggingList = false; };
    list.addEventListener('touchstart', start, { passive: true });
    list.addEventListener('touchmove', move, { passive: false });
    list.addEventListener('touchend', end); list.addEventListener('touchcancel', end);
    return () => { list.removeEventListener('touchstart', start); list.removeEventListener('touchmove', move); list.removeEventListener('touchend', end); list.removeEventListener('touchcancel', end); if (rafId.current != null) cancelAnimationFrame(rafId.current); };
    // DOM refs and drag handlers read current measurements; no per-frame React updates.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const resize = () => { if (!isDragging.current) setSheetHeightPx(height => Math.max(SNAP_COLLAPSED, Math.min(height, getSnapPoints()[2]))); };
    window.addEventListener('resize', resize); return () => { window.removeEventListener('resize', resize); mouseCleanupRef.current?.(); };
  }, []);

  // Popup states for map controls
  const [selectedMapStyle, setSelectedMapStyle] = useState<'light' | 'dark' | 'satellite'>('light');
  // The map follows the person's light or dark choice unless they asked for satellite.
  useEffect(() => { setSelectedMapStyle(style => style === 'satellite' ? style : isDark ? 'dark' : 'light'); }, [isDark]);
  const [weatherData, setWeatherData] = useState<any>(null);

  // Get user location on mount
  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const loc: [number, number] = [position.coords.latitude, position.coords.longitude];
          actualCoordinatesRef.current = loc;
          setUserLocation(loc);
          if (!searchIntentRef.current) setMapCenter(loc);
        },
        (error) => {
          setSearchMessage('We could not find where you are. Search for a town or move the map.');
        }
      );
    }
    setMapReady(true);
  }, []);

  // Fetch places when location or category changes
  useEffect(() => {
    if (router.isReady && !searchIntentRef.current && !restoredMapRef.current) fetchPlaces(kindFrom(router.query.category));
    // Category/URL changes are handled by the route effect above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userLocation]);

  // Handle search input with debounce for autocomplete
  useEffect(() => {
    const controller = new AbortController();
    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
    }

    if (showSearchOverlay && searchQuery.trim().length >= 2) {
      setIsSearching(true);
      searchDebounceRef.current = setTimeout(async () => {
        try {
          // Use API route for search suggestions
          const params = new URLSearchParams({
            q: searchQuery,
            ...(actualCoordinatesRef.current ? { userLat: actualCoordinatesRef.current[0].toString(), userLng: actualCoordinatesRef.current[1].toString() } : {}),
            limit: '8', evidence: 'defer',
          });
          
          if (!parseSearchQuery(searchQuery).useCurrentLocation) for (const [key, apiKey] of [['where','where'],['location','location'],['lat','userLat'],['lng','userLng'],['minLat','minLat'],['maxLat','maxLat'],['minLng','minLng'],['maxLng','maxLng']]) {
            if (typeof router.query[key] === 'string') params.set(apiKey, router.query[key] as string);
          }
          const response = await fetch(`/api/search?${params}`, { signal: controller.signal });
          const data = await response.json();
          
          if (!controller.signal.aborted && data.suggestions) {
            setSearchSuggestionsList(data.suggestions);
            setShowSuggestions(true);
          }
        } catch (error) {
          if (!controller.signal.aborted) console.error('Error fetching suggestions:', error);
        } finally {
          if (!controller.signal.aborted) setIsSearching(false);
        }
      }, 180);
    } else {
      setSearchSuggestionsList([]);
      setShowSuggestions(false);
      setIsSearching(false);
    }

    return () => {
      controller.abort();
      if (searchDebounceRef.current) {
        clearTimeout(searchDebounceRef.current);
      }
    };
  }, [searchQuery, userLocation, showSearchOverlay, router.asPath]);

  const fetchPlaces = async (category = selectedCategory) => {
    const requestId = ++placesRequestRef.current;
    setLoading(true);
    try {
      // userLocation is [lat, lng] format
      const centerLat = userLocation[0];
      const centerLng = userLocation[1];
      
      // Optimized radius for better performance (0.15 degrees = ~10 miles)
      const latDelta = 0.15;
      const lngDelta = 0.15;
      
      const minLat = centerLat - latDelta;
      const maxLat = centerLat + latDelta;
      const minLng = centerLng - lngDelta;
      const maxLng = centerLng + lngDelta;
      
      console.log(`[Map] Fetching places via API near [${centerLat}, ${centerLng}]`);
      
      // Map category names to match iOS Typesense search queries
      const categoryMap: Record<string, string> = {
        'restaurants': 'restaurant',
        'cafes': 'coffee cafe',
        'hotels': 'hotel',
        'bars': 'bar pub',
        'gas': 'gas station fuel',
        'shopping': 'shop store'
      };
      
      const categoryFilter = category !== 'all' ? 
        categoryMap[category] : undefined;
      
      // Use API route instead of direct Supabase call
      const params = new URLSearchParams({
        minLat: minLat.toString(),
        maxLat: maxLat.toString(),
        minLng: minLng.toString(),
        maxLng: maxLng.toString(),
        userLat: centerLat.toString(),
        userLng: centerLng.toString(),
        ...(categoryFilter && { category: categoryFilter }),
      });
      
      const response = await fetch(`/api/places?${params}`);
      const data = await response.json();
      
      if (data.error) {
        console.error('[Map] API error:', data.error);
        if (requestId === placesRequestRef.current && !searchIntentRef.current) setPlaces([]);
      } else {
        const fetchedPlaces = data.places || [];
        
        // Deduplicate by place ID (keep first occurrence)
        const seenIds = new Set<string>();
        const uniquePlaces = fetchedPlaces.filter((place: PlaceCardType) => {
          if (seenIds.has(place.id)) {
            console.log(`[Dedup] Removing duplicate place: ${place.name} (${place.id})`);
            return false;
          }
          seenIds.add(place.id);
          return true;
        });
        
        console.log(`[Map] Fetched ${fetchedPlaces.length} places, ${uniquePlaces.length} unique via API`, data.metrics);
        if (requestId === placesRequestRef.current && !searchIntentRef.current) { setPlaces(uniquePlaces); setLoadedRoute(router.asPath); setFitKey(requestId); }
      }
    } catch (error) {
      console.error('Error fetching places:', error);
      if (requestId === placesRequestRef.current && !searchIntentRef.current) setPlaces([]);
    } finally {
      if (requestId === placesRequestRef.current && !searchIntentRef.current) setLoading(false);
    }
  };

  // Handle category selection
  const handleCategorySelect = (categoryId: string) => {
    void router.push({ pathname: '/app/map', query: categoryId === 'all' ? {} : { category: categoryId } }, undefined, { shallow: true });
  };

  // Handle map move end - show "Search this area" button
  const onMapMoveEnd = useCallback((bounds: { minLat: number; maxLat: number; minLng: number; maxLng: number; center: [number, number] }) => {
    mapBoundsRef.current = bounds;
    // Only show "Search this area" after initial load
    if (initialLoadDone.current) {
      setShowSearchThisArea(true);
    } else {
      initialLoadDone.current = true;
    }
  }, []);

  // Search this area - fetch places for current map bounds
  const searchThisArea = async () => {
    setShowSearchThisArea(false);
    const bounds = mapBoundsRef.current;
    if (!bounds) return;
    const query = parseSearchQuery(searchQuery).placeName || (selectedCategory === 'all' ? '*' : selectedCategory);
    navigateMapSearch(query, { location: 'map', minLat: String(bounds.minLat), maxLat: String(bounds.maxLat), minLng: String(bounds.minLng), maxLng: String(bounds.maxLng), userLat: String(bounds.center[0]), userLng: String(bounds.center[1]) });
  };

  // Give an autocomplete selection its own history entry while keeping it on the map.
  const handleSuggestionSelect = (suggestion: SearchResult) => {
    navigateMapSearch(suggestion.name, suggestion.id ? { selected: suggestion.id } : undefined);
  };

  // Handle search submit (Enter key) — search and show results on map
  const runSearch = async (query: string) => {
    if (query.trim()) {
      searchIntentRef.current = true;
      const requestId = ++placesRequestRef.current;
      setShowSuggestions(false);
      setShowSearchOverlay(false);
      setLoading(true); setLoadedRoute(''); setSearchMessage(''); setShowDemoFallback(false);
      setSheetHeightPx(getSnapPoints()[1]);
      
      try {
        // Search via API (same endpoint as autocomplete, but with higher limit)
        const params = new URLSearchParams({
          q: query.trim(),
          ...(actualCoordinatesRef.current ? { userLat: String(actualCoordinatesRef.current[0]), userLng: String(actualCoordinatesRef.current[1]) } : {}),
          limit: '30', evidence: 'defer',
        });
        
        for (const [key, apiKey] of [['where','where'],['need','need'],['location','location'],['lat','userLat'],['lng','userLng'],['minLat','minLat'],['maxLat','maxLat'],['minLng','minLng'],['maxLng','maxLng']]) {
          if (typeof router.query[key] === 'string') params.set(apiKey, router.query[key] as string);
        }
        if (parseSearchQuery(query).useCurrentLocation) {
          // A map center is not a device fix, even when an earlier route supplied lat/lng.
          const point = actualCoordinatesRef.current || await new Promise<[number, number]>((resolve, reject) => {
            if (!navigator.geolocation) { reject(new Error('Location is unavailable. Enter a city instead.')); return; }
            navigator.geolocation.getCurrentPosition(position => resolve([position.coords.latitude, position.coords.longitude]), () => reject(new Error('Location access was not available. Enter a city instead.')), { timeout: 10000 });
          });
          if (requestId !== placesRequestRef.current) return;
          actualCoordinatesRef.current = point;
          for (const key of ['where','minLat','maxLat','minLng','maxLng']) params.delete(key);
          params.set('location', 'current'); params.set('userLat', String(point[0])); params.set('userLng', String(point[1]));
        }
        const response = await fetch(`/api/search?${params}`);
        const data = await response.json();
        
        if (!response.ok || !Array.isArray(data.suggestions)) throw new Error(data.error || 'Search unavailable');
        if (requestId !== placesRequestRef.current) return;
        setResolvedLocation(data.location?.label || 'Any location'); setLoadedRoute(router.asPath);
        setShowDemoFallback(shouldOfferDemoRestaurant(query, data.suggestions, data.partial));
        setSearchQuery(query);
        if (data.suggestions.length > 0) {
          // Convert search suggestions to PlaceCardType for the map
          const searchPlaces: PlaceCardType[] = data.suggestions
            .filter((s: any) => typeof router.query.selected !== 'string' || s.id === router.query.selected)
            .filter((s: any) => typeof s.id === 'string' && s.id.trim() && Number.isFinite(s.latitude) && Number.isFinite(s.longitude))
            .map((s: any) => ({
              ...s,
              id: s.id,
              name: s.name,
              latitude: s.latitude,
              longitude: s.longitude,
              category: s.category || 'Place',
              city: s.city || '',
              address: s.address || '',
              distance: s.distance,
              signals: s.signals || [],
              topSignals: s.topSignals || [],
              evidenceStatus: s.evidenceStatus,
            }));
          
          if (requestId === placesRequestRef.current) { setPlaces(searchPlaces); setFitKey(requestId); }
          
          // The map fits the results (MapFitResults); the first one is selected.
          if (searchPlaces[0] && requestId === placesRequestRef.current) setSelectedPlaceId(searchPlaces[0].id);
          
          console.log(`[MapScreen] Search "${query}" returned ${searchPlaces.length} places on map`);
          setLoading(false);
          if (data.evidencePending) {
            params.set('evidence', 'full');
            try {
              const enrichedResponse = await fetch(`/api/search?${params}`);
              const enriched = await enrichedResponse.json();
              if (!enrichedResponse.ok || !Array.isArray(enriched.suggestions)) throw new Error('Guest reports unavailable');
              if (requestId === placesRequestRef.current) {
                const byId = new Map(enriched.suggestions.map((place: any) => [place.id, place]));
                const updated = searchPlaces.map(place => ({ ...place, ...(byId.get(place.id) as any || { evidenceStatus: 'unavailable' }) }));
                if (params.get('need')) updated.sort((a: any,b: any) => (b.matchScore ?? -1) - (a.matchScore ?? -1));
                setPlaces(updated);
              }
            } catch { if (requestId === placesRequestRef.current) setPlaces(previous => previous.map(place => ({ ...place, evidenceStatus: 'unavailable' }))); }
          }
        } else {
          console.log(`[MapScreen] Search "${query}" returned no results`);
          if (requestId === placesRequestRef.current) setPlaces([]);
        }
      } catch (error) {
        console.error('[MapScreen] Search error:', error);
        if (requestId === placesRequestRef.current) { setPlaces([]); setSearchMessage('We could not load this. Check your internet and try again.'); }
      } finally {
        if (requestId === placesRequestRef.current) setLoading(false);
      }
      
      // Evidence may finish later; preserve the user's current sheet position.
    }
  };
  const navigateMapSearch = (query: string, override?: Record<string, string>) => {
    if (!query.trim()) return;
    const next: Record<string, string> = { q: query.trim() };
    const parsed = parseSearchQuery(query);
    if (!parsed.city && !parsed.useCurrentLocation) {
      for (const key of ['where','need','location','lat','lng','minLat','maxLat','minLng','maxLng']) if (typeof router.query[key] === 'string') next[key] = router.query[key] as string;
    }
    if (!parsed.city && !next.lat && actualCoordinatesRef.current) { next.lat = String(actualCoordinatesRef.current[0]); next.lng = String(actualCoordinatesRef.current[1]); }
    if (parsed.useCurrentLocation) next.location = 'current';
    if (override) { if (override.location === 'map') { delete next.where; for (const key of ['minLat','maxLat','minLng','maxLng']) delete next[key]; } for (const [key,value] of Object.entries(override)) next[key === 'userLat' ? 'lat' : key === 'userLng' ? 'lng' : key] = value; }
    setShowSearchOverlay(false); setShowSuggestions(false);
    const unchanged = Object.keys(router.query).length === Object.keys(next).length && Object.entries(next).every(([key,value]) => router.query[key] === value);
    if (unchanged) void runSearch(query);
    else void router.push({ pathname: '/app/map', query: next }, undefined, { shallow: true });
  };
  const handleSearch = () => { navigateMapSearch(searchQuery); };

  // Center on user location - request fresh geolocation
  const centerOnUser = () => {
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const loc: [number, number] = [position.coords.latitude, position.coords.longitude];
          actualCoordinatesRef.current = loc;
          setUserLocation(loc);
          setMapCenter(loc);
        },
        (error) => {
          console.log('Location error:', error);
          // Fall back to cached location
          setMapCenter(userLocation);
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0 // Force fresh location
        }
      );
    } else {
      // Fall back to cached location if geolocation not available
      setMapCenter(userLocation);
    }
  };

  // Handle back navigation
  const handleBack = () => {
    if (canGoBackInApp()) router.back(); else void router.replace('/app', undefined, { locale });
  };

  // Dynamic sheet height based on drag state
  const getSheetStyle = () => {
    return {
      height: `${sheetHeightPx}px`,
      transition: isDragging.current ? 'none' : SHEET_EASE,
    };
  };

  // ============================================
  // SIGNAL DISPLAY HELPERS (matches iOS HomeScreen.tsx exactly)
  // ============================================
  type SignalType = 'positive' | 'neutral' | 'negative';

  const kindName = categories.find(kind => kind.id === selectedCategory)?.name || 'Places';
  const colors = isDark ? { bg: '#111018', panel: '#1d1a26', text: '#f8fafc', muted: '#bcc5d3', line: '#383344', accent: '#8a3bb8', link: '#d9a8f5', soft: '#2a2535' } : { bg: '#f7f7fa', panel: '#fff', text: '#202124', muted: '#596170', line: '#e3dfe9', accent: '#6c2496', link: '#6c2496', soft: '#f1eef5' };

  return (
    <AppLayout hideTabBar>
      <Head>
        <title>{`${copy('Map')} | Tavvy`}</title>
        <meta name="description" content="Explore places on the map" />
        <link
          rel="stylesheet"
          href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
          integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY="
          crossOrigin=""
        />
      </Head>

      <div className={`map-screen map-${selectedMapStyle}`} ref={mapViewportRef}>
        {/* Top Controls */}
        <div className="top-controls">
          {/* Back Button & Search Bar */}
          <div className="search-row" ref={searchRowRef}>
            <button type="button" className="back-btn" aria-label={copy('Back')} onClick={handleBack}>
              <FiArrowLeft size={24} />
            </button>
            <div 
              className={`search-bar ${isSearchFocused ? 'focused' : ''}`}
              onClick={() => {
                setShowSearchOverlay(true);
                setTimeout(() => searchInputRef.current?.focus(), 100);
              }}
            >
              <FiSearch size={18} className="search-icon" />
              <span
                className={searchQuery ? "search-placeholder-text typed" : "search-placeholder-text"}
              >
                {searchQuery || copy('Search for a place or a town')}
              </span>
              {searchQuery && (
                <button type="button" className="clear-btn" aria-label={copy('Clear')} onClick={(e) => {
                  e.stopPropagation();
                  setSearchSuggestionsList([]); setShowSuggestions(false);
                  void router.push('/app/map', undefined, { shallow: true });
                }}>
                  <FiX size={18} />
                </button>
              )}
            </div>
          </div>

          {/* Category Pills */}
          <div className="category-pills">
            {categories.map((cat) => {
              const isSelected = selectedCategory === cat.id;
              const IconComponent = cat.icon;
              return (
                <button
                  key={cat.id}
                  className={`category-pill ${isSelected ? 'selected' : ''}`}
                  aria-pressed={isSelected} onClick={() => handleCategorySelect(cat.id)}
                >
                  {IconComponent && <IconComponent size={14} style={{ marginRight: 4 }} />}
                  {copy(cat.name)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Search This Area Button */}
        {showSearchThisArea && (
          <button className="search-this-area-btn" onClick={searchThisArea}>
            <FiRefreshCw size={16} />
            <span>{copy('Search this area')}</span>
          </button>
        )}

        {/* Full-Screen Search Overlay */}
        {showSearchOverlay && (
          <div className="search-overlay">
            <div className="search-overlay-header">
              <button type="button" className="overlay-back-btn" aria-label={copy('Back')} onClick={() => {
                setShowSearchOverlay(false);
                setShowSuggestions(false);
              }}>
                <FiArrowLeft size={24} />
              </button>
              <div className="overlay-search-bar">
                <FiSearch size={18} className="search-icon" />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder={copy('Search for a place or a town')} aria-label={copy('Search for a place or a town')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      handleSearch();
                    }
                  }}
                  autoFocus
                />
                {isSearching && <div className="search-spinner" />}
                {searchQuery && !isSearching && (
                  <button type="button" className="clear-btn" aria-label={copy('Clear')} onClick={() => {
                    setSearchSuggestionsList([]); setShowSuggestions(false); setShowSearchOverlay(false);
                    void router.push('/app/map', undefined, { shallow: true });
                  }}>
                    <FiX size={18} />
                  </button>
                )}
              </div>
            </div>
            <div className="search-overlay-results">
              {searchSuggestionsList.length > 0 ? (
                searchSuggestionsList.map((suggestion) => (
                  <button
                    key={suggestion.id}
                    className="overlay-suggestion-item"
                    onClick={() => handleSuggestionSelect(suggestion)}
                  >
                    <div className="overlay-suggestion-icon">
                      <FiMapPin size={18} />
                    </div>
                    <div className="overlay-suggestion-content">
                      <span className="overlay-suggestion-name">{suggestion.name}</span>
                      <span className="overlay-suggestion-address">
                        {(suggestion as any).address || suggestion.city || word(categoryName(suggestion.category))}
                      </span>
                    </div>
                    <FiArrowRight size={18} className="overlay-suggestion-arrow" />
                  </button>
                ))
              ) : searchQuery.length >= 2 && !isSearching ? (
                <div className="overlay-no-results">
                  <p>{copy('Nothing matches that. Try another word.')}</p>
                </div>
              ) : !searchQuery ? (
                <div className="overlay-hint">
                  <p>{copy('Type a name, a kind of food or a town.')}</p>
                </div>
              ) : null}
            </div>
          </div>
        )}

        {/* Map Container */}
        <div className="map-container">
          {mapReady && typeof window !== 'undefined' && (
            <MapContainer
              center={mapCenter}
              zoom={mapZoom}
              style={{ height: '100%', width: '100%' }}
              zoomControl={false}
            >
              <TileLayer
                attribution={MAP_STYLES[selectedMapStyle].attribution}
                url={MAP_STYLES[selectedMapStyle].url}
              />
              {/* Map Events - detect pan/zoom */}
              <MapEvents onMoveEnd={onMapMoveEnd} />
              {/* User location blue dot */}
              <Circle
                center={userLocation}
                radius={30}
                pathOptions={{
                  color: '#2563eb',
                  fillColor: '#2563eb',
                  fillOpacity: 1,
                  weight: 3,
                }}
              />
              <Circle
                center={userLocation}
                radius={100}
                pathOptions={{
                  color: '#2563eb',
                  fillColor: '#2563eb',
                  fillOpacity: 0.2,
                  weight: 1,
                }}
              />
              {/* Place markers */}
              {places.map((place, index) => {
                const isSelected = selectedPlaceId === place.id || index === 0;
                const markerHtml = `
                  <div style="
                    width: ${isSelected ? '42px' : '36px'};
                    height: ${isSelected ? '42px' : '36px'};
                    background-color: ${isSelected ? '#6c2496' : '#8a3bb8'};
                    border-radius: 50%;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    box-shadow: 0 2px 8px rgba(0,0,0,0.3);
                    border: ${isSelected ? '3px solid white' : 'none'};
                    cursor: pointer;
                  ">
                    <svg width="${isSelected ? '20' : '18'}" height="${isSelected ? '20' : '18'}" viewBox="0 0 24 24" fill="white">
                      <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
                    </svg>
                  </div>
                `;
                
                return place.latitude && place.longitude && L && (
                  <Marker
                    key={place.id}
                    position={[place.latitude, place.longitude]}
                    icon={L.divIcon({
                      html: markerHtml,
                      className: '',
                      iconSize: [isSelected ? 42 : 36, isSelected ? 42 : 36],
                      iconAnchor: [isSelected ? 21 : 18, isSelected ? 42 : 36],
                    })}
                    eventHandlers={{
                      click: () => {
                        setSelectedPlaceId(place.id);
                        // Scroll to the place card
                        const cardElement = document.getElementById(`place-card-${place.id}`);
                        if (cardElement) {
                          cardElement.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' });
                        }
                      }
                    }}
                  />
                );
              })}
              {/* Map center updater - responds to mapCenter state changes */}
              <MapCenterUpdater center={mapCenter} zoom={mapZoom} />
              <MapFitResults places={places} fitKey={fitKey} bottomPad={sheetHeightPx} />
            </MapContainer>
          )}

          <div className="map-controls-bottom" style={sheetFull ? { display: 'none' } : undefined}>
            <button type="button" className={`map-control-btn ${selectedMapStyle === 'satellite' ? 'active' : ''}`} aria-label={copy('Satellite view')} aria-pressed={selectedMapStyle === 'satellite'} onClick={() => setSelectedMapStyle(selectedMapStyle === 'satellite' ? (isDark ? 'dark' : 'light') : 'satellite')}><FiLayers size={20} /></button>
            <button type="button" className="map-control-btn" aria-label={copy('Use my location')} onClick={centerOnUser}><FiNavigation size={20} /></button>
          </div>
        </div>

        {/* Bottom Sheet */}
        <div 
          className="bottom-sheet"
          ref={sheetRef}
          style={getSheetStyle()}
          onClickCapture={event => { if (performance.now() < suppressClickUntilRef.current) { event.preventDefault(); event.stopPropagation(); } }}
        >
        {searchMessage && <p role="status" className="search-scope">{copy(searchMessage)}</p>}
        {/* Draggable Handle — drag anywhere on this header; tap to toggle */}
          <div
            className="sheet-handle"
            role="button" tabIndex={0} aria-label={copy('Show more or less of the list')} aria-expanded={sheetHeightPx > SNAP_COLLAPSED + 20}
            onKeyDown={event => {
              if (['ArrowUp','ArrowDown','Home','End','Enter',' '].includes(event.key)) {
                event.preventDefault(); const snaps = getSnapPoints();
                const target = event.key === 'Home' ? snaps[0] : event.key === 'End' ? snaps[2] : event.key === 'ArrowUp' ? snaps.find(h => h > sheetHeightPx + 8) ?? snaps[2] : event.key === 'ArrowDown' ? [...snaps].reverse().find(h => h < sheetHeightPx - 8) ?? snaps[0] : sheetHeightPx <= SNAP_COLLAPSED + 20 ? snaps[1] : snaps[0];
                setSheetHeightPx(target);
              }
            }}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={handleTouchEnd}
            onMouseDown={handleMouseDown}
            onClick={() => {
              // Ignore the click that follows a real drag — only treat true taps as toggles
              if (performance.now() < suppressClickUntilRef.current) return;
              didDrag.current = false;
              const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
              if (sheetHeightPx <= SNAP_COLLAPSED + 20) {
                setSheetHeightPx(vh * 0.5);
              } else {
                setSheetHeightPx(SNAP_COLLAPSED);
              }
            }}
          >
            <div className="handle-bar" />
            <span className="handle-hint">{sheetHeightPx <= SNAP_COLLAPSED + 20 ? copy('Pull up to see places') : ''}</span>
          </div>

          {/* The full header is a grab area, including the title. */}
          <div className="sheet-header" onTouchStart={handleTouchStart} onTouchMove={handleTouchMove} onTouchEnd={handleTouchEnd} onTouchCancel={handleTouchEnd} onMouseDown={handleMouseDown}>
            {/* One compact header: title, "N places · scope", and Add a place (anything that can get a review is a place). */}
            <div className="sheet-heading">
              <h2 className="sheet-title">{selectedCategory === 'all' ? (searchQuery || copy('Nearby places')) : copy(kindName)}</h2>
              <p className="sheet-meta">{loading ? copy('Searching…') : copy(resolvedLocation)}</p>
            </div>
            <Link href="/app/add" className="add-place-btn" onMouseDown={e => e.stopPropagation()} onTouchStart={e => e.stopPropagation()}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
              {copy('Add a place')}
            </Link>
            {selectedCategory !== 'all' && (
              <button type="button" className="close-btn" aria-label={copy('Clear')} onClick={() => handleCategorySelect('all')}>
                <IoClose size={24} />
              </button>
            )}
          </div>

          {/* Place Cards */}
          <div className="places-list" ref={listRef}>
            {loading ? (
              <div className="loading">
                <div className="spinner" />
                <p>{copy('Looking for places…')}</p>
              </div>
            ) : places.length === 0 ? (
              <div className="empty-state">
                {showDemoFallback ? <Link className="demo-fallback" href={DEMO_RESTAURANT_HREF}><strong>Trattoria Tavvy</strong><span>{copy('An example of a full page')}</span></Link> : <><p>{copy(searchMessage || 'No places here yet')}</p><p className="empty-hint">{copy('Zoom out, move the map or search for a name.')}</p><Link href="/app/add" className="add-place-prompt"><span className="add-place-prompt-icon">+</span><span><strong>{copy('Missing something?')}</strong><small>{copy('Add it. A restaurant, a ride, even a public restroom.')}</small></span></Link></>}
              </div>
            ) : (
              places.map((place) => (
                <SignalCard
                  key={place.id}
                  place={{ ...place,
                    distance: actualCoordinatesRef.current && validCoordinates(place) ? distanceKm({latitude:actualCoordinatesRef.current[0],longitude:actualCoordinatesRef.current[1]},place)*1000 : place.distance,
                    reviewSummary: (place as any).reviewSummary || previewSummaries[place.id] } as any}
                  onClick={() => router.push(`/app/place/${encodeURIComponent(canonicalPlaceId(place.id))}`, undefined, { locale })}
                />
              ))
            )}
          </div>
        </div>
      </div>

      <style jsx global>{`
.map-screen{position:fixed;inset:0;background:${colors.bg};color:${colors.text};font-size:17px}
.map-screen button{font:inherit;color:inherit;cursor:pointer}.map-screen button:focus-visible,.map-screen a:focus-visible,.map-screen .sheet-handle:focus-visible{outline:3px solid ${colors.link};outline-offset:2px}
.map-screen .top-controls{position:absolute;inset:0 0 auto;z-index:1000;padding:max(12px,env(safe-area-inset-top)) 16px 12px;pointer-events:none}.map-screen .top-controls>*{pointer-events:auto}
.map-screen .search-row{display:flex;gap:10px;margin-bottom:10px;max-width:640px}
.map-screen .back-btn,.map-screen .map-control-btn,.map-screen .overlay-back-btn{flex:none;width:50px;height:50px;border:0;border-radius:50%;background:${colors.panel};display:grid;place-items:center;box-shadow:0 2px 12px #0003}
.map-screen .search-bar{flex:1;min-width:0;display:flex;align-items:center;gap:10px;height:50px;padding:0 6px 0 16px;border-radius:25px;background:${colors.panel};box-shadow:0 2px 12px #0003;cursor:text}
.map-screen .search-icon{flex:none;color:${colors.muted}}.map-screen .search-placeholder-text{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:${colors.muted}}.map-screen .search-placeholder-text.typed{color:${colors.text}}
.map-screen .clear-btn,.map-screen .close-btn{flex:none;width:44px;height:44px;border:0;background:none;display:grid;place-items:center;color:${colors.muted}}
.map-screen .category-pills{display:flex;gap:8px;overflow-x:auto;padding:2px 16px 6px;margin:0 -16px;scrollbar-width:none}.map-screen .category-pills::-webkit-scrollbar{display:none}
.map-screen .category-pill{flex:none;display:flex;align-items:center;gap:3px;min-height:44px;padding:0 17px;border:0;border-radius:22px;background:${colors.panel};font-size:16px;box-shadow:0 1px 6px #0002}.map-screen .category-pill.selected{background:${colors.accent};color:#fff}
.map-screen .search-this-area-btn{position:absolute;top:calc(max(12px,env(safe-area-inset-top)) + 124px);left:50%;transform:translateX(-50%);z-index:1000;display:flex;align-items:center;gap:8px;min-height:44px;padding:0 20px;border:0;border-radius:22px;background:${colors.accent};color:#fff;font-size:16px;font-weight:600;white-space:nowrap;box-shadow:0 3px 14px #0004}
.map-screen .search-overlay{position:fixed;inset:0;z-index:2000;background:${colors.bg};display:flex;flex-direction:column}.map-screen .search-overlay-header{display:flex;gap:10px;padding:max(12px,env(safe-area-inset-top)) 16px 12px;max-width:640px;width:100%;box-sizing:border-box;margin:0 auto}
.map-screen .overlay-back-btn{box-shadow:none}.map-screen .overlay-search-bar{flex:1;min-width:0;display:flex;align-items:center;gap:10px;height:50px;padding:0 6px 0 16px;border-radius:25px;background:${colors.panel}}.map-screen .overlay-search-bar:focus-within{box-shadow:0 0 0 2px ${colors.link}}.map-screen .overlay-search-bar input{flex:1;min-width:0;border:0;outline:0;background:none;color:inherit;font:inherit}
.map-screen .search-overlay-results{flex:1;overflow-y:auto;padding:6px 16px 40px;max-width:640px;width:100%;box-sizing:border-box;margin:0 auto}
.map-screen .overlay-suggestion-item{display:flex;align-items:center;gap:14px;width:100%;min-height:66px;margin-bottom:9px;padding:10px 16px;border:0;border-radius:18px;background:${colors.panel};text-align:start}.map-screen .overlay-suggestion-icon{flex:none;color:${colors.link};display:grid}.map-screen .overlay-suggestion-content{flex:1;min-width:0}.map-screen .overlay-suggestion-name{display:block;font-weight:600;line-height:1.3}.map-screen .overlay-suggestion-address{display:block;font-size:15px;line-height:1.35;color:${colors.muted};margin-top:2px}.map-screen .overlay-suggestion-arrow{flex:none;color:${colors.muted}}
.map-screen .overlay-hint,.map-screen .overlay-no-results{padding:14px 2px;color:${colors.muted}}.map-screen .overlay-hint p,.map-screen .overlay-no-results p{margin:0}
.map-screen .search-spinner,.map-screen .spinner{flex:none;width:20px;height:20px;margin-inline-end:12px;border-radius:50%;border:3px solid ${colors.line};border-top-color:${colors.link};animation:mapspin .8s linear infinite}@keyframes mapspin{to{transform:rotate(360deg)}}
.map-screen .map-container{position:absolute;inset:0}.map-dark .leaflet-tile-pane{filter:invert(1) hue-rotate(180deg) brightness(.85) contrast(.85) saturate(.6)}.map-dark .leaflet-container{background:#1b1a20}
.map-screen .map-controls-bottom{position:absolute;inset-inline-end:16px;bottom:calc(var(--sheet-h,0px) + 16px);transition:bottom .25s cubic-bezier(.2,.8,.2,1);z-index:1000;display:flex;flex-direction:column;gap:10px}.map-screen .map-control-btn.active{background:${colors.accent};color:#fff}
.map-screen .bottom-sheet{position:absolute;inset:auto 0 0;background:${colors.bg};border-radius:24px 24px 0 0;box-shadow:0 -4px 24px rgba(0,0,0,${isDark ? '.5' : '.15'});z-index:1001;display:flex;flex-direction:column;will-change:height;overflow:hidden}
.map-screen .sheet-handle{padding:12px 12px 8px;display:flex;flex-direction:column;align-items:center;gap:5px;cursor:grab;user-select:none;touch-action:none;flex-shrink:0}.map-screen .handle-bar{width:44px;height:5px;border-radius:3px;background:${colors.line}}.map-screen .handle-hint{font-size:15px;color:${colors.muted}}
.map-screen .sheet-header{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:2px 20px 14px;flex-shrink:0;cursor:grab;user-select:none;touch-action:none}.map-screen .sheet-heading{flex:1;min-width:0}.map-screen .sheet-title{margin:0;font-size:22px;line-height:1.2;letter-spacing:-.02em;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.map-screen .sheet-meta{margin:3px 0 0;font-size:15px;line-height:1.35;color:${colors.muted};overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.map-screen .add-place-btn{flex:none;display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 17px 0 13px;border-radius:22px;background:${colors.panel};color:${colors.link};font-size:16px;font-weight:600;text-decoration:none;white-space:nowrap}
.map-screen .search-scope{margin:14px 20px 0;padding:12px 16px;border-radius:16px;background:${colors.panel};font-size:16px;line-height:1.4}
.map-screen .places-list{flex:1;min-height:0;overflow-y:auto;overscroll-behavior-y:contain;padding:0 20px max(20px,env(safe-area-inset-bottom))}
.map-screen .loading{display:flex;align-items:center;padding:14px 0;color:${colors.muted}}.map-screen .loading p{margin:0}
.map-screen .empty-state{padding:4px 0}.map-screen .empty-state p{margin:0 0 4px;font-weight:600}.map-screen .empty-state .empty-hint{font-weight:400;color:${colors.muted}}
.map-screen .add-place-prompt,.map-screen .demo-fallback{display:flex;align-items:center;gap:14px;margin-top:18px;padding:16px;border-radius:18px;background:${colors.panel};color:${colors.text};text-decoration:none;max-width:480px}.map-screen .demo-fallback{flex-direction:column;align-items:flex-start;gap:3px}.map-screen .add-place-prompt small,.map-screen .demo-fallback span{display:block;font-size:15px;line-height:1.4;color:${colors.muted};margin-top:2px}.map-screen .add-place-prompt-icon{flex:none;width:44px;height:44px;border-radius:14px;background:${colors.soft};color:${colors.link};font-size:26px;display:grid;place-items:center}
@media(min-width:900px){.map-screen .bottom-sheet{inset-inline:16px auto;width:440px}}
@media(prefers-reduced-motion:reduce){.map-screen .bottom-sheet,.map-screen .map-controls-bottom{transition-duration:.01ms!important}}
      `}</style>
    </AppLayout>
  );
}

export async function getStaticProps({ locale }: { locale: string }) {
  return {
    props: {
      ...(await serverSideTranslations(locale, ['common'])),
    },
  };
}
