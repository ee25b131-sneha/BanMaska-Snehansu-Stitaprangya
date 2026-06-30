/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  MapPin,
  RefreshCw,
  Search,
  Navigation,
  CheckCircle,
  AlertOctagon,
  HelpCircle,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { DistrictId, Issue } from '../types';
import {
  calculateHaversineDistance,
  reverseGeocode,
  geocodeAddress,
  resolveDistrictRule,
  GeocodeResult,
  ResolutionDecision,
} from '../utils/districtResolver';
import { routeToAuthority } from '../utils/routeToAuthority';

interface InteractiveMapProps {
  districtId: string;
  issues?: Issue[];
  selectedIssueId?: string | null;
  onSelectIssue?: (issueId: string) => void;
  interactive?: boolean; // Can user drop a pin?
  onPinDropped?: (
    coordinates: string,
    authority: string,
    isUnconfirmed: boolean,
    districtOverride?: DistrictId
  ) => void;
  pinnedCoordinates?: string; // current active reporter pin
}

// Default center of map in Odisha fallback
const DEFAULT_CENTER = { lat: 20.2961, lng: 85.8245 };

export default function InteractiveMap({
  districtId,
  issues = [],
  selectedIssueId = null,
  onSelectIssue,
  interactive = false,
  onPinDropped,
  pinnedCoordinates,
}: InteractiveMapProps) {
  // References for map container and instance
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains('dark'));

  // User starting location states
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [userGeocodeInfo, setUserGeocodeInfo] = useState<GeocodeResult | null>(null);
  const [isLocatingUser, setIsLocatingUser] = useState(false);
  const [userLocationError, setUserLocationError] = useState('');
  const [manualAddressInput, setManualAddressInput] = useState('');

  // Pin state
  const [pinCoords, setPinCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [pinGeocodeInfo, setPinGeocodeInfo] = useState<GeocodeResult | null>(null);
  const [isGeocodingPin, setIsGeocodingPin] = useState(false);
  const [decision, setDecision] = useState<ResolutionDecision | null>(null);
  const [routedAuthority, setRoutedAuthority] = useState<string>('');
  const [isUnconfirmed, setIsUnconfirmed] = useState(false);

  // Confirmation modal states
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [tempPinCoords, setTempPinCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [tempGeocodeInfo, setTempGeocodeInfo] = useState<GeocodeResult | null>(null);
  const [tempDecision, setTempDecision] = useState<ResolutionDecision | null>(null);
  const [tempRoutedAuthority, setTempRoutedAuthority] = useState('');
  const [tempIsUnconfirmed, setTempIsUnconfirmed] = useState(false);

  // Map state trackers
  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number }>(() => {
    if (pinnedCoordinates) {
      const parts = pinnedCoordinates.split(',');
      const lt = parseFloat(parts[0]?.trim());
      const lg = parseFloat(parts[1]?.trim());
      if (!isNaN(lt) && !isNaN(lg)) return { lat: lt, lng: lg };
    }
    return DEFAULT_CENTER;
  });
  const [mapZoom, setMapZoom] = useState(13);

  // Markers refs to easily manipulate them without full map redraws
  const userMarkerRef = useRef<maplibregl.Marker | null>(null);
  const pinMarkerRef = useRef<maplibregl.Marker | null>(null);
  const issueMarkersRef = useRef<maplibregl.Marker[]>([]);

  // Keep references to prevent stale closures in map event handlers
  const userCoordsRef = useRef(userCoords);
  userCoordsRef.current = userCoords;
  const userGeocodeInfoRef = useRef(userGeocodeInfo);
  userGeocodeInfoRef.current = userGeocodeInfo;
  const interactiveRef = useRef(interactive);
  interactiveRef.current = interactive;
  const onPinDroppedRef = useRef(onPinDropped);
  onPinDroppedRef.current = onPinDropped;
  const onSelectIssueRef = useRef(onSelectIssue);
  onSelectIssueRef.current = onSelectIssue;

  // Watch for theme changes (via system or toggles) using MutationObserver
  useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains('dark'));
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  // Update MapLibre style on theme toggle (using OpenFreeMap's styles)
  useEffect(() => {
    if (mapRef.current) {
      mapRef.current.setStyle(isDark
        ? 'https://tiles.openfreemap.org/styles/dark-matter'
        : 'https://tiles.openfreemap.org/styles/liberty'
      );
    }
  }, [isDark]);

  // Initializing the MapLibre GL map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: isDark
        ? 'https://tiles.openfreemap.org/styles/dark-matter'
        : 'https://tiles.openfreemap.org/styles/liberty',
      center: [mapCenter.lng, mapCenter.lat],
      zoom: mapZoom,
    });

    mapRef.current = map;

    // Standard navigation controls
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

    map.on('load', () => {
      setMapReady(true);
    });

    // Handle map clicks
    map.on('click', (e) => {
      if (interactiveRef.current) {
        handleMapClick(e.lngLat.lat, e.lngLat.lng);
      }
    });

    // Sync map movements
    map.on('zoomend', () => {
      setMapZoom(map.getZoom());
    });

    map.on('moveend', () => {
      const c = map.getCenter();
      setMapCenter({ lat: c.lat, lng: c.lng });
    });

    return () => {
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, []);

  // Trigger browser geolocation on mount if interactive
  useEffect(() => {
    if (interactive) {
      handleQueryGeolocation();
    }
  }, [interactive]);

  // Sync with prop pinnedCoordinates when it changes externally
  useEffect(() => {
    if (pinnedCoordinates) {
      const parts = pinnedCoordinates.split(',');
      const lt = parseFloat(parts[0]?.trim());
      const lg = parseFloat(parts[1]?.trim());
      if (!isNaN(lt) && !isNaN(lg)) {
        const curPin = { lat: lt, lng: lg };
        if (!pinCoords || pinCoords.lat !== lt || pinCoords.lng !== lg) {
          setPinCoords(curPin);
          setMapCenter(curPin);
          if (mapRef.current) {
            mapRef.current.flyTo({ center: [lg, lt], zoom: 14 });
          }
          // Reverse-geocode to get the full routing data
          handleReverseGeocodePin(lt, lg);
        }
      }
    }
  }, [pinnedCoordinates]);

  // Render User Marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    if (userCoords) {
      if (!userMarkerRef.current) {
        const el = document.createElement('div');
        el.className = 'flex items-center justify-center bg-indigo-600 border-2 border-white rounded-full px-2.5 py-1 shadow-md text-[10px] font-black text-white whitespace-nowrap z-50';
        el.innerText = 'YOU';

        userMarkerRef.current = new maplibregl.Marker({ element: el })
          .setLngLat([userCoords.lng, userCoords.lat])
          .addTo(map);
      } else {
        userMarkerRef.current.setLngLat([userCoords.lng, userCoords.lat]);
      }
    } else {
      if (userMarkerRef.current) {
        userMarkerRef.current.remove();
        userMarkerRef.current = null;
      }
    }
  }, [userCoords?.lat, userCoords?.lng, mapReady]);

  // Render Dropped Pin Marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    if (pinCoords) {
      if (!pinMarkerRef.current) {
        const el = document.createElement('div');
        el.className = 'relative animate-bounce z-50';
        el.style.animationDuration = '2s';
        el.innerHTML = `
          <div class="relative flex flex-col items-center">
            <svg class="w-8 h-8 text-rose-500 fill-rose-500/20 filter drop-shadow-md" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"></path>
              <circle cx="12" cy="10" r="3"></circle>
            </svg>
            <span class="absolute -top-1 -right-1 w-3 h-3 bg-rose-500 border-2 border-white rounded-full animate-ping"></span>
          </div>
        `;

        pinMarkerRef.current = new maplibregl.Marker({ element: el })
          .setLngLat([pinCoords.lng, pinCoords.lat])
          .addTo(map);
      } else {
        pinMarkerRef.current.setLngLat([pinCoords.lng, pinCoords.lat]);
      }
    } else {
      if (pinMarkerRef.current) {
        pinMarkerRef.current.remove();
        pinMarkerRef.current = null;
      }
    }
  }, [pinCoords?.lat, pinCoords?.lng, mapReady]);

  // Render Other Registered Issues Markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    // Reset previous issues markers
    issueMarkersRef.current.forEach((m) => m.remove());
    issueMarkersRef.current = [];

    issues.forEach((issue) => {
      const parts = issue.coordinates.split(',');
      const lt = parseFloat(parts[0]?.trim());
      const lg = parseFloat(parts[1]?.trim());
      if (isNaN(lt) || isNaN(lg)) return;

      const isSelected = selectedIssueId === issue.issue_id;
      const el = document.createElement('div');
      el.className = `w-5 h-5 rounded-full border-2 border-white shadow-md flex items-center justify-center cursor-pointer transition-all hover:scale-115 ${
        isSelected ? 'bg-teal-500 scale-110 ring-2 ring-teal-500/50' : 'bg-slate-400 dark:bg-slate-500'
      }`;
      el.innerHTML = `<span class="w-1.5 h-1.5 bg-white rounded-full"></span>`;

      el.onclick = (e) => {
        e.stopPropagation();
        if (onSelectIssueRef.current) {
          onSelectIssueRef.current(issue.issue_id);
        }
      };

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([lg, lt])
        .addTo(map);

      issueMarkersRef.current.push(marker);
    });

    return () => {
      issueMarkersRef.current.forEach((m) => m.remove());
      issueMarkersRef.current = [];
    };
  }, [issues, selectedIssueId, mapReady]);

  // Query browser Geolocation
  const handleQueryGeolocation = () => {
    setIsLocatingUser(true);
    setUserLocationError('');

    if (!navigator.geolocation) {
      setUserLocationError('Browser does not support GPS Geolocation. Please type your starting area.');
      setIsLocatingUser(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const uCoords = { lat, lng };
        setUserCoords(uCoords);
        setMapCenter(uCoords);
        if (mapRef.current) {
          mapRef.current.flyTo({ center: [lng, lat], zoom: 13 });
        }

        try {
          const geocodeResult = await reverseGeocode(lat, lng);
          setUserGeocodeInfo(geocodeResult);

          // Auto drop pin at user location on initial successful load if no pin exists
          if (!pinCoords) {
            setPinCoords(uCoords);
            await evaluatePinDecision(lat, lng, geocodeResult, uCoords, geocodeResult);
          }
        } catch (err) {
          console.error('User Geocode failed:', err);
        } finally {
          setIsLocatingUser(false);
        }
      },
      (err) => {
        console.warn('Geolocation blocked or failed:', err);
        setUserLocationError('GPS access blocked. Please enter your city/area below to set your location context.');
        setIsLocatingUser(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  // Perform manual locate fallback
  const handleManualSearchSubmit = async () => {
    if (!manualAddressInput.trim()) return;

    setIsLocatingUser(true);
    setUserLocationError('');

    try {
      const { lat, lng, result } = await geocodeAddress(manualAddressInput);
      const uCoords = { lat, lng };
      setUserCoords(uCoords);
      setUserGeocodeInfo(result);
      setMapCenter(uCoords);
      if (mapRef.current) {
        mapRef.current.flyTo({ center: [lng, lat], zoom: 14 });
      }

      // Auto-set the pin to match
      setPinCoords(uCoords);
      await evaluatePinDecision(lat, lng, result, uCoords, result);
    } catch (err) {
      console.error(err);
      setUserLocationError('Could not find that location. Please try a more specific landmark or town.');
    } finally {
      setIsLocatingUser(false);
    }
  };

  // Handle Map Clicks to drop pins
  const handleMapClick = async (clickLat: number, clickLng: number) => {
    if (!interactiveRef.current) return;

    const uCoords = userCoordsRef.current;
    if (!uCoords) {
      setUserLocationError('Please establish your current/starting location context first using the locator.');
      return;
    }

    setIsGeocodingPin(true);

    try {
      const pinGeocode = await reverseGeocode(clickLat, clickLng);
      await evaluatePinDecision(clickLat, clickLng, pinGeocode, uCoords, userGeocodeInfoRef.current);
    } catch (err) {
      console.error('Pin geocoding failed:', err);
    } finally {
      setIsGeocodingPin(false);
    }
  };

  // Reverse geocode pin helper when coordinates are updated externally
  const handleReverseGeocodePin = async (lat: number, lng: number) => {
    setIsGeocodingPin(true);
    try {
      const pinGeocode = await reverseGeocode(lat, lng);
      setPinGeocodeInfo(pinGeocode);
      const authResult = routeToAuthority(lat, lng, pinGeocode);
      setRoutedAuthority(authResult.authority);
      setIsUnconfirmed(authResult.isUnconfirmed);
    } catch (err) {
      console.error(err);
    } finally {
      setIsGeocodingPin(false);
    }
  };

  // Central evaluator for the 10km rule & authority routing
  const evaluatePinDecision = async (
    pLat: number,
    pLng: number,
    pGeocode: GeocodeResult,
    uCoords: { lat: number; lng: number },
    uGeocode: GeocodeResult | null
  ) => {
    const userState = uGeocode?.state || 'Odisha';
    const userDistrict = uGeocode?.district || districtId || 'Unknown District';

    const pinState = pGeocode.state || 'Odisha';
    const pinDistrict = pGeocode.district || '';

    // 10km rules check
    const ruleResult = resolveDistrictRule(
      uCoords.lat,
      uCoords.lng,
      userDistrict,
      userState,
      pLat,
      pLng,
      pinDistrict,
      pinState
    );

    // Authority routing
    const authResult = routeToAuthority(pLat, pLng, pGeocode);

    if (ruleResult.status === 'confirm') {
      // Show confirmation modal
      setTempPinCoords({ lat: pLat, lng: pLng });
      setTempGeocodeInfo(pGeocode);
      setTempDecision(ruleResult);
      setTempRoutedAuthority(authResult.authority);
      setTempIsUnconfirmed(authResult.isUnconfirmed);
      setShowConfirmModal(true);
    } else {
      // Approved or Blocked
      setPinCoords({ lat: pLat, lng: pLng });
      setPinGeocodeInfo(pGeocode);
      setDecision(ruleResult);
      setRoutedAuthority(authResult.authority);
      setIsUnconfirmed(authResult.isUnconfirmed);

      if (ruleResult.status === 'approved' && onPinDroppedRef.current) {
        onPinDroppedRef.current(
          `${pLat.toFixed(5)}, ${pLng.toFixed(5)}`,
          authResult.authority,
          authResult.isUnconfirmed,
          authResult.districtId
        );
      } else if (ruleResult.status === 'blocked' && onPinDroppedRef.current) {
        // Prevent filing by sending blank coordinates
        onPinDroppedRef.current('', '', false);
      }
    }
  };

  // Confirm crossing jurisdiction
  const handleConfirmJurisdiction = () => {
    if (tempPinCoords && tempGeocodeInfo && tempDecision) {
      setPinCoords(tempPinCoords);
      setPinGeocodeInfo(tempGeocodeInfo);
      setDecision(tempDecision);
      setRoutedAuthority(tempRoutedAuthority);
      setIsUnconfirmed(tempIsUnconfirmed);

      const resolvedDistId: DistrictId = tempGeocodeInfo.district || 'Unknown District';

      if (onPinDroppedRef.current) {
        onPinDroppedRef.current(
          `${tempPinCoords.lat.toFixed(5)}, ${tempPinCoords.lng.toFixed(5)}`,
          tempRoutedAuthority,
          tempIsUnconfirmed,
          resolvedDistId
        );
      }
    }
    setShowConfirmModal(false);
  };

  const handleCancelJurisdiction = () => {
    setShowConfirmModal(false);
    setTempPinCoords(null);
    setTempGeocodeInfo(null);
  };

  // Calculate straight-line distance if starting point exists
  const liveDistance =
    userCoords && pinCoords
      ? calculateHaversineDistance(userCoords.lat, userCoords.lng, pinCoords.lat, pinCoords.lng)
      : null;

  return (
    <div className="w-full flex flex-col md:flex-row relative bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-lg h-[520px] md:h-[480px]">
      {/* 1. Map View Block */}
      <div className="flex-1 h-[60%] md:h-full relative bg-slate-100 dark:bg-slate-950">
        <div ref={mapContainerRef} className="w-full h-full" />

        {/* Live Distance Floating Badge above Pin */}
        {interactive && liveDistance !== null && pinCoords && (
          <div className="absolute top-4 left-4 bg-teal-600 text-white font-bold text-[10px] px-3 py-1.5 rounded-full shadow-lg flex items-center gap-1.5 border border-teal-500 z-10 animate-fade-in uppercase tracking-wider">
            <span className="w-1.5 h-1.5 bg-white rounded-full animate-ping" />
            <span>{liveDistance.toFixed(2)} km from you</span>
          </div>
        )}

        {/* Loading Skeleton geocoding mask */}
        {(isGeocodingPin || isLocatingUser) && (
          <div className="absolute inset-0 z-20 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center">
            <div className="bg-white dark:bg-slate-900 px-5 py-3 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 flex items-center gap-3 animate-pulse">
              <RefreshCw className="w-4 h-4 text-teal-600 dark:text-teal-400 animate-spin" />
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                {isLocatingUser ? 'Querying location context...' : 'Resolving local authority jurisdiction...'}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* 2. Floating Controls / Bottom Sheet Panel */}
      <div className="w-full md:w-80 border-t md:border-t-0 md:border-l border-slate-200 dark:border-slate-800 bg-slate-50/95 dark:bg-slate-900/95 backdrop-blur-md p-4 flex flex-col justify-between overflow-y-auto h-[40%] md:h-full text-slate-850 dark:text-slate-150">
        {interactive ? (
          <div className="space-y-4 flex flex-col justify-between h-full">
            {/* Top section: Geolocation fallback search box */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Navigation className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Location Intelligence
                </h4>
              </div>

              {!userCoords ? (
                <div className="space-y-2">
                  <p className="text-[10px] text-slate-450 leading-relaxed">
                    Browser GPS was blocked or unavailable. Type your city, neighborhood or district to set your starting boundary context:
                  </p>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-400" />
                      <input
                        type="text"
                        placeholder="e.g. Bhubaneswar, Odisha"
                        value={manualAddressInput}
                        onChange={(e) => setManualAddressInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleManualSearchSubmit();
                          }
                        }}
                        className="w-full text-[11px] pl-8 pr-2 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 focus:outline-none focus:border-teal-500 font-medium text-slate-800 dark:text-slate-100"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleManualSearchSubmit}
                      className="bg-teal-600 text-white px-3 py-1.5 rounded-xl text-[10px] font-bold hover:bg-teal-500 transition-colors cursor-pointer"
                    >
                      Locate
                    </button>
                  </div>
                  {userLocationError && (
                    <p className="text-[9px] text-amber-500 font-bold leading-normal bg-amber-500/10 p-2 rounded-lg border border-amber-500/20">
                      {userLocationError}
                    </p>
                  )}
                </div>
              ) : (
                <div className="bg-white dark:bg-slate-950/80 p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle className="w-3.5 h-3.5 text-indigo-500" />
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                      Starting Context Secured
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                    {userGeocodeInfo?.address || 'GPS Coordinates Set'}
                  </p>
                  <div className="flex justify-between items-center text-[9px] text-slate-450 font-mono">
                    <span>District: {userGeocodeInfo?.district || 'Recognized'}</span>
                    <span>State: {userGeocodeInfo?.state || 'Odisha'}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Middle section: Dropped Pin & decision rules status feedback */}
            <div className="flex-1 flex flex-col justify-center py-2">
              {pinCoords ? (
                <div className="space-y-3">
                  {/* Pin geocode display */}
                  <div className="bg-white dark:bg-slate-950 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-1.5">
                    <p className="text-[8px] font-bold uppercase tracking-widest text-rose-500">
                      🎯 Dropped Pin Coordinates
                    </p>
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                      {pinGeocodeInfo?.address || 'Analyzing coordinate...'}
                    </p>
                    <p className="text-[9px] font-mono text-slate-400">
                      {pinCoords.lat.toFixed(5)}, {pinCoords.lng.toFixed(5)}
                    </p>
                  </div>

                  {/* Decision rule block */}
                  {decision && (
                    <div
                      className={`p-3 rounded-2xl border ${
                        decision.status === 'blocked'
                          ? 'bg-red-500/5 border-red-500/20 text-red-600 dark:text-red-400'
                          : 'bg-emerald-500/5 border-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                      } space-y-1`}
                    >
                      <div className="flex items-center gap-1.5">
                        <AlertOctagon className="w-4 h-4 shrink-0" />
                        <span className="text-[10px] font-black uppercase tracking-wider">
                          Filing Audit decision
                        </span>
                      </div>
                      <p className="text-xs font-bold leading-normal">{decision.message}</p>
                      {liveDistance !== null && (
                        <p className="text-[9px] opacity-80 font-mono pt-0.5">
                          Haversine Radius: {liveDistance.toFixed(1)} km
                        </p>
                      )}
                    </div>
                  )}

                  {/* Routed authority block */}
                  {decision?.status !== 'blocked' && routedAuthority && (
                    <div className="bg-teal-500/5 dark:bg-teal-500/10 border border-teal-500/20 p-3 rounded-2xl space-y-1 animate-fade-in">
                      <div className="flex items-center justify-between">
                        <span className="text-[8px] font-bold text-teal-600 dark:text-teal-400 uppercase tracking-widest block">
                          Mapped Authority Office
                        </span>
                        {isUnconfirmed && (
                          <span className="text-[8px] bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 font-bold px-1.5 py-0.5 rounded uppercase">
                            Ambiguous Routing
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-black text-slate-800 dark:text-slate-100">
                        {routedAuthority}
                      </p>
                      {isUnconfirmed && (
                        <p className="text-[9px] text-slate-400 leading-normal">
                          ⚠️ Route flagged for administrative validation.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center p-6 bg-white dark:bg-slate-950/40 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
                  <MapPin className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto mb-2 animate-bounce" />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-bold">
                    Tap/click on the map
                  </p>
                  <p className="text-[9px] text-slate-400 mt-0.5">
                    Drop a precise location pin to query boundary jurisdiction rules.
                  </p>
                </div>
              )}
            </div>

            {/* Bottom guide */}
            <p className="text-[9px] text-slate-400 leading-normal border-t border-slate-200/50 dark:border-slate-800/50 pt-2 text-center flex items-center justify-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              10km Straight-Line Haversine Policy Enforcement
            </p>
          </div>
        ) : (
          /* Admin list selector detail panel */
          <div className="space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Assigned Pinpoints ({issues.length})
            </h4>
            {issues.length === 0 ? (
              <p className="text-[10px] text-slate-400">No active issue pins registered.</p>
            ) : (
              <div className="space-y-2">
                {issues.map((issue) => {
                  const isSelected = selectedIssueId === issue.issue_id;
                  return (
                    <button
                      key={issue.issue_id}
                      onClick={() => onSelectIssueRef.current?.(issue.issue_id)}
                      className={`w-full p-2.5 rounded-xl border text-left transition-all text-xs flex flex-col gap-1 cursor-pointer ${
                        isSelected
                          ? 'border-teal-600 bg-teal-500/10 dark:border-teal-500 dark:bg-teal-950/30'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-900'
                      }`}
                    >
                      <div className="flex justify-between items-center w-full">
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {issue.category}
                        </span>
                        <span className="text-[8px] font-mono text-slate-400">
                          ID: {issue.issue_id.slice(0, 8)}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500 truncate">{issue.description}</p>
                      <span className="text-[9px] text-teal-600 dark:text-teal-400 font-semibold truncate">
                        {issue.routed_authority}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3. Dynamic Haversine Cross-Jurisdiction Confirmation Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-2xl max-w-sm w-full space-y-4 animate-scale-up">
            <div className="p-3 bg-amber-500/10 text-amber-500 rounded-2xl inline-block">
              <HelpCircle className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                Confirm Cross-District Filing?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {tempDecision?.message} This location is within the 10km buffer threshold ({tempDecision && calculateHaversineDistance(userCoords!.lat, userCoords!.lng, tempPinCoords!.lat, tempPinCoords!.lng).toFixed(2)} km).
              </p>
            </div>
            <div className="bg-slate-50 dark:bg-slate-950 p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1 text-[10px] font-mono text-slate-600 dark:text-slate-400">
              <p>📍 Destination: {tempGeocodeInfo?.address}</p>
              <p>🏢 Mapped Agency: {tempRoutedAuthority}</p>
            </div>
            <div className="flex gap-2 justify-end text-xs font-bold pt-2">
              <button
                onClick={handleCancelJurisdiction}
                className="px-4 py-2 rounded-xl border border-slate-250 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-850 cursor-pointer"
              >
                No, Re-select
              </button>
              <button
                onClick={handleConfirmJurisdiction}
                className="px-4 py-2 rounded-xl bg-teal-600 text-white hover:bg-teal-500 cursor-pointer shadow flex items-center gap-1"
              >
                Yes, Route Here
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
