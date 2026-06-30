/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { motion } from 'motion/react';
import React, { useState, useMemo, useEffect } from 'react';
import {
  ShieldAlert,
  Building,
  Users,
  Key,
  Unlock,
  Briefcase,
  AlertTriangle,
  Clock,
  CheckCircle,
  ChevronRight,
  UserCheck,
  Mail,
  Smartphone,
  Fingerprint,
  Plus,
  Trash2,
  FolderPlus,
  UserPlus,
  Globe,
  FileText,
  Check,
  AlertCircle,
  MapPin,
  Map,
  Search,
  ArrowUpDown,
  SlidersHorizontal,
  Filter,
  Eye
} from 'lucide-react';
import { Issue, IssueCategory, IssueStatus, DistrictId, GoverningState, GoverningRole, Block, MunicipalCorporation } from '../types';
import { ALL_AUTHORITIES, getIssueSubArea } from '../utils/routing';
import InteractiveMap from './InteractiveMap';
import { INITIAL_GOVERNING_STATES } from '../data/governing-body';
import DailyGrievanceGraph from './DailyGrievanceGraph';


interface AdminDashboardProps {
  issues: Issue[];
  onUpdateStatus: (issueId: string, status: IssueStatus, workerId?: string) => void;
  onReassignAuthority?: (issueId: string, authority: string) => void;
  onRefreshData: () => void;
  onVerifyIssue?: (issueId: string, comment?: string) => void;
  onFlagIssue?: (issueId: string, comment: string) => void;
  detectedState?: string;
  detectedDistrict?: string;
  detectedSubdivisions?: string[];
}

