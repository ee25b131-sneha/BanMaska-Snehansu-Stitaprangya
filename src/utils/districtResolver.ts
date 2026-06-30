/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { nominatimReverseGeocode, nominatimGeocodeAddress } from './nominatim';

/**
 * Calculates the straight-line distance between two points on the Earth's surface
 * using the Haversine formula.
 */
export function calculateHaversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth's radius in kilometers
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c; // Distance in km
}

export interface GeocodeResult {
  address: string;
  state: string;     // administrative_area_level_1
  district: string;  // administrative_area_level_2
  subdistrict: string; // administrative_area_level_3 or locality
  route: string;     // street/road name
  subdivisions?: string[]; // secondary subdivision names (e.g. tehsil, subdistrict, suburb)
}

/**
 * Performs reverse geocoding for a latitude/longitude pair using Nominatim.
 */
export function reverseGeocode(lat: number, lng: number, geocodingApi?: any): Promise<GeocodeResult> {
  return nominatimReverseGeocode(lat, lng);
}

/**
 * Geocodes an address string to a latitude/longitude pair using Nominatim.
 */
export function geocodeAddress(address: string, geocodingApi?: any): Promise<{ lat: number; lng: number; result: GeocodeResult }> {
  return nominatimGeocodeAddress(address);
}

export interface ResolutionDecision {
  status: 'approved' | 'confirm' | 'blocked';
  message: string;
  distance: number;
  pinDistrict: string;
  pinState: string;
}

/**
 * Applies the 10km cross-district rule logic based on Geolocation and dropped pin details.
 */
export function resolveDistrictRule(
  userLat: number,
  userLng: number,
  userDistrict: string,
  userState: string,
  pinLat: number,
  pinLng: number,
  pinDistrict: string,
  pinState: string
): ResolutionDecision {
  const distance = calculateHaversineDistance(userLat, userLng, pinLat, pinLng);

  // Normalization for robust matching
  const normUserState = (userState || '').trim().toLowerCase();
  const normPinState = (pinState || '').trim().toLowerCase();
  const normUserDist = (userDistrict || '').trim().toLowerCase();
  const normPinDist = (pinDistrict || '').trim().toLowerCase();

  // Different state check -> always block
  if (normUserState && normPinState && normUserState !== normPinState) {
    return {
      status: 'blocked',
      message: "Cross-state filing isn't supported yet.",
      distance,
      pinDistrict,
      pinState,
    };
  }

  // Same district check -> auto-approve immediately
  if (normUserDist && normPinDist && normUserDist === normPinDist) {
    return {
      status: 'approved',
      message: 'Same district. Approved for immediate filing.',
      distance,
      pinDistrict,
      pinState,
    };
  }

  // Different district check
  if (distance <= 10.0) {
    return {
      status: 'confirm',
      message: `This spot is in ${pinDistrict || 'an adjacent district'}. File it under ${pinDistrict || "that district"}'s jurisdiction?`,
      distance,
      pinDistrict,
      pinState,
    };
  } else {
    return {
      status: 'blocked',
      message: `This location is ${distance.toFixed(1)} km outside your filing radius.`,
      distance,
      pinDistrict,
      pinState,
    };
  }
}
