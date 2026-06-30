/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type IssueCategory = 
  | 'Potholes/Road Damage' 
  | 'Sewage Overflow' 
  | 'Water Supply Disruption' 
  | 'Garbage/Waste Collection' 
  | 'Streetlight Outage' 
  | 'Stray Animal Issues' 
  | 'Illegal Construction/Encroachment' 
  | 'Drainage/Waterlogging' 
  | 'Public Toilet Maintenance' 
  | 'Tree Fall/Obstruction' 
  | 'Others';
export type IssueStatus = 'Reported' | 'Ongoing' | 'Pending Verification' | 'Resolved';
export type DistrictId = string;

export interface WorkerMessage {
  id: string;
  timestamp: string;
  text: string;
  type: 'info' | 'flag';
  read: boolean;
}

export interface Issue {
  issue_id: string;
  category: IssueCategory;
  description: string;
  image_url: string;
  coordinates: string; // "Lat, Long"
  status: IssueStatus;
  anon_token: string; // anonymized reporter reference
  district_id: DistrictId;
  routed_authority?: string; // dynamically routed jurisdiction authority
  is_unconfirmed_routing?: boolean; // flags ambiguous routing for admin review
  timestamp: string;
  assigned_worker_id?: string; // ID of worker currently assigned
  resolved_photo?: string; // resolution proof image URL
  resolved_coordinates?: string; // GPS location captured at exact moment of photo upload
  resolved_timestamp?: string; // exact timestamp of resolution
  resolved_accuracy?: number; // GPS accuracy radius at moment of photo capture
  photo_captured_coordinates?: string; // GPS coordinates captured at moment of citizen photo upload
  photo_captured_accuracy?: number; // Accuracy radius in meters
  messages?: WorkerMessage[]; // In-app messages/notifications for workers
}

export interface SecuredUser {
  anon_token: string;
  name_encrypted: string;      // AES-256 encrypted at rest
  dob_encrypted: string;       // AES-256 encrypted at rest
  phone_encrypted: string;     // AES-256 encrypted at rest
  email_encrypted: string;     // AES-256 encrypted at rest
  aadhaar_redacted: string;    // Only last 4 digits visible, e.g., "XXXX-XXXX-5821"
}

export interface UserSession {
  email: string;
  name: string;
  avatar: string;
  anon_token: string;
}

// Governing Body Database Schema types
export interface GoverningRole {
  role_id: string;
  role_name: string; // e.g. "District Magistrate", "BDO — [Block Name]", "Sanitation Officer — [Ward Name]"
  officer_name: string; // Empty/placeholder contact fields only
  contact_phone: string; // Empty/placeholder contact fields only
  contact_email: string; // Empty/placeholder contact fields only
}

export interface Block {
  block_id: string;
  block_name: string;
  roles: GoverningRole[];
}

export interface MunicipalCorporation {
  mc_id: string;
  mc_name: string;
  roles: GoverningRole[];
}

export interface GoverningDistrict {
  district_id: string;
  district_name: string;
  blocks: Block[];
  municipal_corporations: MunicipalCorporation[];
  general_roles: GoverningRole[]; // e.g. "District Magistrate" at district level
}

export interface GoverningState {
  state_id: string;
  state_name: string;
  districts: GoverningDistrict[];
}
