/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { motion } from 'motion/react';
import React, { useState, useMemo } from 'react';
import {
  FileText,
  UploadCloud,
  MapPin,
  Calendar,
  CheckCircle,
  HelpCircle,
  TrendingUp,
  ShieldCheck,
  Compass,
  Sparkles,
  Info,
  Building,
  ChevronDown,
  Hammer,
  Droplet,
  Droplets,
  Trash2,
  Lightbulb,
  Footprints,
  CloudRain,
  Trees
} from 'lucide-react';
import { Issue, IssueCategory, DistrictId, UserSession } from '../types';
import { UPLOAD_PRESETS } from '../data/mock-data';
import { GRIEVANCE_CATEGORIES } from '../data/categories';
import InteractiveMap from './InteractiveMap';
import { routeGrievance, ALL_AUTHORITIES } from '../utils/routing';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Hammer,
  Droplet,
  Droplets,
  Trash2,
  Lightbulb,
  Footprints,
  Building,
  CloudRain,
  Sparkles,
  Trees,
  HelpCircle
};

interface CitizenDashboardProps {
  user: UserSession;
  issues: Issue[];
  onSubmitGrievance: (grievance: {
    category: IssueCategory;
    description: string;
    image_url: string;
    coordinates: string;
    authority_override?: string;
    is_unconfirmed_routing?: boolean;
    district_override?: DistrictId;
    photo_captured_coordinates?: string;
    photo_captured_accuracy?: number;
  }) => void;
  liveLocationText?: string;
  userCoords?: { lat: number; lng: number; accuracy: number } | null;
}

