/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Issue, SecuredUser } from '../types';

export const INITIAL_ISSUES: Issue[] = [
  {
    issue_id: '86a4392b-8a8f-43b9-a4ef-1180ffc61cf4',
    category: 'Potholes/Road Damage',
    description: 'Extremely deep pothole at Master Canteen Square near the public transit stand. Causing major traffic backup and hazard to two-wheelers.',
    image_url: 'https://images.unsplash.com/photo-1515162305285-0293e4767cc2?auto=format&fit=crop&q=80&w=400',
    coordinates: '20.2961, 85.8245',
    status: 'Reported',
    anon_token: 'anon_token_7b9d',
    district_id: 'Khurda',
    timestamp: '2026-06-27T10:30:00Z'
  },
  {
    issue_id: '4392a8cf-1923-4df4-aefc-349fcc0112aa',
    category: 'Garbage/Waste Collection',
    description: 'Unregulated waste accumulation piling up adjacent to the Khandagiri tourist area. Foul odor spreading to the nearby residential colony.',
    image_url: 'https://images.unsplash.com/photo-1611284446314-60a58ac0deb9?auto=format&fit=crop&q=80&w=400',
    coordinates: '20.2458, 85.8012',
    status: 'Ongoing',
    anon_token: 'anon_token_1f3c',
    district_id: 'Khurda',
    timestamp: '2026-06-28T08:15:00Z'
  },
  {
    issue_id: '7b9231f4-3d9a-4c91-9876-02bcdaef8110',
    category: 'Potholes/Road Damage',
    description: 'Open trench dug for sewer pipelines near Patia Chowk was left un-barricaded after daily work shifts, representing an active hazard.',
    image_url: 'https://images.unsplash.com/photo-1531834685032-c34bf0d84c77?auto=format&fit=crop&q=80&w=400',
    coordinates: '20.3588, 85.8189',
    status: 'Resolved',
    anon_token: 'anon_token_8x92',
    district_id: 'Khurda',
    timestamp: '2026-06-25T14:20:00Z'
  },
  {
    issue_id: '5012faec-51f2-43bb-bcda-7389ffca22bc',
    category: 'Others',
    description: 'Dangling high-voltage distribution wires near Badambadi bus stand, Cuttack. Direct risk during monsoon showers.',
    image_url: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&q=80&w=400',
    coordinates: '20.4625, 85.8828',
    status: 'Reported',
    anon_token: 'anon_token_3a4f',
    district_id: 'Cuttack',
    timestamp: '2026-06-28T16:45:00Z'
  },
  {
    issue_id: 'ea2314fd-92c1-4b10-aedc-fbcdaee39123',
    category: 'Potholes/Road Damage',
    description: 'Severe erosion along Mahanadi Ring Road asphalt, leaving deep ruts spanning both lanes of the highway.',
    image_url: 'https://images.unsplash.com/photo-1515162305285-0293e4767cc2?auto=format&fit=crop&q=80&w=400',
    coordinates: '20.4851, 85.8672',
    status: 'Resolved',
    anon_token: 'anon_token_5e6a',
    district_id: 'Cuttack',
    timestamp: '2026-06-24T09:00:00Z'
  }
];

