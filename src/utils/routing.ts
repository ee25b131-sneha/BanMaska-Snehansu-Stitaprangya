/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DistrictId, IssueCategory } from '../types';

export interface RoutedJurisdiction {
  district: DistrictId;
  authority: string;
}

/**
 * Dynamically routes a grievance geographically (via latitude/longitude) and contextually (via category)
 * to the proper municipal or state authority as a generic synchronous fallback.
 */
export function routeGrievance(coordinatesStr: string, category: IssueCategory): RoutedJurisdiction {
  try {
    if (!coordinatesStr) {
      return {
        district: 'Odisha',
        authority: 'Municipal Corporation / District Collectorate',
      };
    }

    const parts = coordinatesStr.split(',');
    const lat = parseFloat(parts[0]?.trim()) || 20.2961;
    const lng = parseFloat(parts[1]?.trim()) || 85.8245;

    // Fully dynamic generic classification
    const isNorth = lat > 20.38;
    const district = isNorth ? 'Northern Division' : 'Southern Division';

    let authority = '';

    const isRural = lng < 85.78 || lng > 85.92;

    if (category === 'Potholes/Road Damage') {
      authority = isRural ? 'Block Development Office (BDO)' : 'Municipal Public Works Dept';
    } else if (category === 'Sewage Overflow') {
      authority = isRural ? 'Rural Water Supply & Sanitation (RWSS)' : 'Sewerage & Drainage Division';
    } else if (category === 'Water Supply Disruption') {
      authority = isRural ? 'Panchayat Samiti Water Wing' : 'WATCO / Public Health Engineering';
    } else if (category === 'Garbage/Waste Collection') {
      authority = isRural ? 'Panchayat Samiti Sanitation Unit' : 'Municipal Waste Management Cell';
    } else if (category === 'Streetlight Outage') {
      authority = isRural ? 'Electricity Distribution Div' : 'Municipal Electrical Department';
    } else if (category === 'Stray Animal Issues') {
      authority = isRural ? 'Veterinary Dispensary Block Office' : 'Municipal Veterinary Cell';
    } else if (category === 'Illegal Construction/Encroachment') {
      authority = isRural ? 'Tehsildar Encroachment Squad' : 'Development Authority Enforcement';
    } else if (category === 'Drainage/Waterlogging') {
      authority = isRural ? 'Block Drainage Cell' : 'Municipal Drainage division';
    } else if (category === 'Public Toilet Maintenance') {
      authority = isRural ? 'Gram Panchayat Sanitation Unit' : 'Municipal Sanitation Dept';
    } else if (category === 'Tree Fall/Obstruction') {
      authority = 'Forest & Horticulture Department';
    } else {
      authority = 'District Collectorate Office';
    }

    return { district, authority };
  } catch (e) {
    return {
      district: 'Odisha',
      authority: 'Municipal Corporation',
    };
  }
}

/**
 * Gets a static list of all possible routing options for dropdown selection overrides
 */
export const ALL_AUTHORITIES = [
  'Municipal Corporation',
  'National Highways Authority of India (NHAI)',
  'Block Development Office (BDO)',
  'Panchayat Samiti Sanitation Unit',
  'Municipal Sanitation Dept',
  'District Collectorate Office',
  'Public Works Department (PWD)',
  'Municipal Public Works Dept',
  'Rural Water Supply & Sanitation (RWSS)',
  'Sewerage & Drainage Division',
  'Panchayat Samiti Water Wing',
  'WATCO / Public Health Engineering',
  'Municipal Waste Management Cell',
  'Electricity Distribution Div',
  'Municipal Electrical Department',
  'Veterinary Dispensary Block Office',
  'Municipal Veterinary Cell',
  'Tehsildar Encroachment Squad',
  'Development Authority Enforcement',
  'Block Drainage Cell',
  'Municipal Drainage division',
  'Gram Panchayat Sanitation Unit',
  'Forest & Horticulture Department'
];

export interface IssueSubArea {
  type: 'mc' | 'block' | null;
  name: string | null;
  id: string | null;
}

/**
 * Deterministically resolves the specific sub-area (Municipal Corporation or Block)
 * of a grievance within its district based on its latitude and longitude coordinates.
 */
export function getIssueSubArea(coordinatesStr: string, districtId?: string): IssueSubArea {
  if (!districtId || districtId.toLowerCase() !== 'khurda') {
    return { type: null, name: null, id: null };
  }

  try {
    if (!coordinatesStr) {
      return { type: null, name: null, id: null };
    }

    const parts = coordinatesStr.split(',');
    const lat = parseFloat(parts[0]?.trim()) || 20.2961;
    const lng = parseFloat(parts[1]?.trim()) || 85.8245;

    // Rural vs. Urban split from routeGrievance:
    // In Bhubaneswar district, lng < 85.78 || lng > 85.92 is Rural (Block), else Urban (MC)
    const isRural = lng < 85.78 || lng > 85.92;

    if (!isRural) {
      return {
        type: 'mc',
        name: 'Bhubaneswar Municipal Corporation (BMC)',
        id: 'khurda-bmc'
      };
    } else {
      // Divide rural parts between Jatni Block and Bhubaneswar Block based on latitude split
      if (lat < 20.28) {
        return {
          type: 'block',
          name: 'Jatni Block',
          id: 'khurda-jatni-block'
        };
      } else {
        return {
          type: 'block',
          name: 'Bhubaneswar Block',
          id: 'khurda-bhubaneswar-block'
        };
      }
    }
  } catch (e) {
    return { type: null, name: null, id: null };
  }
}