export default function CitizenDashboard({
  user,
  issues,
  onSubmitGrievance,
  liveLocationText,
  userCoords = null
}: CitizenDashboardProps) {
  // States for reporting form
  const [category, setCategory] = useState<IssueCategory>('Potholes/Road Damage');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [coordinates, setCoordinates] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [overrideAuthority, setOverrideAuthority] = useState('');
  const [isUnconfirmedRouting, setIsUnconfirmedRouting] = useState(false);
  const [resolvedDistrictId, setResolvedDistrictId] = useState<DistrictId | undefined>(undefined);

  // States for live location capture at moment of photo attachment
  const [photoLocationCoords, setPhotoLocationCoords] = useState('');
  const [photoLocationAccuracy, setPhotoLocationAccuracy] = useState<number | null>(null);
  const [photoLocationError, setPhotoLocationError] = useState('');
  const [isCapturingPhotoLocation, setIsCapturingPhotoLocation] = useState(false);
  const [pendingPhotoUrl, setPendingPhotoUrl] = useState('');
  const [pendingPresetCategory, setPendingPresetCategory] = useState<IssueCategory | null>(null);

  // Trigger geolocation capture at exact moment of photo upload/attachment
  const capturePhotoLocationAndAttach = (photoUrl: string, autoCategory?: IssueCategory) => {
    setIsCapturingPhotoLocation(true);
    setPhotoLocationError('');
    setPhotoLocationCoords('');
    setPhotoLocationAccuracy(null);
    setPendingPhotoUrl(photoUrl);
    setCoordinates(''); // Clear existing coordinates until newly captured
    if (autoCategory) {
      setPendingPresetCategory(autoCategory);
    } else {
      setPendingPresetCategory(null);
    }

    if (!navigator.geolocation) {
      setPhotoLocationError('HTML5 Geolocation is not supported by your browser. A secure photo location capture is required.');
      setIsCapturingPhotoLocation(false);
      setImageUrl(''); // Block photo submission
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = `${position.coords.latitude.toFixed(5)}, ${position.coords.longitude.toFixed(5)}`;
        setPhotoLocationCoords(coords);
        setPhotoLocationAccuracy(position.coords.accuracy);
        setCoordinates(coords); // Store as the primary coordinates for routing & record
        setImageUrl(photoUrl);
        if (autoCategory) {
          setCategory(autoCategory);
        }
        setIsCapturingPhotoLocation(false);
        setPendingPhotoUrl('');
        setPendingPresetCategory(null);
      },
      (error) => {
        console.error('Photo Geolocation failed:', error);
        setPhotoLocationError('GPS access denied or timed out. Live-location capture is mandatory at the moment of photo upload.');
        setIsCapturingPhotoLocation(false);
        setImageUrl(''); // Block photo submission on failure
        setPhotoLocationCoords('');
        setCoordinates('');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  // Filter issues belonging to this specific user's anonymous token session
  const userIssues = issues.filter((i) => i.anon_token === user.anon_token);
  const totalReported = userIssues.length;
  const totalResolved = userIssues.filter((i) => i.status === 'Resolved').length;

  // Dynamic routing based on current category and selected coordinates
  const currentRouting = useMemo(() => {
    return routeGrievance(coordinates, category);
  }, [coordinates, category]);

  // Form submission dispatcher
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      alert('Please add a brief description of the grievance.');
      return;
    }
    if (!imageUrl || !photoLocationCoords) {
      alert('Adding photographic evidence and successfully capturing your live GPS location are strictly mandatory. Please attach a photo and capture your location to proceed.');
      return;
    }

    onSubmitGrievance({
      category,
      description,
      image_url: imageUrl,
      coordinates,
      authority_override: overrideAuthority || currentRouting.authority,
      is_unconfirmed_routing: isUnconfirmedRouting,
      district_override: resolvedDistrictId,
      photo_captured_coordinates: photoLocationCoords,
      photo_captured_accuracy: photoLocationAccuracy || undefined,
    });

    // Reset Form states
    setDescription('');
    setImageUrl('');
    setCoordinates('');
    setOverrideAuthority('');
    setIsUnconfirmedRouting(false);
    setResolvedDistrictId(undefined);
    setPhotoLocationCoords('');
    setPhotoLocationAccuracy(null);
    setPhotoLocationError('');
    setSuccessMsg('Grievance logged securely! Mapped to anonymous SHA-256 token.');
    setTimeout(() => setSuccessMsg(''), 5000);
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto pb-16 text-slate-900 dark:text-slate-50">
      {/* Dynamic Success Announcement */}
      {successMsg && (
        <motion.div
          id="citizen-success-toast"
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 bg-teal-500/10 dark:bg-teal-500/20 border border-teal-500/40 rounded-2xl flex items-center gap-3"
        >
          <div className="p-2 bg-teal-600 rounded-lg text-white">
            <CheckCircle className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-teal-800 dark:text-teal-400">Submission Authorized</h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">{successMsg}</p>
          </div>
        </motion.div>
      )}

      {/* 1. Header Card (Dynamic citizen statistics) */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative overflow-hidden">
        {/* Ambient glow accent */}
        <div className="absolute right-0 top-0 bottom-0 w-24 bg-teal-500/5 dark:bg-teal-500/10 blur-xl rounded-l-full pointer-events-none" />

        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-teal-600 dark:bg-teal-400 animate-pulse" />
            <h2 className="text-xl font-bold tracking-tight">Reporter Station</h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
            Lodge immediate issues anonymously within your current municipal boundaries. Authenticated as <span className="font-semibold text-slate-700 dark:text-slate-200">{user.name}</span>.
          </p>
        </div>

        {/* Highlight Stats Pill */}
        <div className="flex items-center gap-4 bg-slate-50 dark:bg-slate-950 px-5 py-3 rounded-2xl border border-slate-100 dark:border-slate-800 self-stretch md:self-auto justify-around">
          <div className="text-center">
            <p className="text-[10px] uppercase font-bold text-slate-400">Reported</p>
            <p className="text-2xl font-black text-slate-800 dark:text-slate-100">{totalReported}</p>
          </div>
          <div className="h-8 w-px bg-slate-200 dark:bg-slate-800" />
          <div className="text-center">
            <p className="text-[10px] uppercase font-bold text-slate-400">Resolved</p>
            <p className="text-2xl font-black text-teal-600 dark:text-teal-400">{totalResolved}</p>
          </div>
          <div className="h-8 w-px bg-slate-200 dark:bg-slate-800" />
          <div className="p-2.5 rounded-xl bg-teal-50 dark:bg-teal-950 text-teal-600 dark:text-teal-400 hidden sm:block">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* 2. Main Grievance Lodging Form */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="border-b border-slate-100 dark:border-slate-800 p-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-teal-50 dark:bg-teal-950 text-teal-600 dark:text-teal-400">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base">Lodge Anonymous Grievance</h3>
              <p className="text-[10px] text-slate-400">SHA-256 hashed audit logs guarantee full identity protection.</p>
            </div>
          </div>
          <span className="text-[10px] font-mono bg-slate-50 dark:bg-slate-950/80 text-slate-500 px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-800 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            Security Shield Active
          </span>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Category Selector (Expanded Grid) */}
          <div className="space-y-3">
            <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
              1. Issue Classification Category
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {GRIEVANCE_CATEGORIES.map((catDetail) => {
                const isSelected = category === catDetail.id;
                const IconComponent = ICON_MAP[catDetail.iconName] || HelpCircle;
                return (
                  <button
                    key={catDetail.id}
                    id={`cat-select-${catDetail.id.toLowerCase().replace(/[\s+\/]+/g, '-')}`}
                    type="button"
                    onClick={() => setCategory(catDetail.id)}
                    className={`p-4 rounded-2xl border transition-all text-left flex gap-3 relative overflow-hidden group cursor-pointer ${
                      isSelected
                        ? 'border-teal-600 bg-teal-50/20 dark:border-teal-500 dark:bg-teal-950/20 shadow-sm ring-2 ring-teal-500/20'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900/40'
                    }`}
                  >
                    <div className={`p-2.5 rounded-xl flex-shrink-0 self-start transition-colors ${
                      isSelected
                        ? 'bg-teal-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 group-hover:bg-slate-200 dark:group-hover:bg-slate-700'
                    }`}>
                      <IconComponent className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1 flex flex-col justify-between">
                      <div>
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-100 block truncate">
                          {catDetail.name}
                        </span>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5 leading-relaxed">
                          {catDetail.description}
                        </span>
                      </div>
                      <span className={`text-[9px] font-bold uppercase tracking-wider mt-2.5 self-start ${
                        isSelected
                          ? 'text-teal-600 dark:text-teal-400 font-extrabold'
                          : 'text-slate-400 dark:text-slate-500 group-hover:text-slate-500'
                      }`}>
                        {isSelected ? '✓ Selected' : 'Tap to Select'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Description Text Field */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
              2. Describe Issue Specifics
            </label>
            <textarea
              id="issue-description"
              required
              rows={3}
              placeholder="Provide exact landmarks, hazard extent, or structural details (e.g. 'Near Patia railway overbridge lane, deep water pooling blocking half of the road...')"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full text-xs p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 focus:outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500 transition-all text-slate-800 dark:text-slate-100 leading-relaxed placeholder:text-slate-400"
            />
          </div>

          {/* File Upload and Image Presets */}
          <div className="space-y-3">
            <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
              3. Document Photographic Evidence (Compulsory Location Capture)
            </label>

            {/* Photo Guidelines Block (Correction 7) */}
            <div className="p-4 bg-teal-500/5 dark:bg-teal-500/10 border border-teal-500/20 rounded-2xl flex items-start gap-3 text-slate-600 dark:text-slate-300">
              <Info className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-xs font-bold text-teal-800 dark:text-teal-400">Tips for a good photo:</p>
                <p className="text-[11px] leading-relaxed">
                  Include a nearby landmark, ensure good lighting, and capture the full extent of the pothole or garbage pile to accelerate local engineers' site inspections.
                </p>
              </div>
            </div>

            {/* Real File Upload Zone (Correction 6) */}
            <div className="relative">
              {isCapturingPhotoLocation && (
                <div className="absolute inset-0 bg-white/80 dark:bg-slate-900/80 z-20 flex flex-col items-center justify-center rounded-2xl gap-2 border border-slate-200 dark:border-slate-800">
                  <svg className="animate-spin h-6 w-6 text-teal-600" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  <p className="text-xs font-bold text-teal-700 dark:text-teal-400">Capturing secure live GPS location for evidence...</p>
                </div>
              )}

              <div className="border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl p-5 text-center bg-slate-50/50 dark:bg-slate-950/20 hover:bg-slate-50 dark:hover:bg-slate-950/40 transition-colors relative group overflow-hidden min-h-[140px] flex flex-col items-center justify-center">
                <input
                  id="image-file-input"
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const url = URL.createObjectURL(file);
                      capturePhotoLocationAndAttach(url);
                    }
                  }}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full z-10"
                />
                {imageUrl ? (
                  <div className="absolute inset-0 w-full h-full flex items-center justify-center bg-slate-900/45 backdrop-blur-xs group-hover:backdrop-blur-sm transition-all">
                    <img
                      src={imageUrl}
                      alt="Upload Preview"
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                    <div className="relative z-10 bg-slate-900/85 text-white px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow border border-slate-700/50 transition-transform group-hover:scale-105">
                      <UploadCloud className="w-4 h-4 text-teal-400 animate-bounce" />
                      <span>Change Captured Evidence Image</span>
                    </div>
                  </div>
                ) : (
                  <>
                    <UploadCloud className="w-10 h-10 text-slate-400 dark:text-slate-600 mx-auto mb-2 group-hover:text-teal-600 transition-colors" />
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Drag and drop image here or click to browse files
                    </p>
                    <p className="text-[10px] text-slate-400 mt-1">Supports PNG, JPEG up to 10MB</p>
                  </>
                )}
              </div>
            </div>

            {/* Clear error block with retry button if location capture fails */}
            {photoLocationError && (
              <div className="p-4 bg-red-55 dark:bg-red-950/35 border border-red-200 dark:border-red-900/50 rounded-2xl space-y-2.5">
                <p className="text-xs text-red-600 dark:text-red-400 font-bold leading-relaxed">
                  ⚠️ Photo upload blocked: Geographic live GPS location coordinates could not be captured. Live-location capture is strictly required at the exact moment of attaching photo evidence.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    id="retry-photo-loc-btn"
                    type="button"
                    onClick={() => capturePhotoLocationAndAttach(pendingPhotoUrl, pendingPresetCategory || undefined)}
                    className="bg-red-600 hover:bg-red-500 text-white font-extrabold text-xs py-2 px-4 rounded-xl shadow-sm cursor-pointer transition-all active:scale-95"
                  >
                    Retry GPS Location Capture & Attach
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoLocationError('');
                      setPendingPhotoUrl('');
                      setPendingPresetCategory(null);
                    }}
                    className="border border-slate-300 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-850 text-slate-700 dark:text-slate-300 font-bold text-xs py-2 px-4 rounded-xl cursor-pointer transition-colors"
                  >
                    Cancel Upload
                  </button>
                </div>
              </div>
            )}

            {/* Display captured location details when photo succeeds */}
            {imageUrl && photoLocationCoords && (
              <div className="p-4 bg-emerald-500/10 dark:bg-emerald-500/20 border border-emerald-500/30 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-emerald-800 dark:text-emerald-400 font-medium text-xs">
                <div className="space-y-1">
                  <p className="font-bold">✓ Live photo location captured successfully:</p>
                  <p className="font-mono text-[11px] text-emerald-600 dark:text-emerald-300">
                    Coordinates: {photoLocationCoords} | Accuracy Radius: ±{photoLocationAccuracy?.toFixed(1) || 'N/A'}m
                  </p>
                </div>
                <button
                  id="clear-photo-btn"
                  type="button"
                  onClick={() => {
                    setImageUrl('');
                    setPhotoLocationCoords('');
                    setPhotoLocationAccuracy(null);
                    setPhotoLocationError('');
                    setCoordinates('');
                  }}
                  className="self-start sm:self-auto px-3 py-1.5 rounded-lg bg-emerald-600/10 hover:bg-emerald-600/25 text-emerald-700 dark:text-emerald-300 font-black cursor-pointer transition-all uppercase tracking-wider text-[10px]"
                >
                  Remove Photo Evidence
                </button>
              </div>
            )}

            {/* Quick Presets for Demo validation */}
            <div className="space-y-2">
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                Or Tap a Demo Evidence Preset:
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {UPLOAD_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    id={`preset-img-${preset.id}`}
                    type="button"
                    onClick={() => {
                      capturePhotoLocationAndAttach(preset.url, preset.category as IssueCategory);
                    }}
                    className={`p-1.5 rounded-xl border text-left transition-all flex items-center gap-2 cursor-pointer ${
                      imageUrl === preset.url
                        ? 'border-teal-600 bg-teal-50/40 dark:border-teal-500 dark:bg-teal-950/20 shadow'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300'
                    }`}
                  >
                    <img
                      src={preset.url}
                      alt={preset.name}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-lg object-cover bg-slate-100"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[9px] font-bold text-slate-800 dark:text-slate-100 truncate">{preset.name}</p>
                      <p className="text-[8px] text-slate-400 truncate">{preset.category}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {coordinates && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-4 bg-teal-500/5 dark:bg-teal-500/10 border border-teal-500/20 rounded-2xl space-y-3"
            >
              <div className="flex justify-between items-start">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-teal-800 dark:text-teal-400">
                    <Building className="w-4 h-4" />
                    <span>Dynamic Jurisdiction Router</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Your photo's captured GPS coordinates route this issue to:
                  </p>
                  <p className="text-xs font-black text-slate-800 dark:text-slate-100">
                    {overrideAuthority || currentRouting.authority}
                  </p>
                  <p className="text-[10px] font-mono text-teal-600 dark:text-teal-400 uppercase font-bold tracking-wider">
                    Bound Limit: {currentRouting.district.toUpperCase()} District boundary
                  </p>
                </div>
              </div>

              {/* Authority Override Dropdown */}
              <div className="space-y-1.5 pt-1.5 border-t border-slate-200/50 dark:border-slate-800/50">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Select Authority Manually (Override Auto-Route)
                </label>
                <div className="relative">
                  <select
                    value={overrideAuthority}
                    onChange={(e) => setOverrideAuthority(e.target.value)}
                    className="w-full text-xs pl-3.5 pr-8 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 focus:outline-none focus:border-teal-500 transition-all text-slate-800 dark:text-slate-200 cursor-pointer appearance-none font-medium"
                  >
                    <option value="">-- Use Geographic Auto-Routing Authority --</option>
                    {ALL_AUTHORITIES.map((auth, idx) => (
                      <option key={idx} value={auth}>
                        {auth}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3.5 top-3 w-4 h-4 text-slate-400 pointer-events-none" />
                </div>
              </div>
            </motion.div>
          )}

          {/* Submit Action Block */}
          <button
            id="citizen-lodge-btn"
            type="submit"
            className="w-full bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs py-3 px-4 rounded-xl shadow-md cursor-pointer transition-all hover:scale-[1.005] active:scale-[0.99]"
          >
            Encrypt & Lodge Anonymous Citizen Grievance
          </button>
        </form>
      </div>

      {/* 3. My Reports Timeline */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-base tracking-tight flex items-center gap-2">
            <span>My Secure Submittals Timeline</span>
            <span className="text-xs bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-mono py-0.5 px-2 rounded-full border border-slate-200 dark:border-slate-800">
              {totalReported} Issues
            </span>
          </h3>
          <p className="text-[10px] text-slate-400">Chronological feed of your secure tokens</p>
        </div>

        {userIssues.length === 0 ? (
          <div className="p-8 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 text-center space-y-2">
            <Calendar className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto animate-pulse" />
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">No grievance submissions found under this token.</p>
            <p className="text-[10px] text-slate-400">Classify an issue above and map coordinates to start tracking.</p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {userIssues.map((issue) => {
              // Set up status badges
              let bgClass = 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800/60 dark:text-slate-400 dark:border-slate-700'; // Reported
              if (issue.status === 'Ongoing') {
                bgClass = 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/20 dark:text-amber-400 dark:border-amber-900/30';
              } else if (issue.status === 'Resolved') {
                bgClass = 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/20 dark:text-teal-400 dark:border-teal-900/30';
              }

              return (
                <motion.div
                  key={issue.issue_id}
                  id={`timeline-card-${issue.issue_id}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row gap-4 justify-between items-start"
                >
                  <div className="flex gap-4 min-w-0 flex-1">
                    {/* Image Evidence Thumbnail */}
                    <img
                      src={issue.image_url}
                      alt={issue.category}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover shrink-0 border border-slate-200 dark:border-slate-800 bg-slate-50"
                    />

                    {/* Content Details */}
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-xs text-slate-850 dark:text-slate-100">{issue.category}</span>
                        <span className="text-[9px] font-mono text-slate-400 dark:text-slate-500">
                          ID: {issue.issue_id.slice(0, 8)}...
                        </span>
                        <span className="text-[9px] bg-slate-100 dark:bg-slate-800 py-0.5 px-2 rounded-full font-semibold text-slate-500">
                          📍 {issue.district_id}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-350 line-clamp-2 leading-relaxed">
                        {issue.description}
                      </p>
                      
                      <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                        Assigned Authority: <span className="text-teal-600 dark:text-teal-400 font-bold">{issue.routed_authority || 'Bhubaneswar Municipal Corporation (BMC)'}</span>
                      </p>

                      <div className="flex items-center gap-3 text-[9px] text-slate-400">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {new Date(issue.timestamp).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </span>
                        <span className="font-mono">Coordinates: {issue.coordinates}</span>
                      </div>
                    </div>
                  </div>

                  {/* Status capsule */}
                  <span className={`px-2.5 py-1 rounded-full border text-[10px] font-bold uppercase tracking-wider self-start sm:self-center shrink-0 ${bgClass}`}>
                    {issue.status}
                  </span>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