export const INITIAL_SECURED_USERS: SecuredUser[] = [
  {
    anon_token: 'anon_token_7b9d',
    name_encrypted: 'U2FsdGVkX19sZjh3MTI5M38gYnVwc2RlIGdyYXZpZGU=', // Simulated AES-256 base64
    dob_encrypted: 'U2FsdGVkX19sZjh3MTI5M38gMTk5NS0wNS0xMg==',
    phone_encrypted: 'U2FsdGVkX19sZjh3MTI5M38gKzkxIDk4NzY1IDQzMjEw',
    email_encrypted: 'U2FsdGVkX19sZjh3MTI5M38gcGF0ZWxAa2hvcmRoYS5nb3YuaW4=',
    aadhaar_redacted: 'XXXX-XXXX-9281'
  },
  {
    anon_token: 'anon_token_1f3c',
    name_encrypted: 'U2FsdGVkX19mZDR3ODk1M38gSmF5YWRldiBNb2hhbnR5',
    dob_encrypted: 'U2FsdGVkX19mZDR3ODk1M38gMTk4OC0xMC0yNQ==',
    phone_encrypted: 'U2FsdGVkX19mZDR3ODk1M38gKzkxIDkwODc2IDU0MzIx',
    email_encrypted: 'U2FsdGVkX19mZDR3ODk1M38gandyaXRlckBnbWFpbC5jb20=',
    aadhaar_redacted: 'XXXX-XXXX-3849'
  },
  {
    anon_token: 'anon_token_8x92',
    name_encrypted: 'U2FsdGVkX19zYTMyMTg5M38gUHJpeWFuayBTYWhvbQ==',
    dob_encrypted: 'U2FsdGVkX19zYTMyMTg5M38gMTk5Mi0xMi0wMw==',
    phone_encrypted: 'U2FsdGVkX19zYTMyMTg5M38gKzkxIDc3NjY1IDQxMjM0',
    email_encrypted: 'U2FsdGVkX19zYTMyMTg5M38gcHJpeWFuazkxQGdtYWlsLmNvbQ==',
    aadhaar_redacted: 'XXXX-XXXX-5821'
  },
  {
    anon_token: 'anon_token_3a4f',
    name_encrypted: 'U2FsdGVkX19nZjM4Nzg5M38gRGViaXNzdW5kYXIgUGF0cmE=',
    dob_encrypted: 'U2FsdGVkX19nZjM4Nzg5M38gMTk5MC0wNy0xOQ==',
    phone_encrypted: 'U2FsdGVkX19nZjM4Nzg5M38gKzkxIDY3ODkwIDU0MzI=',
    email_encrypted: 'U2FsdGVkX19nZjM4Nzg5M38gZGViaXNzdW5kYXJAcGF0cmEuY29t',
    aadhaar_redacted: 'XXXX-XXXX-1038'
  },
  {
    anon_token: 'anon_token_5e6a',
    name_encrypted: 'U2FsdGVkX19reTk4Nzg5M38gQXNvdW1hIE5heWFr',
    dob_encrypted: 'U2FsdGVkX19reTk4Nzg5M38gMTk5Ni0wNC0xNQ==',
    phone_encrypted: 'U2FsdGVkX19reTk4Nzg5M38gKzkxIDk0MzIxIDg4NzY1',
    email_encrypted: 'U2FsdGVkX19reTk4Nzg5M38gYXNvdW1hLm5heWFrQGN1dHRhY2suY29t',
    aadhaar_redacted: 'XXXX-XXXX-7721'
  }
];

// High-quality presets that citizen reporter can upload to easily test the UI
export const UPLOAD_PRESETS = [
  {
    id: 'pothole',
    name: 'Master Canteen Road Pothole',
    url: 'https://images.unsplash.com/photo-1515162305285-0293e4767cc2?auto=format&fit=crop&q=80&w=400',
    category: 'Potholes/Road Damage'
  },
  {
    id: 'garbage',
    name: 'Khandagiri Waste Dump',
    url: 'https://images.unsplash.com/photo-1611284446314-60a58ac0deb9?auto=format&fit=crop&q=80&w=400',
    category: 'Garbage/Waste Collection'
  },
  {
    id: 'construction',
    name: 'Patia Sewer Excavation',
    url: 'https://images.unsplash.com/photo-1531834685032-c34bf0d84c77?auto=format&fit=crop&q=80&w=400',
    category: 'Illegal Construction/Encroachment'
  },
  {
    id: 'others',
    name: 'Badambadi Hanging Cables',
    url: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&q=80&w=400',
    category: 'Others'
  }
];
