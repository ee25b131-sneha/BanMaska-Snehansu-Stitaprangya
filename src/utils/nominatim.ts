/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GeocodeResult } from './districtResolver';

// Session caches to avoid redundant requests
const reverseCache = new Map<string, GeocodeResult>();
const forwardCache = new Map<string, { lat: number; lng: number; result: GeocodeResult }>();

let lastRequestTime = 0;
let lastRequestPromise: Promise<any> = Promise.resolve();

/**
 * Throttles and serializes Nominatim API requests to respect the 1 request/second fair use policy.
 */
async function throttleRequest<T>(fn: () => Promise<T>): Promise<T> {
  const currentPromise = lastRequestPromise.then(async () => {
    const now = Date.now();
    const timeSinceLast = now - lastRequestTime;
    if (timeSinceLast < 1000) {
      await new Promise((resolve) => setTimeout(resolve, 1000 - timeSinceLast));
    }
    lastRequestTime = Date.now();
    return fn();
  });
  
  // Update the chain but handle errors so it doesn't stall future requests
  lastRequestPromise = currentPromise.catch(() => {});
  return currentPromise;
}

/**
 * Formats a key for coordinates to use in cache map.
 */
function getCoordsKey(lat: number, lng: number): string {
  return `${lat.toFixed(5)},${lng.toFixed(5)}`;
}

/**
 * Normalizes state or district names to match local spelling requirements if needed.
 * MapLibre & Nominatim use OSM names, e.g. "Khurda" or "Khordha", "Cuttack".
 */
function normalizeLocationData(rawDistrict: string, rawState: string) {
  let district = rawDistrict || '';
  let state = rawState || 'Odisha';

  // Basic normalization for common representations in Odisha
  if (district.toLowerCase().includes('khurda') || district.toLowerCase().includes('khordha')) {
    district = 'Khurda';
  } else if (district.toLowerCase().includes('cuttack')) {
    district = 'Cuttack';
  } else if (district.toLowerCase().includes('puri')) {
    district = 'Puri';
  } else if (district.toLowerCase().includes('ganjam')) {
    district = 'Ganjam';
  } else if (district.toLowerCase().includes('bhadrak')) {
    district = 'Bhadrak';
  } else if (district.toLowerCase().includes('balasore') || district.toLowerCase().includes('baleshwar')) {
    district = 'Balasore';
  }

  if (state.toLowerCase().includes('orissa') || state.toLowerCase().includes('odisha')) {
    state = 'Odisha';
  }

  return { district, state };
}

/**
 * Parses Nominatim's address response into the standard GeocodeResult structure.
 */
function parseNominatimAddress(data: any): GeocodeResult {
  const addr = data.address || {};
  
  // Extract state
  const stateVal = addr.state || 'Odisha';
  
  // Extract district from state_district or county (as specified in instructions)
  const districtVal = addr.state_district || addr.county || addr.district || addr.city || addr.town || '';
  
  const { district, state } = normalizeLocationData(districtVal, stateVal);

  const subdistrict = addr.suburb || addr.neighbourhood || addr.city_district || addr.municipality || addr.village || addr.town || addr.city || '';
  const route = addr.road || addr.street || addr.suburb || '';

  // Extract all lower-level administrative subdivisions
  const rawFields = [
    addr.subdistrict,
    addr.taluk,
    addr.tehsil,
    addr.suburb,
    addr.neighbourhood,
    addr.municipality,
    addr.city_district,
    addr.village,
    addr.town,
    addr.city
  ];

  const subdivisions: string[] = [];
  rawFields.forEach(f => {
    if (f && typeof f === 'string') {
      const trimmed = f.trim();
      if (
        trimmed &&
        trimmed.toLowerCase() !== state.toLowerCase() &&
        trimmed.toLowerCase() !== district.toLowerCase() &&
        trimmed.toLowerCase() !== 'india' &&
        !subdivisions.includes(trimmed)
      ) {
        subdivisions.push(trimmed);
      }
    }
  });

  return {
    address: data.display_name || 'Odisha, India',
    state,
    district,
    subdistrict,
    route,
    subdivisions,
  };
}

/**
 * Reverse geocodes coordinates (lat, lng) using Nominatim.
 */
export async function nominatimReverseGeocode(lat: number, lng: number): Promise<GeocodeResult> {
  const cacheKey = getCoordsKey(lat, lng);
  if (reverseCache.has(cacheKey)) {
    return reverseCache.get(cacheKey)!;
  }

  return throttleRequest(async () => {
    // Double check cache within the throttled thread
    if (reverseCache.has(cacheKey)) {
      return reverseCache.get(cacheKey)!;
    }

    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`;
    
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'BanMaska-Hackathon-App',
        'Accept-Language': 'en',
      },
    });

    if (!response.ok) {
      throw new Error(`Nominatim reverse geocode HTTP error! Status: ${response.status}`);
    }

    const data = await response.json();
    const result = parseNominatimAddress(data);
    
    // Save to cache
    reverseCache.set(cacheKey, result);
    return result;
  });
}

/**
 * Forward geocodes an address string using Nominatim.
 */
export async function nominatimGeocodeAddress(address: string): Promise<{ lat: number; lng: number; result: GeocodeResult }> {
  const cacheKey = address.trim().toLowerCase();
  if (forwardCache.has(cacheKey)) {
    return forwardCache.get(cacheKey)!;
  }

  return throttleRequest(async () => {
    // Double check cache
    if (forwardCache.has(cacheKey)) {
      return forwardCache.get(cacheKey)!;
    }

    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1&addressdetails=1`;
    
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'BanMaska-Hackathon-App',
        'Accept-Language': 'en',
      },
    });

    if (!response.ok) {
      throw new Error(`Nominatim geocode HTTP error! Status: ${response.status}`);
    }

    const data = await response.json();
    if (!data || data.length === 0) {
      throw new Error('Location not found via Nominatim.');
    }

    const first = data[0];
    const lat = parseFloat(first.lat);
    const lng = parseFloat(first.lon);
    const result = parseNominatimAddress(first);

    const out = { lat, lng, result };
    forwardCache.set(cacheKey, out);
    return out;
  });
}
