/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoverningState } from '../types';

export const INITIAL_GOVERNING_STATES: GoverningState[] = [
  {
    state_id: 'odisha',
    state_name: 'Odisha',
    districts: [
      {
        district_id: 'khurda',
        district_name: 'Khurda',
        general_roles: [
          {
            role_id: 'khurda-dm',
            role_name: 'District Magistrate',
            officer_name: '',
            contact_phone: '',
            contact_email: '',
          },
          {
            role_id: 'khurda-adm',
            role_name: 'Additional District Magistrate',
            officer_name: '',
            contact_phone: '',
            contact_email: '',
          }
        ],
        municipal_corporations: [
          {
            mc_id: 'khurda-bmc',
            mc_name: 'Bhubaneswar Municipal Corporation (BMC)',
            roles: [
              {
                role_id: 'bmc-commissioner',
                role_name: 'Municipal Commissioner',
                officer_name: '',
                contact_phone: '',
                contact_email: '',
              },
              {
                role_id: 'bmc-sanitation-officer',
                role_name: 'Sanitation Officer — Ward 12',
                officer_name: '',
                contact_phone: '',
                contact_email: '',
              },
              {
                role_id: 'bmc-chief-engineer',
                role_name: 'Chief Engineer (Roads & Sewers)',
                officer_name: '',
                contact_phone: '',
                contact_email: '',
              }
            ]
          }
        ],
        blocks: [
          {
            block_id: 'khurda-bhubaneswar-block',
            block_name: 'Bhubaneswar Block',
            roles: [
              {
                role_id: 'bhubaneswar-bdo',
                role_name: 'Block Development Officer (BDO)',
                officer_name: '',
                contact_phone: '',
                contact_email: '',
              },
              {
                role_id: 'bhubaneswar-panchayat-officer',
                role_name: 'Panchayat Extension Officer',
                officer_name: '',
                contact_phone: '',
                contact_email: '',
              }
            ]
          },
          {
            block_id: 'khurda-jatni-block',
            block_name: 'Jatni Block',
            roles: [
              {
                role_id: 'jatni-bdo',
                role_name: 'Block Development Officer (BDO)',
                officer_name: '',
                contact_phone: '',
                contact_email: '',
              }
            ]
          }
        ]
      },
      {
        district_id: 'cuttack',
        district_name: 'Cuttack',
        general_roles: [],
        municipal_corporations: [],
        blocks: []
      },
      {
        district_id: 'puri',
        district_name: 'Puri',
        general_roles: [],
        municipal_corporations: [],
        blocks: []
      },
      {
        district_id: 'ganjam',
        district_name: 'Ganjam',
        general_roles: [],
        municipal_corporations: [],
        blocks: []
      }
    ]
  }
];
