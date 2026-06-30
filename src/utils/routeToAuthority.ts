/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GeocodeResult } from './districtResolver';

export interface RoutingResult {
  authority: string;
  isUnconfirmed: boolean;
  districtId: string;
}

/**
 * Automatically routes an issue to the proper jurisdiction authority based ONLY on the
 * dropped pin's coordinates and reverse-geocoding data.
 */
export function routeToAuthority(
  lat: number,
  lng: number,
  geocodeResult: GeocodeResult | null
): RoutingResult {
  if (!geocodeResult) {
    // Standard generic fallback when geocoder hasn't completed or is offline
    return {
      authority: 'Local District Collectorate / Municipal Authority',
      isUnconfirmed: true,
      districtId: 'Local District',
    };
  }

  const routeName = geocodeResult.route || '';
  const districtName = geocodeResult.district || '';
  const subdistrictName = geocodeResult.subdistrict || '';
  const stateName = geocodeResult.state || 'Odisha';
  const fullAddress = geocodeResult.address || '';

  const districtId = districtName || subdistrictName || 'Local District';

  // 1. National Highway Check
  // Match patterns like "NH16", "NH-5", "National Highway", etc.
  const nhPattern = /\b(nh\s?\d+|national\shighway\s?\d+|nh-\d+)\b/i;
  if (nhPattern.test(routeName) || nhPattern.test(fullAddress)) {
    return {
      authority: `National Highways Authority of India (NHAI) - ${stateName} Division`,
      isUnconfirmed: false,
      districtId,
    };
  }

  const normDistrict = districtName.toLowerCase();
  const normSubdistrict = subdistrictName.toLowerCase();

  // Rural/sub-district area indicator check
  const ruralKeywords = [
    'panchayat',
    'samiti',
    'block',
    'bdo',
    'rural',
    'village',
    'tehsil',
    'tahasil',
    'gat'
  ];
  const isRuralArea = ruralKeywords.some(
    (kw) => normSubdistrict.includes(kw) || normDistrict.includes(kw) || fullAddress.toLowerCase().includes(kw)
  );

  // 2. Rural / Sub-District Area Match
  if (isRuralArea) {
    const ruralAuth = subdistrictName 
      ? `${subdistrictName} Block Panchayat Office` 
      : `${districtId} Panchayat Samiti`;
    return {
      authority: ruralAuth,
      isUnconfirmed: false,
      districtId,
    };
  }

  // 3. Urban / City Corporation Area Match
  const urbanAuth = subdistrictName 
    ? `${subdistrictName} Municipal Corporation` 
    : `${districtId} Municipal Corporation`;

  return {
    authority: urbanAuth,
    isUnconfirmed: false,
    districtId,
  };
}