export default function AdminDashboard({
  issues,
  onUpdateStatus,
  onReassignAuthority,
  onRefreshData,
  onVerifyIssue,
  onFlagIssue,
  detectedState,
  detectedDistrict,
  detectedSubdivisions = []
}: AdminDashboardProps) {
  // Persistence for Governing Body State Schema
  const [governingStates, setGoverningStates] = useState<GoverningState[]>(() => {
    const saved = localStorage.getItem('banmaska_governing_body');
    return saved ? JSON.parse(saved) : INITIAL_GOVERNING_STATES;
  });

  useEffect(() => {
    localStorage.setItem('banmaska_governing_body', JSON.stringify(governingStates));
  }, [governingStates]);

  // Verification states
  const [isVerified, setIsVerified] = useState(false);
  const [officialId, setOfficialId] = useState('');
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [verifyError, setVerifyError] = useState('');
  const [demoLocationOverride, setDemoLocationOverride] = useState(false);

  // Active workspace subsection
  const [activeAdminTab, setActiveAdminTab] = useState<'grievances' | 'directory'>('grievances');

  // Directory UI States
  const [selectedDirectoryDistrict, setSelectedDirectoryDistrict] = useState<string>('khurda');
  const [addType, setAddType] = useState<'general' | 'mc' | 'block' | 'mc-role' | 'block-role'>('general');
  const [newName, setNewName] = useState('');
  const [newOfficerName, setNewOfficerName] = useState('');
  const [newOfficerPhone, setNewOfficerPhone] = useState('');
  const [newOfficerEmail, setNewOfficerEmail] = useState('');
  const [targetMcId, setTargetMcId] = useState('');
  const [targetBlockId, setTargetBlockId] = useState('');
  const [dataEntryMsg, setDataEntryMsg] = useState('');

  // Location detection parameters
  const activeStateName = demoLocationOverride ? 'Odisha' : (detectedState || '');
  const activeDistrictName = demoLocationOverride ? 'Khurda' : (detectedDistrict || '');

  // Find matching district in our database
  const matchedDistrict = useMemo(() => {
    if (!activeStateName || !activeDistrictName) return null;
    const stateObj = governingStates.find(
      s => s.state_name.toLowerCase() === activeStateName.toLowerCase()
    );
    if (!stateObj) return null;
    return stateObj.districts.find(
      d => d.district_name.toLowerCase() === activeDistrictName.toLowerCase()
    ) || null;
  }, [governingStates, activeStateName, activeDistrictName]);

  // Flatten available roles for selection
  const availableRoles = useMemo(() => {
    const roles: { id: string; name: string; category: string; isOsmDerived?: boolean }[] = [];

    // 1. Universal Fallback Role (Prepend as first role)
    if (activeStateName && activeDistrictName) {
      const districtCleanName = activeDistrictName;
      roles.push({
        id: `fallback-dm-${districtCleanName.toLowerCase().replace(/\s+/g, '-')}`,
        name: `District Magistrate Office — ${districtCleanName}`,
        category: 'District Administration'
      });
    }

    // 2. Structured Database Roles (if available)
    if (matchedDistrict) {
      matchedDistrict.general_roles.forEach(r => {
        // Exclude exact duplicates of DM fallback role to keep the list clean
        if (!r.role_name.toLowerCase().includes('district magistrate')) {
          roles.push({ id: r.role_id, name: r.role_name, category: 'District Administration' });
        }
      });

      matchedDistrict.municipal_corporations.forEach(mc => {
        mc.roles.forEach(r => {
          roles.push({ id: r.role_id, name: `${r.role_name} (${mc.mc_name})`, category: 'Municipal Corporation' });
        });
      });

      matchedDistrict.blocks.forEach(b => {
        b.roles.forEach(r => {
          roles.push({ id: r.role_id, name: `${r.role_name} — ${b.block_name}`, category: 'Block Administration' });
        });
      });
    }

    // 3. OSM-derived Subdivisions (when the district has no detailed seeded roles beyond universal fallback)
    const hasDetailedSeededRoles = !!(
      matchedDistrict &&
      (matchedDistrict.general_roles.length > 0 ||
       matchedDistrict.municipal_corporations.length > 0 ||
       matchedDistrict.blocks.length > 0)
    );

    if (!hasDetailedSeededRoles && activeDistrictName && detectedSubdivisions && detectedSubdivisions.length > 0) {
      detectedSubdivisions.forEach((sub, index) => {
        roles.push({
          id: `osm-fallback-${sub.toLowerCase().replace(/\s+/g, '-')}-${index}`,
          name: `${sub} Office`,
          category: 'OSM Auto-Detected Unit',
          isOsmDerived: true
        });
      });
    }

    return roles;
  }, [matchedDistrict, activeStateName, activeDistrictName, detectedSubdivisions]);

  // Helper to resolve selected role and name
  const selectedRoleName = useMemo(() => {
    return availableRoles.find(r => r.id === selectedRoleId)?.name || 'Government Official';
  }, [availableRoles, selectedRoleId]);

  const selectedRole = useMemo(() => {
    return availableRoles.find(r => r.id === selectedRoleId);
  }, [availableRoles, selectedRoleId]);

  // Selected Row tracking
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);
  const [adminComment, setAdminComment] = useState('');
  const [adminDistrict, setAdminDistrict] = useState<string>('all');

  // Interactive connection preview toggler (Secured_Users join simulator)
  const [showSecuredJoin, setShowSecuredJoin] = useState(false);

  // Sorting, filtering, and searching states for the browsable Dated Grievance Database
  const [sortByDate, setSortByDate] = useState<'newest' | 'oldest'>('newest');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Compute the precise, locked jurisdiction scope details of the logged-in administrator
  const adminScope = useMemo(() => {
    if (!isVerified || !activeDistrictName) {
      return {
        district: '',
        subAreaId: null as string | null,
        subAreaName: null as string | null,
        subAreaType: null as 'mc' | 'block' | null,
        roleName: '',
        category: ''
      };
    }

    const scope = {
      district: activeDistrictName.toLowerCase(),
      subAreaId: null as string | null,
      subAreaName: null as string | null,
      subAreaType: null as 'mc' | 'block' | null,
      roleName: selectedRoleName,
      category: selectedRole?.category || 'District Administration'
    };

    if (matchedDistrict && selectedRoleId) {
      // Check if selected role is within a Municipal Corporation
      for (const mc of matchedDistrict.municipal_corporations) {
        if (mc.roles.some((r) => r.role_id === selectedRoleId)) {
          scope.subAreaId = mc.mc_id;
          scope.subAreaName = mc.mc_name;
          scope.subAreaType = 'mc';
          break;
        }
      }

      // Check if selected role is within a rural Block
      if (!scope.subAreaType) {
        for (const b of matchedDistrict.blocks) {
          if (b.roles.some((r) => r.role_id === selectedRoleId)) {
            scope.subAreaId = b.block_id;
            scope.subAreaName = b.block_name;
            scope.subAreaType = 'block';
            break;
          }
        }
      }
    }

    return scope;
  }, [isVerified, activeDistrictName, matchedDistrict, selectedRoleId, selectedRole, selectedRoleName]);

  // Dynamic list of unique districts from current database issues
  const uniqueDistricts = useMemo(() => {
    const districts = issues.map((i) => i.district_id).filter(Boolean);
    return Array.from(new Set(districts));
  }, [issues]);

  // Filter issues according to the official's authorized district and sub-area boundary
  const filteredIssues = useMemo(() => {
    if (!isVerified) return [];

    // 1. Must match admin's own registered district (strict security gate)
    const districtIssues = issues.filter(
      (i) => i.district_id?.toLowerCase() === activeDistrictName.toLowerCase()
    );

    // 2. If role is tied to a specific municipal corporation sub-area, scope further
    if (adminScope.subAreaType === 'mc' && adminScope.subAreaId) {
      return districtIssues.filter((i) => {
        const sub = getIssueSubArea(i.coordinates, i.district_id);
        return sub.type === 'mc' && sub.id === adminScope.subAreaId;
      });
    }

    // 3. If role is tied to a specific rural block sub-area, scope further
    if (adminScope.subAreaType === 'block' && adminScope.subAreaId) {
      return districtIssues.filter((i) => {
        const sub = getIssueSubArea(i.coordinates, i.district_id);
        return sub.type === 'block' && sub.id === adminScope.subAreaId;
      });
    }

    // 4. If OSM auto-detected subdivision fallback role
    if (selectedRole?.isOsmDerived && selectedRoleName) {
      const subName = selectedRoleName.replace(/\s+Office/i, '').trim().toLowerCase();
      return districtIssues.filter((i) => {
        const desc = i.description.toLowerCase();
        const authority = (i.routed_authority || '').toLowerCase();
        const sub = getIssueSubArea(i.coordinates, i.district_id);
        return (
          desc.includes(subName) ||
          authority.includes(subName) ||
          (sub.name && sub.name.toLowerCase().includes(subName))
        );
      });
    }

    return districtIssues;
  }, [issues, isVerified, activeDistrictName, adminScope, selectedRole, selectedRoleName]);

  // Sort, filter, and search the scoped issues to populate the Dated Grievance Database list
  const browsableIssues = useMemo(() => {
    let result = [...filteredIssues];

    // Filter by category
    if (filterCategory !== 'all') {
      result = result.filter((i) => i.category === filterCategory);
    }

    // Filter by status
    if (filterStatus !== 'all') {
      result = result.filter((i) => i.status === filterStatus);
    }

    // Search by description or anonymized reference
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter((i) => {
        const desc = i.description.toLowerCase();
        const cat = i.category.toLowerCase();
        // Generate complaint ref for search
        let hash = 0;
        for (let idx = 0; idx < i.issue_id.length; idx++) {
          hash = (hash << 5) - hash + i.issue_id.charCodeAt(idx);
          hash |= 0;
        }
        const code = String(Math.abs(hash) % 9000 + 1000);
        return desc.includes(query) || cat.includes(query) || code.includes(query);
      });
    }

    // Sort by Date Filed
    result.sort((a, b) => {
      const timeA = new Date(a.timestamp).getTime();
      const timeB = new Date(b.timestamp).getTime();
      return sortByDate === 'newest' ? timeB - timeA : timeA - timeB;
    });

    return result;
  }, [filteredIssues, sortByDate, filterCategory, filterStatus, searchQuery]);

  // Selected issue details helper
  const selectedIssue = useMemo(() => {
    return issues.find((i) => i.issue_id === selectedIssueId);
  }, [issues, selectedIssueId]);

  // Dynamic KPI Card counts based on currently selected municipal district boundary
  const kpis = useMemo(() => {
    const distIssues = filteredIssues;
    const total = distIssues.length;
    const reportedCount = distIssues.filter((i) => i.status === 'Reported').length;
    const ongoingCount = distIssues.filter((i) => i.status === 'Ongoing').length;
    const pendingVerificationCount = distIssues.filter((i) => i.status === 'Pending Verification').length;
    const resolvedCount = distIssues.filter((i) => i.status === 'Resolved').length;

    return {
      total,
      reportedCount,
      ongoingCount,
      pendingVerificationCount,
      resolvedCount,
    };
  }, [filteredIssues]);

  // Handle registration gate
  const handleVerifySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!officialId.trim()) {
      setVerifyError('Official registration Employee ID is required.');
      return;
    }

    // Format validation: at least 6 characters, alphanumeric with hyphens
    const idRegex = /^[a-zA-Z0-9-]+$/;
    if (officialId.trim().length < 6 || !idRegex.test(officialId)) {
      setVerifyError('Validation Error: Government Employee ID must contain letters, numbers, and hyphens, and be at least 6 characters (e.g. BMC-ENG-2026-904).');
      return;
    }

    if (!activeStateName || !activeDistrictName) {
      setVerifyError('Awaiting Geocode Resolution: Live location state and district must be resolved via geolocation first.');
      return;
    }

    if (!selectedRoleId) {
      setVerifyError('Please select a governing-body role to register under.');
      return;
    }

    if (accessCode !== 'ADMIN123' && accessCode !== 'ODISHA77') {
      setVerifyError('Invalid access key. (Use Demo Key: ADMIN123 or ODISHA77)');
      return;
    }

    // Set authorized district dynamically based on detected district
    setAdminDistrict(activeDistrictName.toLowerCase());

    setIsVerified(true);
    setVerifyError('');
  };

  // Status adjustment dropdown submission trigger
  const handleStatusChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    if (!selectedIssueId || !selectedIssue) return;
    const nextStatus = e.target.value as IssueStatus;
    
    if (nextStatus === 'Resolved' && !selectedIssue.resolved_photo) {
      alert('Error: A grievance can only move to Resolved status once the assigned worker has submitted their mandatory completion photo.');
      return;
    }
    
    onUpdateStatus(selectedIssueId, nextStatus);
  };

  // Mock decrypter of Secured_Users table mapping for audit preview
  const simulatedSecuredMapping = useMemo(() => {
    if (!selectedIssue) return null;
    const token = selectedIssue.anon_token;
    
    let seed = 0;
    for (let i = 0; i < token.length; i++) seed += token.charCodeAt(i);
    
    const names = ['Biswajit Tripathy', 'Deepak Mohapatra', 'Rashmita Behera', 'Suchismita Jena', 'Ganesh Pradhan'];
    const dobs = ['1988-04-12', '1993-09-24', '1990-11-03', '1995-07-15', '1987-12-30'];
    const phoneSuffixes = ['92812', '88761', '90124', '77651', '65432'];
    const aadhaarSuffixes = ['4821', '9031', '5812', '1098', '7721'];

    const idx = seed % 5;
    return {
      name: names[idx],
      dob: dobs[idx],
      phone: `+91 94380 ${phoneSuffixes[idx]}`,
      email: `${names[idx].toLowerCase().replace(/\s+/g, '')}@odisha.gov.in`,
      aadhaar_redacted: `XXXX-XXXX-${aadhaarSuffixes[idx]}`
    };
  }, [selectedIssue]);

  if (!isVerified) {
    return (
      <div className="max-w-md mx-auto py-12 text-slate-900 dark:text-slate-50">
        <motion.div
          id="admin-login-card"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 shadow-xl space-y-6"
        >
          {/* Form Header */}
          <div className="text-center space-y-2">
            <div className="p-3 bg-amber-500/10 text-amber-500 rounded-2xl inline-block">
              <ShieldAlert className="w-8 h-8 mx-auto" />
            </div>
            <h2 className="text-xl font-bold tracking-tight">Administrative Onboarding</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Access is restricted to active public officials of the respective governing bodies. Location resolution is mandatory.
            </p>
          </div>

          {verifyError && (
            <div className="p-3 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/40 rounded-xl text-xs text-red-600 dark:text-red-400 font-medium">
              ⚠️ {verifyError}
            </div>
          )}

          {/* Registration layout */}
          <form onSubmit={handleVerifySubmit} className="space-y-4">
            {/* Row 1: State/UT */}
            <div className="space-y-1">
              <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Row 1: Operating State / UT
              </label>
              <div className="relative">
                <Globe className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
                <input
                  id="admin-detected-state"
                  type="text"
                  disabled
                  value={activeStateName || 'Detecting Live State/UT...'}
                  className="w-full text-xs pl-10 pr-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950/60 text-slate-500 font-semibold cursor-not-allowed"
                />
              </div>
            </div>

            {/* Row 2: District */}
            <div className="space-y-1">
              <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Row 2: Bound District
              </label>
              <div className="relative">
                <MapPin className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
                <input
                  id="admin-detected-district"
                  type="text"
                  disabled
                  value={
                    !activeStateName 
                      ? 'Awaiting State geocode resolution...' 
                      : (activeDistrictName || 'No District Detected')
                  }
                  className="w-full text-xs pl-10 pr-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950/60 text-slate-500 font-semibold cursor-not-allowed"
                />
              </div>
            </div>

            {/* Geolocation Fallback Trigger */}
            {!activeDistrictName && (
              <div className="text-center">
                <button
                  type="button"
                  id="bypass-location-btn"
                  onClick={() => setDemoLocationOverride(true)}
                  className="text-[10px] text-teal-650 dark:text-teal-450 font-bold hover:underline cursor-pointer"
                >
                  📍 Cannot resolve location? Force Demo Location (Khurda, Odisha)
                </button>
              </div>
            )}

            {/* Selection of Governing Body Roles (Once state/district resolved) */}
            {activeStateName && activeDistrictName && (
              <div className="space-y-1 animate-fadeIn">
                <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                  Governing Body Role
                </label>
                <div className="relative">
                  <Briefcase className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
                  <select
                    id="admin-role-select"
                    required
                    value={selectedRoleId}
                    onChange={(e) => setSelectedRoleId(e.target.value)}
                    className="w-full text-xs pl-10 pr-8 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-teal-500 cursor-pointer appearance-none"
                  >
                    <option value="">-- Select Assigned Government Role --</option>
                    {availableRoles.length === 0 ? (
                      <option value="" disabled>No official roles found for {activeDistrictName}</option>
                    ) : (
                      availableRoles.map(role => (
                        <option key={role.id} value={role.id}>
                          {role.isOsmDerived 
                            ? `⚠️ [Auto-Detected] ${role.name}` 
                            : `[${role.category}] ${role.name}`
                          }
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>
            )}

            {/* USERNAME (Government Employee ID) */}
            <div className="space-y-1">
              <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Government Employee ID
              </label>
              <div className="relative">
                <Users className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
                <input
                  id="admin-official-id"
                  type="text"
                  required
                  placeholder="e.g. BMC-ENG-2026-904"
                  value={officialId}
                  onChange={(e) => setOfficialId(e.target.value)}
                  className="w-full text-xs pl-10 pr-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 focus:outline-none focus:border-teal-500 text-slate-800 dark:text-slate-100"
                />
              </div>
              <p className="text-[8px] text-slate-400">
                Alphanumeric format with hyphens. (Must be at least 6 characters)
              </p>
            </div>

            {/* PASSWORD */}
            <div className="space-y-1">
              <div className="flex justify-between items-center">
                <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Access Password
                </label>
                <span className="text-[9px] text-amber-500 font-mono">Demo: ADMIN123</span>
              </div>
              <div className="relative">
                <Key className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
                <input
                  id="admin-access-code"
                  type="password"
                  required
                  placeholder="••••••••"
                  value={accessCode}
                  onChange={(e) => setAccessCode(e.target.value)}
                  className="w-full text-xs pl-10 pr-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 focus:outline-none focus:border-teal-500 text-slate-800 dark:text-slate-100"
                />
              </div>
              <p className="text-[8px] text-amber-600 dark:text-amber-400">
                ⚠️ PROTOTYPE DEMO MODE: Password matching is simulated on client side only. Plaintext comparison used.
              </p>
            </div>

            <button
              id="admin-verify-btn"
              type="submit"
              className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs py-3 px-4 rounded-xl shadow-md cursor-pointer transition-transform active:scale-95 flex items-center justify-center gap-2"
            >
              <Unlock className="w-4 h-4" />
              Unlock Administrator Terminal
            </button>
          </form>
        </motion.div>
      </div>
    );
  }

  const handleAddDirectoryData = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      setDataEntryMsg('Please provide a name/title.');
      return;
    }

    setGoverningStates(prev => {
      return prev.map(s => {
        if (s.state_id !== 'odisha') return s;
        return {
          ...s,
          districts: s.districts.map(d => {
            if (d.district_id !== selectedDirectoryDistrict) return d;

            const newId = `${selectedDirectoryDistrict}-${Date.now()}`;

            if (addType === 'general') {
              return {
                ...d,
                general_roles: [
                  ...d.general_roles,
                  {
                    role_id: newId,
                    role_name: newName.trim(),
                    officer_name: newOfficerName.trim(),
                    contact_phone: newOfficerPhone.trim(),
                    contact_email: newOfficerEmail.trim()
                  }
                ]
              };
            } else if (addType === 'mc') {
              return {
                ...d,
                municipal_corporations: [
                  ...d.municipal_corporations,
                  {
                    mc_id: newId,
                    mc_name: newName.trim(),
                    roles: []
                  }
                ]
              };
            } else if (addType === 'block') {
              return {
                ...d,
                blocks: [
                  ...d.blocks,
                  {
                    block_id: newId,
                    block_name: newName.trim(),
                    roles: []
                  }
                ]
              };
            } else if (addType === 'mc-role') {
              if (!targetMcId) {
                setDataEntryMsg('Please select a Municipal Corporation.');
                return d;
              }
              return {
                ...d,
                municipal_corporations: d.municipal_corporations.map(mc => {
                  if (mc.mc_id !== targetMcId) return mc;
                  return {
                    ...mc,
                    roles: [
                      ...mc.roles,
                      {
                        role_id: newId,
                        role_name: newName.trim(),
                        officer_name: newOfficerName.trim(),
                        contact_phone: newOfficerPhone.trim(),
                        contact_email: newOfficerEmail.trim()
                      }
                    ]
                  };
                })
              };
            } else if (addType === 'block-role') {
              if (!targetBlockId) {
                setDataEntryMsg('Please select a Block.');
                return d;
              }
              return {
                ...d,
                blocks: d.blocks.map(b => {
                  if (b.block_id !== targetBlockId) return b;
                  return {
                    ...b,
                    roles: [
                      ...b.roles,
                      {
                        role_id: newId,
                        role_name: newName.trim(),
                        officer_name: newOfficerName.trim(),
                        contact_phone: newOfficerPhone.trim(),
                        contact_email: newOfficerEmail.trim()
                      }
                    ]
                  };
                })
              };
            }

            return d;
          })
        };
      });
    });

    // Reset fields
    setNewName('');
    setNewOfficerName('');
    setNewOfficerPhone('');
    setNewOfficerEmail('');
    setDataEntryMsg('Successfully recorded verification update in local ledger.');
    setTimeout(() => setDataEntryMsg(''), 4000);
  };

  const handleDeleteRole = (roleId: string, type: 'general' | 'mc' | 'block', parentId?: string) => {
    setGoverningStates(prev => {
      return prev.map(s => {
        if (s.state_id !== 'odisha') return s;
        return {
          ...s,
          districts: s.districts.map(d => {
            if (d.district_id !== selectedDirectoryDistrict) return d;

            if (type === 'general') {
              return {
                ...d,
                general_roles: d.general_roles.filter(r => r.role_id !== roleId)
              };
            } else if (type === 'mc') {
              if (parentId) {
                return {
                  ...d,
                  municipal_corporations: d.municipal_corporations.map(mc => {
                    if (mc.mc_id !== parentId) return mc;
                    return { ...mc, roles: mc.roles.filter(r => r.role_id !== roleId) };
                  })
                };
              } else {
                return {
                  ...d,
                  municipal_corporations: d.municipal_corporations.filter(mc => mc.mc_id !== roleId)
                };
              }
            } else if (type === 'block') {
              if (parentId) {
                return {
                  ...d,
                  blocks: d.blocks.map(b => {
                    if (b.block_id !== parentId) return b;
                    return { ...b, roles: b.roles.filter(r => r.role_id !== roleId) };
                  })
                };
              } else {
                return {
                  ...d,
                  blocks: d.blocks.filter(b => b.block_id !== roleId)
                };
              }
            }
            return d;
          })
        };
      });
    });
  };

  return (
    <div className="space-y-6 text-slate-900 dark:text-slate-50">
      {/* Admin Action Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-amber-500 animate-pulse" />
            <h2 className="text-xl font-bold tracking-tight">Authority Command Workstation</h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center flex-wrap gap-1.5">
            Role: <span className="font-semibold text-slate-700 dark:text-slate-200">{selectedRoleName}</span>
            {selectedRole?.isOsmDerived && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 uppercase tracking-wider">
                ⚠️ Auto-Detected
              </span>
            )}
            • Bounds: <span className="font-mono text-teal-600 dark:text-teal-400 font-bold uppercase">{adminDistrict} district boundary</span>
          </p>
        </div>

        {/* Lock Terminal & Tab togglers */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            id="tab-grievances-btn"
            onClick={() => setActiveAdminTab('grievances')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              activeAdminTab === 'grievances'
                ? 'bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-500/30'
                : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            Grievances Ledger
          </button>
          <button
            type="button"
            id="tab-directory-btn"
            onClick={() => setActiveAdminTab('directory')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              activeAdminTab === 'directory'
                ? 'bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-500/30'
                : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            Governing Directory
          </button>
          <button
            id="admin-logout-btn"
            onClick={() => setIsVerified(false)}
            className="px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/30 text-red-600 dark:text-red-400 text-xs font-bold hover:bg-red-50 dark:hover:bg-red-950/20 cursor-pointer"
          >
            Lock Terminal
          </button>
        </div>
      </div>

      {activeAdminTab === 'grievances' ? (
        <>
          {/* 2. Stat row: 5 clickable KPI cards / tabs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {/* KPI 1: Show All */}
        <button
          type="button"
          onClick={() => setFilterStatus('all')}
          className={`bg-white dark:bg-slate-900 p-4 rounded-2xl border transition-all text-left flex items-center gap-3 cursor-pointer select-none ${
            filterStatus === 'all'
              ? 'border-teal-500 ring-2 ring-teal-500/15 scale-[1.02] shadow-sm'
              : 'border-slate-200 dark:border-slate-800 hover:border-slate-350 shadow-sm'
          }`}
        >
          <div className="p-3 rounded-xl bg-teal-50 dark:bg-teal-950 text-teal-600 dark:text-teal-400">
            <Briefcase className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Total Grievances</p>
            <p className="text-xl font-bold text-slate-800 dark:text-slate-100">{kpis.total}</p>
          </div>
        </button>

        {/* KPI 2: Reported */}
        <button
          type="button"
          onClick={() => setFilterStatus('Reported')}
          className={`bg-white dark:bg-slate-900 p-4 rounded-2xl border transition-all text-left flex items-center gap-3 cursor-pointer select-none ${
            filterStatus === 'Reported'
              ? 'border-red-500 ring-2 ring-red-500/15 scale-[1.02] shadow-sm'
              : 'border-slate-200 dark:border-slate-800 hover:border-slate-350 shadow-sm'
          }`}
        >
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 text-red-500">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider font-semibold">Reported</p>
            <p className="text-xl font-bold text-slate-800 dark:text-slate-100">{kpis.reportedCount}</p>
          </div>
        </button>

        {/* KPI 3: Ongoing */}
        <button
          type="button"
          onClick={() => setFilterStatus('Ongoing')}
          className={`bg-white dark:bg-slate-900 p-4 rounded-2xl border transition-all text-left flex items-center gap-3 cursor-pointer select-none ${
            filterStatus === 'Ongoing'
              ? 'border-amber-500 ring-2 ring-amber-500/15 scale-[1.02] shadow-sm'
              : 'border-slate-200 dark:border-slate-800 hover:border-slate-350 shadow-sm'
          }`}
        >
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/20 text-amber-500">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider font-semibold">Ongoing</p>
            <p className="text-xl font-bold text-slate-800 dark:text-slate-100">{kpis.ongoingCount}</p>
          </div>
        </button>

        {/* KPI 4: Pending Verification */}
        <button
          type="button"
          onClick={() => setFilterStatus('Pending Verification')}
          className={`bg-white dark:bg-slate-900 p-4 rounded-2xl border transition-all text-left flex items-center gap-3 cursor-pointer select-none ${
            filterStatus === 'Pending Verification'
              ? 'border-blue-500 ring-2 ring-blue-500/15 scale-[1.02] shadow-sm'
              : 'border-slate-200 dark:border-slate-800 hover:border-slate-350 shadow-sm'
          }`}
        >
          <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 text-blue-500">
            <Eye className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider font-semibold">Pending Review</p>
            <p className="text-xl font-bold text-slate-800 dark:text-slate-100">{kpis.pendingVerificationCount}</p>
          </div>
        </button>

        {/* KPI 5: Resolved */}
        <button
          type="button"
          onClick={() => setFilterStatus('Resolved')}
          className={`bg-white dark:bg-slate-900 p-4 rounded-2xl border transition-all text-left flex items-center gap-3 cursor-pointer select-none ${
            filterStatus === 'Resolved'
              ? 'border-emerald-500 ring-2 ring-emerald-500/15 scale-[1.02] shadow-sm'
              : 'border-slate-200 dark:border-slate-800 hover:border-slate-350 shadow-sm'
          }`}
        >
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 text-emerald-500 dark:text-emerald-400">
            <CheckCircle className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider font-semibold">Resolved</p>
            <p className="text-xl font-bold text-slate-800 dark:text-slate-100">{kpis.resolvedCount}</p>
          </div>
        </button>
      </div>

      {/* 2.5. Daily Grievance Graph Section (Scoped Strictly to Active Authorized Bounds) */}
      <div className="space-y-4">
        <DailyGrievanceGraph issues={filteredIssues} />
      </div>

      {/* 3. Split Screen Workstation (Desktop: Left 65% Database, Right 35% Map) */}
      <div className="grid grid-cols-1 lg:grid-cols-10 gap-6">
        {/* Left Pane (Database Browser) */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col justify-between">
          
          {/* Database Header & Search/Filter Controls */}
          <div className="p-5 border-b border-slate-100 dark:border-slate-800 space-y-4 bg-slate-50/50 dark:bg-slate-950/20">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div>
                <h3 className="font-bold text-sm tracking-tight text-slate-800 dark:text-slate-100">
                  Dated Grievance Database
                </h3>
                <p className="text-[10px] text-slate-400 font-medium">
                  Scope: <span className="text-teal-650 dark:text-teal-400 font-bold uppercase">
                    {adminScope.subAreaName ? `${adminScope.district.toUpperCase()} (${adminScope.subAreaName})` : `${adminScope.district.toUpperCase()} DISTRICT (FULL)`}
                  </span>
                </p>
              </div>

              {/* Sorting and Action Buttons */}
              <button
                type="button"
                onClick={() => setSortByDate(prev => prev === 'newest' ? 'oldest' : 'newest')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 bg-white dark:bg-slate-950 text-[10px] font-bold text-slate-600 dark:text-slate-300 transition-all cursor-pointer shadow-sm"
              >
                <ArrowUpDown className="w-3 h-3 text-teal-500" />
                Sort: {sortByDate === 'newest' ? 'Newest Filed' : 'Oldest Filed'}
              </button>
            </div>

            {/* Interactive Filters Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              {/* Keyword Search */}
              <div className="relative">
                <Search className="absolute left-3.5 top-3 w-3.5 h-3.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search description or #..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full text-[11px] pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-teal-500 transition-all font-medium"
                />
              </div>

              {/* Category Dropdown Filter */}
              <div className="relative">
                <Filter className="absolute left-3 top-3 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                <select
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                  className="w-full text-[11px] pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-350 focus:outline-none focus:border-teal-500 cursor-pointer appearance-none font-semibold"
                >
                  <option value="all">All Categories</option>
                  <option value="Potholes/Road Damage">Potholes/Road Damage</option>
                  <option value="Road Construction Updates">Road Construction Updates</option>
                  <option value="Sewage Overflow">Sewage Overflow</option>
                  <option value="Garbage Pile/Sanitation">Garbage Pile/Sanitation</option>
                  <option value="Streetlight Fault">Streetlight Fault</option>
                  <option value="Water Supply Disruption">Water Supply Disruption</option>
                </select>
              </div>

              {/* Status Dropdown Filter */}
              <div className="relative">
                <SlidersHorizontal className="absolute left-3 top-3 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="w-full text-[11px] pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-350 focus:outline-none focus:border-teal-500 cursor-pointer appearance-none font-semibold"
                >
                  <option value="all">All Statuses</option>
                  <option value="Reported">Reported</option>
                  <option value="Ongoing">Ongoing</option>
                  <option value="Pending Verification">Pending Verification</option>
                  <option value="Resolved">Resolved</option>
                </select>
              </div>
            </div>
          </div>

          {/* Database Grid Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="bg-slate-50 dark:bg-slate-950 text-slate-400 uppercase text-[9px] font-bold tracking-wider border-b border-slate-100 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-4 w-12">Evidence</th>
                  <th className="py-3 px-4">Anonymized Ref</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Date Filed</th>
                  <th className="py-3 px-4">Location Bounds</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {browsableIssues.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-16 text-center text-slate-400 font-medium">
                      No complaints found matching your filters or authorized scope.
                    </td>
                  </tr>
                ) : (
                  browsableIssues.map((issue) => {
                    const isSelected = selectedIssueId === issue.issue_id;

                    // Stable, consistent 4-digit numeric anonymized reference code
                    let hash = 0;
                    for (let idx = 0; idx < issue.issue_id.length; idx++) {
                      hash = (hash << 5) - hash + issue.issue_id.charCodeAt(idx);
                      hash |= 0;
                    }
                    const anonymizedRef = `Complaint #${Math.abs(hash) % 9000 + 1000}`;

                    // Location mapping (strictly excludes citizen address, uses district/sub-area)
                    const subAreaDetails = getIssueSubArea(issue.coordinates, issue.district_id);
                    const districtLabel = issue.district_id ? issue.district_id.charAt(0).toUpperCase() + issue.district_id.slice(1) : 'Odisha';
                    const locationLabel = subAreaDetails.name ? `${districtLabel} (${subAreaDetails.name})` : `${districtLabel} District`;

                    // Beautiful status badge styles
                    let statusColor = 'text-slate-500 bg-slate-100 dark:bg-slate-800/80';
                    if (issue.status === 'Ongoing') {
                      statusColor = 'text-amber-600 bg-amber-50 dark:bg-amber-950/20 dark:text-amber-450';
                    } else if (issue.status === 'Pending Verification') {
                      statusColor = 'text-blue-600 bg-blue-50 dark:bg-blue-950/20 dark:text-blue-400';
                    } else if (issue.status === 'Resolved') {
                      statusColor = 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/20 dark:text-emerald-400';
                    }

                    // Format filing timestamp
                    let filedDate = 'Unknown';
                    try {
                      filedDate = new Date(issue.timestamp).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric'
                      });
                    } catch (err) {}

                    return (
                      <tr
                        key={issue.issue_id}
                        id={`ledger-row-${issue.issue_id}`}
                        onClick={() => setSelectedIssueId(issue.issue_id)}
                        className={`hover:bg-slate-50 dark:hover:bg-slate-950/40 transition-colors cursor-pointer text-slate-700 dark:text-slate-300 ${
                          isSelected ? 'bg-teal-500/5 dark:bg-teal-500/10 border-l-2 border-teal-500' : ''
                        }`}
                      >
                        {/* Evidence Thumbnail */}
                        <td className="py-2 px-4">
                          <img
                            src={issue.image_url}
                            alt="Evidence Thumbnail"
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 object-cover rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 shadow-sm"
                          />
                        </td>

                        {/* Anonymized Reference */}
                        <td className="py-3 px-4 font-bold font-mono text-slate-850 dark:text-slate-200">
                          {anonymizedRef}
                        </td>

                        {/* Category */}
                        <td className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-200">
                          {issue.category}
                        </td>

                        {/* Date Filed */}
                        <td className="py-3 px-4 text-slate-500 dark:text-slate-400 font-medium font-mono">
                          {filedDate}
                        </td>

                        {/* Location Scope */}
                        <td className="py-3 px-4 text-slate-500 dark:text-slate-400 font-medium truncate max-w-[170px]">
                          {locationLabel}
                        </td>

                        {/* Status */}
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${statusColor}`}>
                            {issue.status}
                          </span>
                        </td>

                        {/* Action Inspect Link */}
                        <td className="py-3 px-4 text-right font-bold text-teal-650 dark:text-teal-400">
                          <span className="flex items-center justify-end gap-1">
                            <span>Inspect</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Database Footer with anonymization warranty */}
          <div className="p-4 bg-slate-50 dark:bg-slate-950/40 border-t border-slate-100 dark:border-slate-800 text-[10px] text-slate-400 flex justify-between items-center flex-wrap gap-2">
            <span>🛡️ Locked Jurisdiction Ledger. Absolute Anonymity Protection Guaranteed (Zero PII Exposure).</span>
            <span className="font-mono bg-teal-500/10 text-teal-600 dark:text-teal-400 px-2 py-0.5 rounded text-[9px] font-bold">
              AUTHORIZED BOUNDS ONLY
            </span>
          </div>
        </div>

        {/* Right Pane (Real-time Interactive Jurisdiction Map Bounds) */}
        <div className="lg:col-span-3 h-[350px] lg:h-auto flex flex-col">
          <InteractiveMap
            districtId={activeDistrictName}
            issues={filteredIssues}
            selectedIssueId={selectedIssueId}
            onSelectIssue={(issueId) => setSelectedIssueId(issueId)}
          />
        </div>
      </div>

      {/* 4. Row Click Side Drawer (Simulated inline details panel) */}
      {selectedIssue && (
        <motion.div
          id="admin-issue-detail-panel"
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-md"
        >
          {/* Header */}
          <div className="p-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex justify-between items-center">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-teal-600" />
              <h3 className="font-bold text-xs tracking-tight uppercase text-slate-500">Grievance Nodal Management Panel</h3>
            </div>
            <button
              id="close-admin-detail-btn"
              onClick={() => {
                setSelectedIssueId(null);
                setShowSecuredJoin(false);
              }}
              className="text-xs text-slate-400 hover:text-slate-600 hover:underline cursor-pointer"
            >
              Clear Workspace Selection
            </button>
          </div>

          {selectedIssue.status === 'Pending Verification' ? (
            <div className="p-6 space-y-6">
              {/* Audit Banner */}
              <div className="p-4 bg-blue-500/10 border border-blue-500/20 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-bold text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                    <Eye className="w-4 h-4 animate-pulse" />
                    Pending Verification Audit Area
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Review and compare the Citizen's original reported issue with the Worker's uploaded completion proof. Sanity check geo-coordinates and timestamps before signing off.
                  </p>
                </div>
                <div className="flex items-center gap-2 bg-blue-500/20 text-blue-600 dark:text-blue-400 text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider self-start md:self-auto">
                  Awaiting Admin Sign-off
                </div>
              </div>

              {/* Side-by-Side Images & Metadata */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Citizen Side */}
                <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-3">
                  <div className="flex justify-between items-center border-b border-slate-200/60 dark:border-slate-800 pb-2">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">BEFORE (Citizen Report)</span>
                    <span className="text-[10px] font-mono bg-slate-200 dark:bg-slate-800 text-slate-500 px-2 py-0.5 rounded">
                      Ref: #{selectedIssue.issue_id.slice(-5).toUpperCase()}
                    </span>
                  </div>
                  <img
                    src={selectedIssue.image_url}
                    alt="Citizen Evidence"
                    referrerPolicy="no-referrer"
                    className="w-full h-52 object-cover rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100"
                  />
                  <div className="space-y-1 text-xs text-slate-500">
                    <div className="flex justify-between">
                      <span className="font-medium text-slate-400">📅 Reported On:</span>
                      <span className="font-semibold text-slate-700 dark:text-slate-350">
                        {new Date(selectedIssue.timestamp).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium text-slate-400">📍 Reported GPS:</span>
                      <span className="font-mono font-semibold text-slate-700 dark:text-slate-350">
                        {selectedIssue.coordinates}
                      </span>
                    </div>
                    {selectedIssue.photo_captured_coordinates && (
                      <div className="flex justify-between">
                        <span className="font-medium text-slate-400">📸 Capture GPS:</span>
                        <span className="font-mono font-semibold text-slate-700 dark:text-slate-350">
                          {selectedIssue.photo_captured_coordinates} (±{selectedIssue.photo_captured_accuracy || 0}m)
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="font-medium text-slate-400">👤 Citizen Identity:</span>
                      <span className="font-bold text-rose-500 dark:text-rose-400">
                        🛡️ ANONYMIZED ({selectedIssue.anon_token.slice(0, 8)})
                      </span>
                    </div>
                  </div>
                </div>

                {/* Worker Side */}
                <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-3">
                  <div className="flex justify-between items-center border-b border-slate-200/60 dark:border-slate-800 pb-2">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">AFTER (Worker Remediation)</span>
                    <span className="text-[10px] font-mono bg-amber-500/10 text-amber-600 dark:text-amber-400 px-2 py-0.5 rounded font-bold">
                      Worker ID: {selectedIssue.assigned_worker_id || 'N/A'}
                    </span>
                  </div>
                  <img
                    src={selectedIssue.resolved_photo}
                    alt="Worker Completion Proof"
                    referrerPolicy="no-referrer"
                    className="w-full h-52 object-cover rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100"
                  />
                  <div className="space-y-1 text-xs text-slate-500">
                    <div className="flex justify-between">
                      <span className="font-medium text-slate-400">📅 Submitted On:</span>
                      <span className="font-semibold text-slate-700 dark:text-slate-350">
                        {selectedIssue.resolved_timestamp ? new Date(selectedIssue.resolved_timestamp).toLocaleString() : 'N/A'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium text-slate-400">📍 Remediation GPS:</span>
                      <span className="font-mono font-semibold text-slate-700 dark:text-slate-350">
                        {selectedIssue.resolved_coordinates || 'N/A'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium text-slate-400">🎯 GPS Accuracy:</span>
                      <span className="font-mono font-semibold text-slate-700 dark:text-slate-350">
                        ±{selectedIssue.resolved_accuracy?.toFixed(1) || '0'}m (Within 50m buffer verified)
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium text-slate-400">🛠️ Assigned To:</span>
                      <span className="font-mono font-semibold text-slate-700 dark:text-slate-350">
                        Worker #{selectedIssue.assigned_worker_id}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Citizen Description Text */}
              <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl">
                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Citizen Problem Statement</span>
                <p className="text-xs text-slate-600 dark:text-slate-350 mt-1 italic">
                  "{selectedIssue.description}"
                </p>
              </div>

              {/* Action and feedback input */}
              <div className="bg-white dark:bg-slate-900 p-5 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="admin-audit-comment" className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                    Nodal Officer Comments & Action Feedback
                  </label>
                  <textarea
                    id="admin-audit-comment"
                    rows={3}
                    className="w-full text-xs p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-semibold focus:outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500/20 resize-none"
                    placeholder="Enter details for the worker... (Comment is mandatory for Flag / Reject to let them know what to correct)"
                    value={adminComment}
                    onChange={(e) => setAdminComment(e.target.value)}
                  />
                </div>

                <div className="flex flex-col sm:flex-row gap-3 pt-1">
                  <button
                    id="confirm-resolved-btn"
                    onClick={() => {
                      if (onVerifyIssue) {
                        onVerifyIssue(selectedIssue.issue_id, adminComment);
                        setAdminComment('');
                        setSelectedIssueId(null);
                      }
                    }}
                    className="flex-1 px-4 py-3 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] transition-all text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-emerald-600/10"
                  >
                    <CheckCircle className="w-4 h-4" />
                    Confirm Resolved (Sign-off Remediation)
                  </button>
                  <button
                    id="flag-reject-btn"
                    onClick={() => {
                      if (!adminComment.trim()) {
                        alert('Error: You must enter a comment/reason explaining what was inadequate or what requires correction before flagging/rejecting the work.');
                        return;
                      }
                      if (onFlagIssue) {
                        onFlagIssue(selectedIssue.issue_id, adminComment);
                        setAdminComment('');
                        setSelectedIssueId(null);
                      }
                    }}
                    className="flex-1 px-4 py-3 bg-rose-600 hover:bg-rose-700 active:scale-[0.98] transition-all text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-rose-600/10"
                  >
                    <AlertTriangle className="w-4 h-4" />
                    Flag / Reject (Re-dispatch with correction list)
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Visual Evidence Area */}
              <div className="space-y-3">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Incident Evidence Photo</h4>
                <img
                  src={selectedIssue.image_url}
                  alt="Evidence"
                  referrerPolicy="no-referrer"
                  className="w-full h-40 object-cover rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100"
                />
                <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                  <span>📍 {selectedIssue.coordinates}</span>
                  <span>District: {selectedIssue.district_id.toUpperCase()}</span>
                </div>
              </div>

              {/* Content Details & Action dropdown */}
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Grievance Specifications</h4>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-slate-800 dark:text-slate-100">{selectedIssue.category}</span>
                    <span className="text-[9px] font-mono bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-slate-500">
                      ID: {selectedIssue.issue_id}
                    </span>
                  </div>
                  
                  {/* Routed Jurisdiction Indicator (Correction 4) */}
                  <div className="p-3 bg-teal-500/5 border border-teal-500/20 rounded-xl space-y-0.5">
                    <div className="flex justify-between items-center">
                      <span className="text-[8px] uppercase font-bold text-slate-400 block">Routed Authority Unit</span>
                      {selectedIssue.is_unconfirmed_routing && (
                        <span className="text-[8px] bg-amber-550/10 text-amber-500 font-bold px-1.5 py-0.5 rounded uppercase animate-pulse">
                          Unconfirmed
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-bold text-teal-600 dark:text-teal-400 block">
                      {selectedIssue.routed_authority || 'Bhubaneswar Municipal Corporation (BMC)'}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-350 leading-relaxed pt-1">
                    {selectedIssue.description}
                  </p>
                </div>

                {/* Status Update Dropdown */}
                <div className="space-y-1.5 pt-1">
                  <div className="flex justify-between items-center">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      Action Taken: Update Status
                    </label>
                    {!selectedIssue.resolved_photo && (
                      <span className="text-[8px] bg-red-500/10 text-red-500 font-bold px-1.5 py-0.5 rounded uppercase tracking-wider">
                        🔒 Resolution Gated
                      </span>
                    )}
                  </div>
                  <select
                    id="admin-status-dropdown"
                    value={selectedIssue.status}
                    onChange={handleStatusChange}
                    className="w-full text-xs p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-semibold focus:outline-none focus:border-teal-500 cursor-pointer"
                  >
                    <option value="Reported">Reported (Grievance Logged)</option>
                    <option value="Ongoing">Ongoing (Worker on Site)</option>
                    <option value="Resolved" disabled={!selectedIssue.resolved_photo}>
                      Resolved (Site Remediation Complete) {!selectedIssue.resolved_photo && ' [Gated by Worker Photo]'}
                    </option>
                  </select>
                  <p className="text-[9px] text-slate-400">
                    {selectedIssue.resolved_photo 
                      ? '✓ Worker photo verification received. Status can be set to Resolved.' 
                      : '🔒 Gated transition: A grievance can only be resolved by a worker submitting a completion photo.'}
                  </p>
                </div>

                {/* Reassign Authority Dropdown */}
                {onReassignAuthority && (
                  <div className="space-y-1.5 pt-1">
                    <div className="flex justify-between items-center">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                        Manual Jurisdiction Override
                      </label>
                      {selectedIssue.is_unconfirmed_routing && (
                        <span className="text-[8px] bg-amber-500/15 text-amber-600 dark:text-amber-400 font-black px-1.5 py-0.5 rounded uppercase tracking-wider animate-pulse shrink-0">
                          Needs Reassignment
                        </span>
                      )}
                    </div>
                    <select
                      id="admin-authority-reassign-dropdown"
                      value={selectedIssue.routed_authority || ''}
                      onChange={(e) => onReassignAuthority(selectedIssue.issue_id, e.target.value)}
                      className="w-full text-xs p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-semibold focus:outline-none focus:border-teal-500 cursor-pointer"
                    >
                      <option value="" disabled>-- Select New Authority --</option>
                      {ALL_AUTHORITIES.map((auth) => (
                        <option key={auth} value={auth}>{auth}</option>
                      ))}
                    </select>
                    <p className="text-[9px] text-slate-400">
                      🔄 Correct misrouted tickets manually. Saving clears any unconfirmed flags.
                    </p>
                  </div>
                )}
              </div>

              {/* AES-256 Audit Trail decrypter */}
              <div className="space-y-3 p-4 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-100 dark:border-slate-800 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                      <Fingerprint className="w-3.5 h-3.5 text-amber-500" />
                      Anonymity Auditing Decrypter
                    </h4>
                    <span className="text-[8px] bg-amber-500/10 text-amber-600 px-2 py-0.5 rounded font-bold uppercase">
                      Audit Lock
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 leading-normal">
                    Public ledger lists only the hash token: <code className="font-mono bg-white dark:bg-slate-900 px-1 py-0.5 rounded">{selectedIssue.anon_token.slice(0, 8)}</code>. Joint permission is required to decrypt audit data.
                  </p>
                </div>

                {showSecuredJoin ? (
                  <motion.div
                    id="decrypted-audit-box"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="space-y-2.5 pt-2 border-t border-slate-200/60 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200"
                  >
                    <div className="flex items-center gap-2 text-xs">
                      <div className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                      <span className="font-bold text-red-600">Simulating Decryption (AES-256 at Rest)</span>
                    </div>
                    {simulatedSecuredMapping && (
                      <div className="grid grid-cols-2 gap-2 text-[10px] font-mono text-slate-600 dark:text-slate-350">
                        <div>
                          <p className="text-[8px] uppercase text-slate-400 font-bold">Auditable Name</p>
                          <p className="font-bold text-slate-800 dark:text-slate-200 truncate">{simulatedSecuredMapping.name}</p>
                        </div>
                        <div>
                          <p className="text-[8px] uppercase text-slate-400 font-bold">Biometric Aadhaar</p>
                          <p className="text-slate-800 dark:text-slate-200">{simulatedSecuredMapping.aadhaar_redacted}</p>
                        </div>
                        <div>
                          <p className="text-[8px] uppercase text-slate-400 font-bold">Audit Email</p>
                          <p className="truncate text-slate-800 dark:text-slate-200">{simulatedSecuredMapping.email}</p>
                        </div>
                        <div>
                          <p className="text-[8px] uppercase text-slate-400 font-bold">Audit Mobile</p>
                          <p className="text-slate-800 dark:text-slate-200">{simulatedSecuredMapping.phone}</p>
                        </div>
                      </div>
                    )}
                    <button
                      id="hide-audit-btn"
                      onClick={() => setShowSecuredJoin(false)}
                      className="w-full py-1 text-[9px] font-bold text-center border rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      Lock Decrypted Audit
                    </button>
                  </motion.div>
                ) : (
                  <button
                    id="inspect-audit-btn"
                    onClick={() => setShowSecuredJoin(true)}
                    className="w-full bg-slate-900 text-white dark:bg-slate-800 hover:bg-slate-800 py-2.5 px-3 rounded-xl font-bold text-[10px] tracking-wide transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    <UserCheck className="w-3.5 h-3.5 text-amber-400" />
                    Perform Secure Relational Join & Decrypt
                  </button>
                )}
              </div>
            </div>
          )}
        </motion.div>
      )}
        </>
      ) : (
        /* Governing Body Directory and Verification Data-Entry Console */
        <div className="grid grid-cols-1 lg:grid-cols-10 gap-6 animate-fadeIn">
          {/* Directory Viewer Column */}
          <div className="lg:col-span-6 space-y-4">
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h3 className="font-bold text-sm tracking-tight flex items-center gap-2">
                    <Building className="w-4 h-4 text-teal-500" />
                    Governing Directory Ledger
                  </h3>
                  <p className="text-[10px] text-slate-400">
                    Verify and inspect official contact mappings. Contact fields remain empty unless manually verified.
                  </p>
                </div>
                
                {/* District Directory filter bounds */}
                <div className="flex items-center gap-2">
                  <label htmlFor="dir-district-select" className="text-[9px] font-bold text-slate-400 uppercase tracking-wide">
                    District bounds:
                  </label>
                  <select
                    id="dir-district-select"
                    value={selectedDirectoryDistrict}
                    onChange={(e) => setSelectedDirectoryDistrict(e.target.value)}
                    className="text-xs bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 font-bold py-1 px-2 rounded-lg border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-teal-500 cursor-pointer"
                  >
                    {governingStates[0].districts.map(d => (
                      <option key={d.district_id} value={d.district_id}>
                        {d.district_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* District Content Directory lists */}
              {(() => {
                const currentDist = governingStates[0].districts.find(d => d.district_id === selectedDirectoryDistrict);
                if (!currentDist) return null;

                const hasData = currentDist.general_roles.length > 0 || 
                                currentDist.municipal_corporations.length > 0 || 
                                currentDist.blocks.length > 0;

                if (!hasData) {
                  return (
                    <div className="py-12 text-center text-slate-400 space-y-2">
                      <AlertCircle className="w-8 h-8 mx-auto text-slate-300" />
                      <p className="text-xs font-semibold">No Governing Body Records Registered</p>
                      <p className="text-[10px] max-w-xs mx-auto">
                        This district directory is currently blank. Use the data-entry console on the right to append verified municipal corporations, block units, or official roles.
                      </p>
                    </div>
                  );
                }

                return (
                  <div className="space-y-6">
                    {/* General District level administration */}
                    {currentDist.general_roles.length > 0 && (
                      <div className="space-y-2">
                        <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5" />
                          District-Level Administration
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {currentDist.general_roles.map(r => (
                            <div key={r.role_id} className="p-3 rounded-xl border border-slate-100 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-950/20 flex flex-col justify-between group">
                              <div className="flex justify-between items-start gap-2">
                                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{r.role_name}</span>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteRole(r.role_id, 'general')}
                                  className="opacity-0 group-hover:opacity-100 p-1 text-slate-450 hover:text-red-500 rounded transition-opacity cursor-pointer"
                                  title="Remove role"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <div className="mt-2 text-[10px] space-y-1 font-mono">
                                <p className="text-slate-500">
                                  👤 Officer: <span className={r.officer_name ? "font-bold text-slate-700 dark:text-slate-300" : "text-amber-550 italic"}>
                                    {r.officer_name || '[Pending Verification]'}
                                  </span>
                                </p>
                                <p className="text-slate-400">
                                  📞 Phone: <span>{r.contact_phone || '[Unverified]'}</span>
                                </p>
                                <p className="text-slate-400 truncate">
                                  ✉️ Email: <span>{r.contact_email || '[Unverified]'}</span>
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Municipal Corporations list */}
                    {currentDist.municipal_corporations.length > 0 && (
                      <div className="space-y-3">
                        <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                          <Building className="w-3.5 h-3.5" />
                          Municipal Corporations
                        </h4>
                        
                        <div className="space-y-4">
                          {currentDist.municipal_corporations.map(mc => (
                            <div key={mc.mc_id} className="p-4 rounded-2xl border border-teal-500/10 bg-teal-500/[0.01] space-y-2 relative group">
                              <div className="flex justify-between items-center pb-2 border-b border-dashed border-slate-100 dark:border-slate-800/80">
                                <span className="text-xs font-bold text-teal-600 dark:text-teal-400">{mc.mc_name}</span>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteRole(mc.mc_id, 'mc')}
                                  className="opacity-0 group-hover:opacity-100 p-1 text-slate-455 hover:text-red-500 rounded transition-opacity cursor-pointer"
                                  title="Delete Municipal Corporation"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              {mc.roles.length === 0 ? (
                                <p className="text-[10px] text-slate-400 italic py-1">No municipal roles verified yet.</p>
                              ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-2">
                                  {mc.roles.map(r => (
                                    <div key={r.role_id} className="p-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-100 dark:border-slate-800/80 flex flex-col justify-between group/sub">
                                      <div className="flex justify-between items-start gap-2">
                                        <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">{r.role_name}</span>
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteRole(r.role_id, 'mc', mc.mc_id)}
                                          className="opacity-0 group-hover/sub:opacity-100 p-0.5 text-slate-450 hover:text-red-500 rounded transition-opacity cursor-pointer"
                                          title="Remove role"
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </button>
                                      </div>
                                      <div className="mt-1.5 text-[9px] space-y-0.5 font-mono">
                                        <p className="text-slate-500">
                                          👤: <span className={r.officer_name ? "font-bold text-slate-700 dark:text-slate-300" : "text-amber-550 italic"}>
                                            {r.officer_name || '[Pending Verification]'}
                                          </span>
                                        </p>
                                        <p className="text-slate-400">
                                          📞: {r.contact_phone || '[Unverified]'}
                                        </p>
                                        <p className="text-slate-400 truncate">
                                          ✉️: {r.contact_email || '[Unverified]'}
                                        </p>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Block Units list */}
                    {currentDist.blocks.length > 0 && (
                      <div className="space-y-3">
                        <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                          <Map className="w-3.5 h-3.5" />
                          Block Administration Units
                        </h4>

                        <div className="space-y-4">
                          {currentDist.blocks.map(b => (
                            <div key={b.block_id} className="p-4 rounded-2xl border border-indigo-550/10 bg-indigo-500/[0.01] space-y-2 relative group">
                              <div className="flex justify-between items-center pb-2 border-b border-dashed border-slate-100 dark:border-slate-800/80">
                                <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">{b.block_name}</span>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteRole(b.block_id, 'block')}
                                  className="opacity-0 group-hover:opacity-100 p-1 text-slate-455 hover:text-red-500 rounded transition-opacity cursor-pointer"
                                  title="Delete Block"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              {b.roles.length === 0 ? (
                                <p className="text-[10px] text-slate-400 italic py-1">No developmental blocks roles verified yet.</p>
                              ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-2">
                                  {b.roles.map(r => (
                                    <div key={r.role_id} className="p-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-100 dark:border-slate-800/80 flex flex-col justify-between group/sub">
                                      <div className="flex justify-between items-start gap-2">
                                        <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">{r.role_name}</span>
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteRole(r.role_id, 'block', b.block_id)}
                                          className="opacity-0 group-hover/sub:opacity-100 p-0.5 text-slate-450 hover:text-red-500 rounded transition-opacity cursor-pointer"
                                          title="Remove role"
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </button>
                                      </div>
                                      <div className="mt-1.5 text-[9px] space-y-0.5 font-mono">
                                        <p className="text-slate-500">
                                          👤: <span className={r.officer_name ? "font-bold text-slate-700 dark:text-slate-300" : "text-amber-550 italic"}>
                                            {r.officer_name || '[Pending Verification]'}
                                          </span>
                                        </p>
                                        <p className="text-slate-400">
                                          📞: {r.contact_phone || '[Unverified]'}
                                        </p>
                                        <p className="text-slate-400 truncate">
                                          ✉️: {r.contact_email || '[Unverified]'}
                                        </p>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Data Entry Console */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
              <div>
                <h3 className="font-bold text-sm tracking-tight flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-amber-500" />
                  Directory Entry Console
                </h3>
                <p className="text-[10px] text-slate-400">
                  Append new administrative layers or assign verified contact entries directly to the ledger bounds.
                </p>
              </div>

              {dataEntryMsg && (
                <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400 rounded-lg text-[10px] font-semibold flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" />
                  {dataEntryMsg}
                </div>
              )}

              <form onSubmit={handleAddDirectoryData} className="space-y-3.5">
                <div className="space-y-1">
                  <label htmlFor="add-type-select" className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Add Target Element</label>
                  <select
                    id="add-type-select"
                    value={addType}
                    onChange={(e) => {
                      setAddType(e.target.value as any);
                      setNewName('');
                    }}
                    className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    <option value="general">District-Level Role</option>
                    <option value="mc">Municipal Corporation</option>
                    <option value="mc-role">Municipal Corporation Role</option>
                    <option value="block">Block Administrative Unit</option>
                    <option value="block-role">Block Role</option>
                  </select>
                </div>

                {addType === 'mc-role' && (
                  <div className="space-y-1">
                    <label htmlFor="parent-mc-select" className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Parent Corporation</label>
                    <select
                      id="parent-mc-select"
                      value={targetMcId}
                      onChange={(e) => setTargetMcId(e.target.value)}
                      required
                      className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 cursor-pointer text-slate-800 dark:text-slate-200"
                    >
                      <option value="">-- Choose Corporation --</option>
                      {governingStates[0].districts.find(d => d.district_id === selectedDirectoryDistrict)?.municipal_corporations.map(mc => (
                        <option key={mc.mc_id} value={mc.mc_id}>{mc.mc_name}</option>
                      ))}
                    </select>
                  </div>
                )}

                {addType === 'block-role' && (
                  <div className="space-y-1">
                    <label htmlFor="parent-block-select" className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Parent Block Unit</label>
                    <select
                      id="parent-block-select"
                      value={targetBlockId}
                      onChange={(e) => setTargetBlockId(e.target.value)}
                      required
                      className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 cursor-pointer text-slate-800 dark:text-slate-200"
                    >
                      <option value="">-- Choose Block Unit --</option>
                      {governingStates[0].districts.find(d => d.district_id === selectedDirectoryDistrict)?.blocks.map(b => (
                        <option key={b.block_id} value={b.block_id}>{b.block_name}</option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="space-y-1">
                  <label htmlFor="new-element-name" className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">
                    {addType === 'mc' ? 'Corporation Name' : addType === 'block' ? 'Block Unit Name' : 'Official Role / Title'}
                  </label>
                  <input
                    id="new-element-name"
                    type="text"
                    required
                    placeholder={
                      addType === 'mc' ? 'e.g. Cuttack Municipal Corporation (CMC)' :
                      addType === 'block' ? 'e.g. Jatni Block' :
                      'e.g. Sanitation Superintendent'
                    }
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-teal-500"
                  />
                </div>

                {['general', 'mc-role', 'block-role'].includes(addType) && (
                  <div className="space-y-2.5 pt-1 border-t border-dashed border-slate-100 dark:border-slate-800/80">
                    <div className="space-y-1">
                      <label htmlFor="new-officer-name" className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Officer Name (Verified)</label>
                      <input
                        id="new-officer-name"
                        type="text"
                        placeholder="Leave empty for unverified"
                        value={newOfficerName}
                        onChange={(e) => setNewOfficerName(e.target.value)}
                        className="w-full text-xs p-2 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-teal-500"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="new-officer-phone" className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Official Phone</label>
                      <input
                        id="new-officer-phone"
                        type="text"
                        placeholder="e.g. +91 94380 XXXXX"
                        value={newOfficerPhone}
                        onChange={(e) => setNewOfficerPhone(e.target.value)}
                        className="w-full text-xs p-2 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-teal-500"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="new-officer-email" className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Official Email</label>
                      <input
                        id="new-officer-email"
                        type="email"
                        placeholder="e.g. official@odisha.gov.in"
                        value={newOfficerEmail}
                        onChange={(e) => setNewOfficerEmail(e.target.value)}
                        className="w-full text-xs p-2 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-teal-500"
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  id="submit-directory-btn"
                  className="w-full py-2.5 bg-teal-500 hover:bg-teal-400 text-white font-bold text-xs rounded-xl shadow-md cursor-pointer flex items-center justify-center gap-1 transition-all"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Append to Local Ledger
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
