/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Constants and configurations for Expanded Grievance Categories (Phase 2A)
 */

import { IssueCategory } from '../types';

export interface CategoryDetail {
  id: IssueCategory;
  name: string;
  description: string;
  iconName: string;
}

export const GRIEVANCE_CATEGORIES: CategoryDetail[] = [
  {
    id: 'Potholes/Road Damage',
    name: 'Potholes & Road Damage',
    description: 'Cracks, deep potholes, and degraded road asphalt causing safety hazards.',
    iconName: 'Hammer'
  },
  {
    id: 'Sewage Overflow',
    name: 'Sewage Overflow',
    description: 'Leaking manholes, broken sewer pipes, or raw sewage outflow.',
    iconName: 'Droplet'
  },
  {
    id: 'Water Supply Disruption',
    name: 'Water Supply Disruption',
    description: 'Interrupted public water lines, low pressure, or contaminated water delivery.',
    iconName: 'Droplets'
  },
  {
    id: 'Garbage/Waste Collection',
    name: 'Garbage & Waste Collection',
    description: 'Overflowing public bins, skipped household collection, or illegal landfills.',
    iconName: 'Trash2'
  },
  {
    id: 'Streetlight Outage',
    name: 'Streetlight Outage',
    description: 'Non-functional streetlights or dark corridors risking citizen security.',
    iconName: 'Lightbulb'
  },
  {
    id: 'Stray Animal Issues',
    name: 'Stray Animal Issues',
    description: 'Stray dog packs, cattle blocking roads, or rabid animal alerts.',
    iconName: 'Footprints'
  },
  {
    id: 'Illegal Construction/Encroachment',
    name: 'Illegal Construction & Encroachment',
    description: 'Public property encroachment, unapproved commercial building, or blocked pavements.',
    iconName: 'Building'
  },
  {
    id: 'Drainage/Waterlogging',
    name: 'Drainage & Waterlogging',
    description: 'Clogged storm drains leading to localized street flooding or stagnant pools.',
    iconName: 'CloudRain'
  },
  {
    id: 'Public Toilet Maintenance',
    name: 'Public Toilet Maintenance',
    description: 'Unhygienic community toilets, waterless cubicles, or broken locks.',
    iconName: 'Sparkles'
  },
  {
    id: 'Tree Fall/Obstruction',
    name: 'Tree Fall & Obstruction',
    description: 'Fallen tree trunks, precariously hanging limbs, or blocked utility lines.',
    iconName: 'Trees'
  },
  {
    id: 'Others',
    name: 'Others',
    description: 'General civic grievances not covered by the listed categories.',
    iconName: 'HelpCircle'
  }
];
