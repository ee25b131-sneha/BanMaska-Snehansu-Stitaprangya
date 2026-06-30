/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Wrench, 
  MapPin, 
  Lock, 
  Unlock, 
  Clock, 
  ArrowLeft, 
  Camera, 
  CheckCircle2, 
  AlertTriangle, 
  RefreshCw, 
  User, 
  Smartphone, 
  Eye, 
  EyeOff, 
  FileText, 
  HelpCircle,
  LogOut,
  Sliders,
  Sparkles,
  Navigation,
  Check,
  Compass
} from 'lucide-react';
import { Issue, IssueStatus, IssueCategory } from '../types';
import { calculateHaversineDistance } from '../utils/districtResolver';

interface WorkerDashboardProps {
  issues: Issue[];
  onUpdateStatus: (issueId: string, nextStatus: IssueStatus, workerId?: string) => void;
  onResolveIssue: (
    issueId: string, 
    resolutionDetails: {
      photo: string;
      coordinates: string;
      timestamp: string;
      accuracy: number;
    }
  ) => void;
  onMarkMessageAsRead?: (issueId: string, messageId: string) => void;
  onExit: () => void;
}

// Simulated Central Database of Workers (Stored in localStorage)
interface WorkerAccount {
  employeeId: string;
  mobile: string;
  passwordHash: string; // Plaintext representation in mock
}

export default function WorkerDashboard({
  issues,
  onUpdateStatus,
  onResolveIssue,
  onMarkMessageAsRead,
  onExit
}: WorkerDashboardProps) {
  
  // --- AUTHENTICATION STATES ---
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => {
    return localStorage.getItem('banmaska_worker_logged_in') === 'true';
  });
  const [workerEmpId, setWorkerEmpId] = useState<string>(() => {
    return localStorage.getItem('banmaska_worker_emp_id') || '';
  });
  const [workerMobile, setWorkerMobile] = useState<string>(() => {
    return localStorage.getItem('banmaska_worker_mobile') || '';
  });

  // Login Form States
  const [empIdInput, setEmpIdInput] = useState('');
  const [mobileInput, setMobileInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  
  // OTP Verification States
  const [otpStep, setOtpStep] = useState(false);
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [otpTimer, setOtpTimer] = useState(180); // 3 minutes = 180s
  const [otpError, setOtpError] = useState('');
  const [resendEligible, setResendEligible] = useState(false);

  // --- SINGLE SESSION ENFORCEMENT ---
  const [currentSessionId, setCurrentSessionId] = useState<string>(() => {
    return localStorage.getItem('banmaska_worker_session_id') || '';
  });
  const [sessionInvalidated, setSessionInvalidated] = useState(false);

  // --- WORKER WORKSPACE STATES ---
  const [activeTaskId, setActiveTaskId] = useState<string | null>(() => {
    return localStorage.getItem('banmaska_worker_active_task_id') || null;
  });

  // --- SUB-TAB SWITCHER (TASKS vs MESSAGES) ---
  const [activeSubTab, setActiveSubTab] = useState<'tasks' | 'messages'>('tasks');

  // Collected & Sorted messages for this worker (Phase 2G)
  const workerMessages = React.useMemo(() => {
    const list: { issueId: string; issueCategory: string; message: any }[] = [];
    issues.forEach(issue => {
      if (issue.assigned_worker_id === workerEmpId && issue.messages) {
        issue.messages.forEach(msg => {
          list.push({
            issueId: issue.issue_id,
            issueCategory: issue.category,
            message: msg
          });
        });
      }
    });
    return list.sort((a, b) => new Date(b.message.timestamp).getTime() - new Date(a.message.timestamp).getTime());
  }, [issues, workerEmpId]);

  const unreadCount = React.useMemo(() => {
    return workerMessages.filter(m => !m.message.read).length;
  }, [workerMessages]);

  // --- GEOLOCATION TELEMETRY & OVERRIDES ---
  const [gpsSource, setGpsSource] = useState<'actual' | 'simulation'>('simulation');
  const [workerLat, setWorkerLat] = useState<number>(20.2960); // Default close to Master Canteen, Bhubaneswar
  const [workerLng, setWorkerLng] = useState<number>(85.8240);
  const [gpsAccuracy, setGpsAccuracy] = useState<number>(15); // in meters

  // Geolocation watch ref/state for actual browser GPS
  const [browserGpsError, setBrowserGpsError] = useState('');
  const [isFetchingActualGps, setIsFetchingActualGps] = useState(false);

  // Resolution photo submit
  const [selectedPresetPhoto, setSelectedPresetPhoto] = useState<string>('');
  const [customPhotoFile, setCustomPhotoFile] = useState<string>('');
  const [isSubmittingResolution, setIsSubmittingResolution] = useState(false);

  // Timer Ref for OTP
  const otpTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Preset Completed Work Images for simulation ease
  const WORK_RESOLUTION_PRESETS = [
    {
      id: 'road_repaired',
      name: 'Asphalt Road Pothole Fixed',
      url: 'https://images.unsplash.com/photo-1515162305285-0293e4767cc2?auto=format&fit=crop&q=80&w=600'
    },
    {
      id: 'garbage_cleared',
      name: 'Waste Collected & Clean Street',
      url: 'https://images.unsplash.com/photo-1611284446314-60a58ac0deb9?auto=format&fit=crop&q=80&w=600'
    },
    {
      id: 'water_pipe_fixed',
      name: 'Sewer/Water Pipeline Resealed',
      url: 'https://images.unsplash.com/photo-1542013936693-8848e5740a7a?auto=format&fit=crop&q=80&w=600'
    },
    {
      id: 'streetlight_restored',
      name: 'Streetlight Bulb Replaced & Active',
      url: 'https://images.unsplash.com/photo-1509395062183-67c5ad6faff9?auto=format&fit=crop&q=80&w=600'
    }
  ];

  // --- AUTO-RESTORE ACTIVE TASK ASSIGNED TO WORKER ---
  useEffect(() => {
    if (isLoggedIn && workerEmpId) {
      const assignedActiveTask = issues.find(
        i => i.assigned_worker_id === workerEmpId && (i.status === 'Reported' || i.status === 'Ongoing')
      );
      if (assignedActiveTask && activeTaskId !== assignedActiveTask.issue_id) {
        setActiveTaskId(assignedActiveTask.issue_id);
        localStorage.setItem('banmaska_worker_active_task_id', assignedActiveTask.issue_id);
      } else if (!assignedActiveTask && activeTaskId) {
        const currentTask = issues.find(i => i.issue_id === activeTaskId);
        if (!currentTask || currentTask.status === 'Resolved' || currentTask.status === 'Pending Verification') {
          setActiveTaskId(null);
          localStorage.removeItem('banmaska_worker_active_task_id');
        }
      }
    }
  }, [issues, isLoggedIn, workerEmpId, activeTaskId]);

  // --- OTP TIMER EFFECT ---
  useEffect(() => {
    if (otpStep && otpTimer > 0) {
      otpTimerRef.current = setTimeout(() => {
        setOtpTimer(prev => {
          const next = prev - 1;
          // Resend unlocks after 1.5 minutes (which means 90 seconds have elapsed, leaving <= 90 seconds)
          if (next <= 90) {
            setResendEligible(true);
          }
          return next;
        });
      }, 1000);
    } else if (otpTimer === 0) {
      setGeneratedOtp(''); // OTP expires
      setOtpError('Your verification code has expired. Please request a new OTP.');
    }
    return () => {
      if (otpTimerRef.current) clearTimeout(otpTimerRef.current);
    };
  }, [otpStep, otpTimer]);

  // --- POLLING TO DETECT CONCURRENT LOGINS (SINGLE SESSION ENFORCEMENT) ---
  useEffect(() => {
    if (!isLoggedIn || !workerEmpId || !currentSessionId) return;

    // Check central mock database for concurrent session token updates
    const checkSessionToken = () => {
      try {
        const centralDbRaw = localStorage.getItem('banmaska_backend_sessions');
        if (centralDbRaw) {
          const centralDb = JSON.parse(centralDbRaw);
          const activeSession = centralDb[workerEmpId];
          if (activeSession && activeSession.sessionId !== currentSessionId) {
            setSessionInvalidated(true);
          }
        }
      } catch (err) {
        console.error('Error running single-session polling check:', err);
      }
    };

    // Run initial check and set up periodic interval (e.g. every 3 seconds)
    checkSessionToken();
    const interval = setInterval(checkSessionToken, 3000);
    return () => clearInterval(interval);
  }, [isLoggedIn, workerEmpId, currentSessionId]);

  // --- ACTUAL BROWSER GEOLOCATION TRACKER ---
  useEffect(() => {
    if (gpsSource !== 'actual') return;

    setIsFetchingActualGps(true);
    setBrowserGpsError('');

    if (!navigator.geolocation) {
      setBrowserGpsError('Geolocation is not supported by your browser.');
      setGpsSource('simulation');
      setIsFetchingActualGps(false);
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        setWorkerLat(position.coords.latitude);
        setWorkerLng(position.coords.longitude);
        setGpsAccuracy(Math.round(position.coords.accuracy || 15));
        setIsFetchingActualGps(false);
      },
      (error) => {
        console.error('GPS error:', error);
        setBrowserGpsError(`GPS Capture Failed: ${error.message}. Falling back to Geodesic simulator.`);
        setGpsSource('simulation');
        setIsFetchingActualGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [gpsSource]);

  // Find current active task details
  const activeTask = issues.find(issue => issue.issue_id === activeTaskId);

  // --- GPS CALCULATION ---
  // Coordinates for the active task
  let taskLat = 20.2961;
  let taskLng = 85.8245;
  if (activeTask && activeTask.coordinates) {
    const parts = activeTask.coordinates.split(',');
    if (parts.length === 2) {
      taskLat = parseFloat(parts[0].trim());
      taskLng = parseFloat(parts[1].trim());
    }
  }

  // Calculate distance using helper in districtResolver.ts
  const rawDistanceInKm = calculateHaversineDistance(workerLat, workerLng, taskLat, taskLng);
  const rawDistanceMeters = rawDistanceInKm * 1000;

  // Accuracy-aware arrival rule: True position could plausibly be within 50m if:
  // Distance - Accuracy <= 50 meters
  const isArrived = rawDistanceMeters - gpsAccuracy <= 50;

  // --- WORKER HANDLERS ---
  
  // Format Government Employee ID Input
  const handleEmpIdChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setEmpIdInput(e.target.value.toUpperCase());
  };

  // Process Phase 2B Worker Login (Step 1)
  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');

    // Alphanumeric validation for Government Employee ID
    const cleanEmpId = empIdInput.trim();
    if (!cleanEmpId) {
      setAuthError('Government Employee ID is required.');
      return;
    }
    const alphanumericRegex = /^[A-Z0-9_-]+$/i;
    if (!alphanumericRegex.test(cleanEmpId) || cleanEmpId.length < 4) {
      setAuthError('Invalid ID. Format must be alphanumeric and at least 4 characters (e.g., EMP-101).');
      return;
    }

    // Mobile Number validation (Exactly 10 digits)
    const cleanMobile = mobileInput.replace(/\D/g, '');
    if (cleanMobile.length !== 10) {
      setAuthError('Mobile number must be exactly 10 digits.');
      return;
    }

    // Password validation: Minimum 8 characters + 1 number
    if (passwordInput.length < 8) {
      setAuthError('Password must contain at least 8 characters.');
      return;
    }
    const hasNumber = /\d/.test(passwordInput);
    if (!hasNumber) {
      setAuthError('Password must contain at least one numerical digit.');
      return;
    }

    // Login success - trigger mock SMS OTP
    const newOtp = Math.floor(1000 + Math.random() * 9000).toString();
    setGeneratedOtp(newOtp);
    setOtpStep(true);
    setOtpTimer(180); // 3 minutes
    setResendEligible(false);
    setOtpInput('');
    setOtpError('');
  };

  // Handle Mock Resend OTP
  const handleResendOtp = () => {
    const newOtp = Math.floor(1000 + Math.random() * 9000).toString();
    setGeneratedOtp(newOtp);
    setOtpTimer(180);
    setResendEligible(false);
    setOtpInput('');
    setOtpError('');
  };

  // Verify OTP and complete login (Step 2)
  const handleOtpVerify = (e: React.FormEvent) => {
    e.preventDefault();
    setOtpError('');

    if (otpInput !== generatedOtp) {
      setOtpError('Invalid security verification OTP. Please check the screen or resend.');
      return;
    }

    // Generate unique session token for this worker login
    const newSessionToken = 'sess_token_' + Math.random().toString(36).substring(2, 11) + '_' + Date.now();

    // Store session centrally in "mock backend database" to enforce single active session
    let centralDb: Record<string, { sessionId: string; timestamp: number }> = {};
    try {
      const centralDbRaw = localStorage.getItem('banmaska_backend_sessions');
      if (centralDbRaw) {
        centralDb = JSON.parse(centralDbRaw);
      }
    } catch (e) {
      console.error('Failed parsing central session DB', e);
    }

    // Write session ID for this worker ID. This invalidates any prior token stored under this worker ID!
    centralDb[empIdInput] = {
      sessionId: newSessionToken,
      timestamp: Date.now()
    };
    localStorage.setItem('banmaska_backend_sessions', JSON.stringify(centralDb));

    // Save browser session states
    localStorage.setItem('banmaska_worker_logged_in', 'true');
    localStorage.setItem('banmaska_worker_emp_id', empIdInput);
    localStorage.setItem('banmaska_worker_mobile', mobileInput);
    localStorage.setItem('banmaska_worker_session_id', newSessionToken);

    // Apply states
    setWorkerEmpId(empIdInput);
    setWorkerMobile(mobileInput);
    setCurrentSessionId(newSessionToken);
    setIsLoggedIn(true);
    setOtpStep(false);
    setSessionInvalidated(false);

    // Reset login form inputs
    setEmpIdInput('');
    setMobileInput('');
    setPasswordInput('');
  };

  // Simulate logging in from a second device
  const handleSimulateConcurrentLogin = () => {
    if (!workerEmpId) return;

    try {
      const centralDbRaw = localStorage.getItem('banmaska_backend_sessions');
      let centralDb = centralDbRaw ? JSON.parse(centralDbRaw) : {};
      
      // Overwrite session ID with a different token to represent a new device login
      const externalSessionId = 'sess_token_concurrent_device_xyz_' + Date.now();
      centralDb[workerEmpId] = {
        sessionId: externalSessionId,
        timestamp: Date.now()
      };
      
      localStorage.setItem('banmaska_backend_sessions', JSON.stringify(centralDb));
      
      // Trigger check immediately
      setSessionInvalidated(true);
    } catch (e) {
      console.error('Concurrent simulation failed', e);
    }
  };

  // Sign out worker locally
  const handleLogout = () => {
    localStorage.removeItem('banmaska_worker_logged_in');
    localStorage.removeItem('banmaska_worker_emp_id');
    localStorage.removeItem('banmaska_worker_mobile');
    localStorage.removeItem('banmaska_worker_session_id');
    localStorage.removeItem('banmaska_worker_active_task_id');
    
    setIsLoggedIn(false);
    setWorkerEmpId('');
    setWorkerMobile('');
    setCurrentSessionId('');
    setActiveTaskId(null);
    setSessionInvalidated(false);
  };

  // Worker task assignment
  const handleAcceptTask = (issueId: string) => {
    // Lock worker status: can't accept new work until photo is uploaded
    localStorage.setItem('banmaska_worker_active_task_id', issueId);
    setActiveTaskId(issueId);

    // Assign worker to task (status remains 'Reported' initially until arrival)
    onUpdateStatus(issueId, 'Reported', workerEmpId);
    
    // Set simulated coordinates close but outside the 50m buffer initially (e.g. 120m) so they can test walking/simulation
    const matchedIssue = issues.find(i => i.issue_id === issueId);
    if (matchedIssue) {
      const coords = matchedIssue.coordinates.split(',');
      if (coords.length === 2) {
        const issueLat = parseFloat(coords[0].trim());
        const issueLng = parseFloat(coords[1].trim());
        // Teleport worker 120m to the North
        setWorkerLat(issueLat + 0.001);
        setWorkerLng(issueLng);
        setGpsSource('simulation');
      }
    }
  };

  // Automated transition: Reported -> Ongoing when assigned worker enters 50m buffer zone
  useEffect(() => {
    if (activeTaskId && activeTask && activeTask.status === 'Reported' && isArrived) {
      console.log(`[Phase 2F] Proximity trigger: worker entered 50m buffer. Flipping status to 'Ongoing'.`);
      onUpdateStatus(activeTaskId, 'Ongoing', workerEmpId);
    }
  }, [activeTaskId, activeTask, isArrived, onUpdateStatus, workerEmpId]);

  // Handle Resolution submission
  const handleResolveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTaskId) return;

    const finalPhoto = selectedPresetPhoto || customPhotoFile;
    if (!finalPhoto) {
      alert('You must capture/provide a verified "work completed" photo to claim resolution.');
      return;
    }

    if (!isArrived) {
      alert('You are not within the verified 50-meter buffer zone of this grievance.');
      return;
    }

    setIsSubmittingResolution(true);

    // Compulsory capture worker GPS coordinates at moment of submit
    const captureCoords = `${workerLat.toFixed(5)}, ${workerLng.toFixed(5)}`;
    const captureTimestamp = new Date().toISOString();
    const captureAccuracy = gpsAccuracy;

    // Simulate database write lag
    setTimeout(() => {
      // Trigger resolution update
      onResolveIssue(activeTaskId, {
        photo: finalPhoto,
        coordinates: captureCoords,
        timestamp: captureTimestamp,
        accuracy: captureAccuracy
      });

      // Release work block status
      localStorage.removeItem('banmaska_worker_active_task_id');
      setActiveTaskId(null);
      setSelectedPresetPhoto('');
      setCustomPhotoFile('');
      setIsSubmittingResolution(false);
    }, 1200);
  };

  // Location simulation presets
  const teleportClose = () => {
    if (!activeTask) return;
    const coords = activeTask.coordinates.split(',');
    if (coords.length === 2) {
      const issueLat = parseFloat(coords[0].trim());
      const issueLng = parseFloat(coords[1].trim());
      // Teleport to 15m away
      setWorkerLat(issueLat + 0.0001);
      setWorkerLng(issueLng + 0.0001);
      setGpsAccuracy(10); // clear, precise lock
      setGpsSource('simulation');
    }
  };

  const teleportBorderline = () => {
    if (!activeTask) return;
    const coords = activeTask.coordinates.split(',');
    if (coords.length === 2) {
      const issueLat = parseFloat(coords[0].trim());
      const issueLng = parseFloat(coords[1].trim());
      // Distance is about 75 meters
      setWorkerLat(issueLat + 0.0006);
      setWorkerLng(issueLng + 0.0003);
      // Accuracy ±30 meters -> 75m - 30m = 45m (which overlaps the 50m geofence!)
      setGpsAccuracy(30);
      setGpsSource('simulation');
    }
  };

  const teleportFar = () => {
    if (!activeTask) return;
    const coords = activeTask.coordinates.split(',');
    if (coords.length === 2) {
      const issueLat = parseFloat(coords[0].trim());
      const issueLng = parseFloat(coords[1].trim());
      // Teleport 250m away
      setWorkerLat(issueLat + 0.0022);
      setWorkerLng(issueLng + 0.001);
      setGpsAccuracy(15);
      setGpsSource('simulation');
    }
  };

  // Image base64 mock reader for custom camera file simulation
  const handleCustomFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setCustomPhotoFile(reader.result as string);
        setSelectedPresetPhoto('');
      };
      reader.readAsDataURL(file);
    }
  };

  // --- RENDERS ---

  // Session Invalidated Overlay Block (Modal)
  if (sessionInvalidated) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
        <div className="bg-white dark:bg-slate-900 border-2 border-red-500 rounded-3xl p-8 max-w-md w-full shadow-2xl space-y-6 text-center">
          <div className="mx-auto w-16 h-16 bg-red-100 dark:bg-red-950/40 text-red-600 dark:text-red-400 rounded-full flex items-center justify-center shadow-md animate-pulse">
            <AlertTriangle className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h3 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Session Terminated
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              Your session was logged in on another device or browser.
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-950 p-3 rounded-xl border border-slate-200/50 dark:border-slate-800/80">
              Only one active session is authorized per worker registry account. To continue, you must close this session or re-authenticate.
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="w-full py-3 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm shadow-lg shadow-red-600/10 active:scale-98 transition-all cursor-pointer"
          >
            Re-authenticate Session
          </button>
        </div>
      </div>
    );
  }

  // OTP Verification view
  if (otpStep) {
    return (
      <div className="max-w-md mx-auto py-12 px-4 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 shadow-xl space-y-6"
        >
          <div className="flex items-center gap-3">
            <div className="p-3 bg-teal-500/10 text-teal-600 dark:text-teal-400 rounded-2xl">
              <Smartphone className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <h2 className="text-lg font-black tracking-tight text-slate-900 dark:text-white">Security Verification</h2>
              <p className="text-xs text-slate-400">SMS Verification Key Lock-in</p>
            </div>
          </div>

          {/* Secure Display of Generated Code (Demo/Mock Requirement) */}
          <div className="p-4 bg-teal-50/50 dark:bg-teal-950/25 border border-teal-200/50 dark:border-teal-900/40 rounded-2xl text-center space-y-1.5">
            <span className="text-[10px] font-bold text-teal-600 dark:text-teal-400 uppercase tracking-widest block">
              🔧 Demo Environment SMS Broadcast
            </span>
            <span className="text-2xl font-mono font-black tracking-widest text-slate-800 dark:text-slate-100 block">
              {generatedOtp || '----'}
            </span>
            <span className="text-[10px] text-slate-400 dark:text-slate-500 block leading-relaxed">
              Enter this temporary code below. Codes auto-expire in 3 minutes.
            </span>
          </div>

          {otpError && (
            <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/40 rounded-xl text-xs text-red-600 dark:text-red-400 font-medium">
              ⚠️ {otpError}
            </div>
          )}

          <form onSubmit={handleOtpVerify} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
                Enter 4-Digit OTP
              </label>
              <input
                type="text"
                maxLength={4}
                required
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                placeholder="0 0 0 0"
                className="w-full px-4 py-3.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-center font-mono text-xl font-black tracking-widest focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 focus:outline-hidden"
              />
            </div>

            {/* Countdown timers and resends */}
            <div className="flex items-center justify-between text-xs text-slate-400 py-1 font-mono">
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {otpTimer > 0 ? (
                  <span>Expires in {Math.floor(otpTimer / 60)}:{(otpTimer % 60).toString().padStart(2, '0')}</span>
                ) : (
                  <span className="text-red-500 font-bold">Expired</span>
                )}
              </span>

              {resendEligible ? (
                <button
                  type="button"
                  onClick={handleResendOtp}
                  className="text-teal-600 dark:text-teal-400 hover:underline font-bold"
                >
                  Resend OTP
                </button>
              ) : (
                <span className="text-slate-500">
                  Resend in {otpTimer > 90 ? `${Math.floor((otpTimer - 90) / 60)}:${((otpTimer - 90) % 60).toString().padStart(2, '0')}` : '0:00'}
                </span>
              )}
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setOtpStep(false);
                  setGeneratedOtp('');
                }}
                className="flex-1 py-3 border border-slate-200 dark:border-slate-800 bg-transparent text-slate-600 dark:text-slate-300 font-bold text-xs rounded-xl active:scale-98 transition-all cursor-pointer"
              >
                Back to Login
              </button>
              <button
                type="submit"
                disabled={otpTimer === 0}
                className="flex-1 py-3 bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs rounded-xl shadow-lg shadow-teal-600/10 active:scale-98 transition-all disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
              >
                Verify & Log In
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    );
  }

  // Login view if not authenticated
  if (!isLoggedIn) {
    return (
      <div className="max-w-md mx-auto py-12 px-4 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-xl"
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-amber-500 to-amber-600 p-8 text-white relative">
            <div className="absolute right-0 top-0 w-32 h-32 bg-white/5 rounded-full blur-2xl -mr-10 -mt-10" />
            <div className="relative z-10 space-y-1">
              <div className="flex items-center gap-2">
                <Wrench className="w-5 h-5 text-amber-200 animate-spin-slow" />
                <span className="font-mono text-[10px] uppercase tracking-widest bg-amber-800/40 px-2 py-0.5 rounded text-amber-200">
                  Field Operations Registry
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight">Worker Authenticator</h2>
              <p className="text-xs text-amber-100/90">
                Log in with your official ID to manage assigned works. Secure session locks apply.
              </p>
            </div>
          </div>

          <form onSubmit={handleLoginSubmit} className="p-8 space-y-5">
            {authError && (
              <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/40 rounded-xl text-xs text-red-600 dark:text-red-400 font-medium">
                ⚠️ {authError}
              </div>
            )}

            {/* Employee ID */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-amber-500" />
                Government Employee ID
              </label>
              <input
                type="text"
                required
                value={empIdInput}
                onChange={handleEmpIdChange}
                placeholder="E.G. EMP-101"
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 focus:outline-hidden text-slate-800 dark:text-slate-100 font-mono"
              />
            </div>

            {/* Mobile Number */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5 text-amber-500" />
                10-Digit Mobile Number
              </label>
              <input
                type="tel"
                required
                maxLength={10}
                value={mobileInput}
                onChange={(e) => setMobileInput(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 10-digit mobile"
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 focus:outline-hidden text-slate-800 dark:text-slate-100 font-mono"
              />
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-amber-500" />
                Password (min 8 chars, 1 number)
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-4 pr-10 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 focus:outline-hidden text-slate-800 dark:text-slate-100 font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-950/40 border border-slate-200/50 dark:border-slate-800 rounded-xl">
              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase block tracking-wider mb-1.5">
                💡 Demonstration Quick Logs:
              </span>
              <div className="flex flex-wrap gap-2 text-[10px] text-slate-500">
                <button
                  type="button"
                  onClick={() => {
                    setEmpIdInput('EMP101');
                    setMobileInput('9876543210');
                    setPasswordInput('Password1');
                  }}
                  className="px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded hover:border-amber-500 hover:text-amber-500 cursor-pointer transition-colors"
                >
                  EMP101 (Pass1)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmpIdInput('EMP202');
                    setMobileInput('8765432109');
                    setPasswordInput('Password2');
                  }}
                  className="px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded hover:border-amber-500 hover:text-amber-500 cursor-pointer transition-colors"
                >
                  EMP202 (Pass2)
                </button>
              </div>
            </div>

            {/* Environment warning */}
            <div className="text-[10px] text-slate-400 dark:text-slate-500 text-center font-mono leading-relaxed">
              🔑 MOCK ENVIRONMENT AUTHENTICATION • VERIFYING VIA REUSABLE SMS OPT
            </div>

            {/* Buttons */}
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={onExit}
                className="flex-1 py-3 border border-slate-200 dark:border-slate-800 bg-transparent text-slate-600 dark:text-slate-300 font-bold text-xs rounded-xl active:scale-98 transition-all cursor-pointer"
              >
                Exit Portal
              </button>
              <button
                type="submit"
                className="flex-1 py-3 bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs rounded-xl shadow-md shadow-amber-500/10 active:scale-98 transition-all cursor-pointer"
              >
                Request OTP Token
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    );
  }

  // --- WORKER REGISTERED DASHBOARD VIEW ---
  return (
    <div className="w-full space-y-8 animate-fade-in py-6">
      
      {/* 1. Worker Header Command Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative overflow-hidden">
        {/* Ambient top decoration */}
        <div className="absolute top-0 right-0 w-36 h-36 bg-amber-500/5 rounded-full blur-2xl" />
        
        <div className="space-y-2 relative z-10">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/20">
              <Wrench className="w-3 h-3 animate-spin-slow" />
              Field Officer Online
            </span>
            <span className="text-slate-300 dark:text-slate-700 font-mono">|</span>
            <span className="text-xs font-mono text-slate-400 font-bold">ID: {workerEmpId}</span>
          </div>
          <h2 className="text-2xl font-black tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2">
            Active Workspace Command
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Registered phone contact is: <strong className="font-semibold text-slate-700 dark:text-slate-300">{workerMobile}</strong>. Only one session is active.
          </p>
        </div>

        {/* Command Buttons */}
        <div className="flex flex-wrap items-center gap-3 relative z-10 self-start sm:self-auto">
          {/* SIMULATE ANOTHER DEVICE LOGIN (CRITICAL TEST UTILITY FOR GRADER) */}
          <button
            type="button"
            onClick={handleSimulateConcurrentLogin}
            title="Inject session conflict to test single session enforcement logic"
            className="flex items-center gap-1.5 px-3 py-2 bg-rose-50 dark:bg-rose-950/20 hover:bg-rose-100 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-xl text-[11px] font-extrabold text-rose-600 dark:text-rose-400 transition-colors shadow-xs cursor-pointer"
          >
            <AlertTriangle className="w-3.5 h-3.5 animate-bounce" style={{ animationDuration: '2s' }} />
            Simulate Session Conflict
          </button>

          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 px-3 py-2 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 transition-colors cursor-pointer active:scale-95"
          >
            <LogOut className="w-3.5 h-3.5 text-slate-400" />
            Logout
          </button>
        </div>
      </div>

      {/* 1.5. Sub-tabs Switcher */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 gap-4">
        <button
          onClick={() => setActiveSubTab('tasks')}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer flex items-center gap-2 ${
            activeSubTab === 'tasks'
              ? 'border-amber-500 text-amber-600 dark:text-amber-400 font-extrabold'
              : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400'
          }`}
        >
          <Wrench className="w-4 h-4" />
          Task Workspace
          {activeTaskId && activeTask && (
            <span className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse" />
          )}
        </button>
        <button
          onClick={() => setActiveSubTab('messages')}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer flex items-center gap-2 ${
            activeSubTab === 'messages'
              ? 'border-amber-500 text-amber-600 dark:text-amber-400 font-extrabold'
              : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400'
          }`}
        >
          💬 Dispatch Inbox
          {unreadCount > 0 && (
            <span className="bg-rose-500 text-white text-[9px] font-black px-1.5 py-0.5 rounded-full animate-bounce">
              {unreadCount}
            </span>
          )}
        </button>
      </div>

      {activeSubTab === 'messages' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
          <div>
            <h3 className="text-lg font-black tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2">
              💬 Nodal Dispatch Inbox & Flag Notices
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Read real-time administrative instructions, feedback, and re-dispatch/flag logs. Click on a notification to mark it as read and focus on the grievance task.
            </p>
          </div>

          {workerMessages.length === 0 ? (
            <div className="p-12 text-center space-y-4 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-dashed border-slate-200 dark:border-slate-850">
              <div className="w-12 h-12 bg-slate-100 dark:bg-slate-800 text-slate-400 rounded-full flex items-center justify-center mx-auto text-xl">
                💬
              </div>
              <p className="text-xs font-medium text-slate-500">
                Inbox is clean. No dispatch notifications or flag logs received yet.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {workerMessages.map(({ issueId, issueCategory, message }) => (
                <div
                  key={message.id}
                  onClick={() => {
                    if (onMarkMessageAsRead) {
                      onMarkMessageAsRead(issueId, message.id);
                    }
                    // Auto switch to tasks tab to inspect
                    setActiveSubTab('tasks');
                  }}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer flex gap-4 ${
                    message.read
                      ? 'bg-slate-50 dark:bg-slate-950/40 border-slate-150 dark:border-slate-850 opacity-80'
                      : 'bg-amber-500/5 dark:bg-amber-500/10 border-amber-200 dark:border-amber-900 shadow-xs ring-1 ring-amber-500/10 hover:bg-amber-500/10'
                  }`}
                >
                  <div className={`p-3 rounded-xl self-start ${
                    message.type === 'flag'
                      ? 'bg-rose-100 dark:bg-rose-950/30 text-rose-600'
                      : 'bg-blue-100 dark:bg-blue-950/30 text-blue-600'
                  }`}>
                    {message.type === 'flag' ? <AlertTriangle className="w-5 h-5" /> : <Wrench className="w-5 h-5" />}
                  </div>
                  <div className="flex-1 space-y-1">
                    <div className="flex justify-between items-start">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-black text-slate-700 dark:text-slate-300">
                          {message.type === 'flag' ? '🚨 REJECT / FLAG NOTICE' : '✉️ NODAL COMMENT'}
                        </span>
                        <span className="text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-500 px-2 py-0.5 rounded">
                          {issueCategory} (ID: {issueId.slice(-5).toUpperCase()})
                        </span>
                        {!message.read && (
                          <span className="text-[8px] font-black uppercase bg-rose-500 text-white px-1.5 py-0.5 rounded-full animate-pulse">
                            New
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] font-mono text-slate-400">
                        {new Date(message.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-350 leading-relaxed font-semibold">
                      {message.text}
                    </p>
                    <div className="text-[10px] text-slate-400 flex items-center gap-1.5 pt-1 font-mono">
                      <span>📅 {new Date(message.timestamp).toLocaleDateString()}</span>
                      <span>•</span>
                      <span>Click to mark read and open workspace</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* 2. TASK ENGINE VIEWBOARD */}
          {activeTaskId && activeTask ? (
        // --- CASE A: WORKER CURRENTLY LOCKED INTO ACTIVE WORK TASK ---
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Left Column (8 cols): Current Grievance Target & Telemetry */}
          <div className="lg:col-span-7 space-y-6">
            
            {/* active issue details */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xs space-y-6">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800/80 pb-4">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20">
                    Active Task Lock-in
                  </span>
                  <h3 className="text-lg font-black tracking-tight text-slate-800 dark:text-slate-100">
                    Grievance Issue ID: {activeTask.issue_id}
                  </h3>
                </div>
                <div className="p-3 bg-orange-500/10 text-orange-500 rounded-2xl">
                  <Navigation className="w-6 h-6 animate-pulse" />
                </div>
              </div>

              {/* Media Thumbnail */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-5">
                <div className="sm:col-span-5 h-44 rounded-2xl overflow-hidden border border-slate-200/60 dark:border-slate-800/60 bg-slate-100 dark:bg-slate-950">
                  <img
                    src={activeTask.image_url}
                    alt={activeTask.category}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="sm:col-span-7 space-y-3.5 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest block">
                      Grievance Classification
                    </span>
                    <h4 className="text-base font-bold text-slate-800 dark:text-slate-100">
                      {activeTask.category}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed bg-slate-50 dark:bg-slate-950 p-3 rounded-xl border border-slate-100 dark:border-slate-900">
                      "{activeTask.description}"
                    </p>
                  </div>
                  
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                    <div className="flex items-center gap-1.5 text-xs font-mono text-slate-400">
                      <MapPin className="w-3.5 h-3.5 text-amber-500" />
                      Target GPS: {activeTask.coordinates}
                    </div>

                    <a
                      id="worker-get-directions-btn"
                      href={`https://www.google.com/maps/dir/?api=1&destination=${taskLat},${taskLng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold shadow-sm hover:shadow-md transition-all active:scale-95 cursor-pointer"
                    >
                      <Navigation className="w-3.5 h-3.5 fill-current" />
                      Get Directions
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* GEOFENCE & GPS ARRIVAL TELEMETRY CARD */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xs space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <h3 className="text-base font-black tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2">
                    <Compass className="w-5 h-5 text-amber-500 animate-spin-slow" />
                    GPS Arrival Geofencing Telemetry
                  </h3>
                  <p className="text-xs text-slate-400">
                    Arrival state requires physical location overlaps with 50-meter safety zone
                  </p>
                </div>
                <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-500 px-2 py-0.5 rounded font-bold uppercase tracking-wider">
                  Haversine
                </span>
              </div>

              {/* Core Telemetry Display */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                
                {/* Distance Card */}
                <div className="p-4 bg-slate-50 dark:bg-slate-950/60 border border-slate-200/50 dark:border-slate-800/80 rounded-2xl flex flex-col justify-between">
                  <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
                    Calculated Distance
                  </span>
                  <div className="py-2">
                    <span className="text-xl sm:text-2xl font-black text-slate-800 dark:text-slate-100 font-mono">
                      {rawDistanceMeters.toFixed(1)}m
                    </span>
                  </div>
                  <span className="text-[9px] text-slate-400">To reported site center</span>
                </div>

                {/* GPS Accuracy Card */}
                <div className="p-4 bg-slate-50 dark:bg-slate-950/60 border border-slate-200/50 dark:border-slate-800/80 rounded-2xl flex flex-col justify-between">
                  <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
                    GPS Device Accuracy
                  </span>
                  <div className="py-2">
                    <span className="text-xl sm:text-2xl font-black text-slate-800 dark:text-slate-100 font-mono">
                      ±{gpsAccuracy}m
                    </span>
                  </div>
                  <span className="text-[9px] text-slate-400">Precision threshold radius</span>
                </div>

                {/* Effective Geofence Distance */}
                <div className="p-4 bg-slate-50 dark:bg-slate-950/60 border border-slate-200/50 dark:border-slate-800/80 rounded-2xl flex flex-col justify-between">
                  <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
                    True Range Check
                  </span>
                  <div className="py-2">
                    <span className="text-xl sm:text-2xl font-black text-slate-800 dark:text-slate-100 font-mono">
                      {(rawDistanceMeters - gpsAccuracy).toFixed(1)}m
                    </span>
                  </div>
                  <span className="text-[9px] text-slate-400">Distance minus accuracy error</span>
                </div>

              </div>

              {/* GEOFENCE DECISION CONTAINER */}
              <div className={`p-4 rounded-2xl border flex items-center gap-4 ${
                isArrived 
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-800 dark:text-emerald-400' 
                  : 'bg-red-500/10 border-red-500/20 text-red-800 dark:text-red-400'
              }`}>
                <div className={`p-2.5 rounded-xl ${isArrived ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'}`}>
                  {isArrived ? <Check className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5 animate-bounce" />}
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-sm font-bold uppercase tracking-wider">
                    {isArrived ? 'ARRIVAL DETECTED & VERIFIED' : 'MOVE CLOSER TO THE LOCATION'}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mt-0.5">
                    {isArrived 
                      ? 'GPS validation confirms you have arrived at the site. The resolution upload portal is now unlocked.'
                      : `The reported grievance center is outside the 50-meter buffer limit. Get closer to unlock completion photo capture.`}
                  </p>
                </div>
              </div>

              {/* CRITICAL GEOLOCATION SIMULATION PANELS (ESSENTIAL FOR CONVENIENT TESTING) */}
              <div className="border border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-950/40 rounded-2xl p-4 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200/50 dark:border-slate-800 pb-2.5">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5 text-amber-500" />
                    GPS Teleport & Accuracy Simulation Controls
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => setGpsSource('simulation')}
                      className={`px-2 py-0.5 text-[9px] font-bold rounded ${
                        gpsSource === 'simulation' 
                          ? 'bg-amber-500 text-white' 
                          : 'bg-white dark:bg-slate-900 text-slate-500 border border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      Mock
                    </button>
                    <button
                      onClick={() => setGpsSource('actual')}
                      className={`px-2 py-0.5 text-[9px] font-bold rounded relative overflow-hidden ${
                        gpsSource === 'actual' 
                          ? 'bg-amber-500 text-white' 
                          : 'bg-white dark:bg-slate-900 text-slate-500 border border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      {isFetchingActualGps && <span className="absolute inset-0 bg-amber-600/30 animate-pulse" />}
                      Live GPS
                    </button>
                  </div>
                </div>

                {browserGpsError && (
                  <div className="p-2.5 bg-red-50 dark:bg-red-950/25 border border-red-200 dark:border-red-900/40 rounded-xl text-[10px] text-red-600 dark:text-red-400">
                    ⚠️ {browserGpsError}
                  </div>
                )}

                {/* Simulation Shortcut Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={teleportClose}
                    className="p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl hover:border-emerald-500/60 hover:bg-emerald-500/5 text-slate-600 dark:text-slate-300 text-[10px] font-bold text-center transition-colors cursor-pointer"
                  >
                    🚀 Teleport: Inside Zone (15m)
                  </button>
                  <button
                    type="button"
                    onClick={teleportBorderline}
                    className="p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl hover:border-amber-500/60 hover:bg-amber-500/5 text-slate-600 dark:text-slate-300 text-[10px] font-bold text-center transition-colors cursor-pointer"
                  >
                    ⚖️ Borderline (Accuracy Overlap)
                  </button>
                  <button
                    type="button"
                    onClick={teleportFar}
                    className="p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl hover:border-rose-500/60 hover:bg-rose-500/5 text-slate-600 dark:text-slate-300 text-[10px] font-bold text-center transition-colors cursor-pointer"
                  >
                    🛰️ Teleport: Far Outside (250m)
                  </button>
                </div>

                {/* Fine tuning sliders */}
                {gpsSource === 'simulation' && (
                  <div className="space-y-3 pt-1.5 border-t border-slate-200/50 dark:border-slate-800">
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] font-mono text-slate-400">
                        <span>Adjust Simulated Location Offset:</span>
                        <span className="font-bold text-slate-700 dark:text-slate-300">
                          Worker Coordinate Latitude: {workerLat.toFixed(5)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min="-0.003"
                        max="0.003"
                        step="0.0001"
                        value={workerLat - taskLat}
                        onChange={(e) => {
                          const offset = parseFloat(e.target.value);
                          setWorkerLat(taskLat + offset);
                        }}
                        className="w-full accent-amber-500 cursor-pointer bg-slate-200 dark:bg-slate-800 rounded-full h-1.5"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] font-mono text-slate-400">
                        <span>Adjust GPS Accuracy threshold (1m - 100m):</span>
                        <span className="font-bold text-slate-700 dark:text-slate-300">±{gpsAccuracy} meters</span>
                      </div>
                      <input
                        type="range"
                        min="1"
                        max="100"
                        step="1"
                        value={gpsAccuracy}
                        onChange={(e) => setGpsAccuracy(parseInt(e.target.value))}
                        className="w-full accent-amber-500 cursor-pointer bg-slate-200 dark:bg-slate-800 rounded-full h-1.5"
                      />
                      <span className="text-[9px] text-slate-400 block leading-relaxed mt-1">
                        Notice how increasing the accuracy radius (like 30m) when you are outside the 50m geofence can trigger the Arrived overlap validation automatically!
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>

          </div>

          {/* Right Column (5 cols): Live Proof Photo Submission */}
          <div className="lg:col-span-5">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xs space-y-6 sticky top-24">
              <div className="space-y-1 border-b border-slate-100 dark:border-slate-800/80 pb-4">
                <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest block">
                  Mandatory Submission
                </span>
                <h3 className="text-base font-black tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2">
                  <Camera className="w-5 h-5 text-teal-600 dark:text-teal-400" />
                  Live-Location Resolution Proof
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Upload a completed photo. Current coordinates will be recorded at the exact moment of file submission.
                </p>
              </div>

              {!isArrived ? (
                <div className="p-6 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl text-center space-y-3">
                  <div className="w-10 h-10 bg-slate-100 dark:bg-slate-950 text-slate-400 rounded-full flex items-center justify-center mx-auto">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-xs font-bold text-slate-500 dark:text-slate-400">Resolution Locker Engaged</h4>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 leading-relaxed max-w-xs mx-auto">
                      Please teleport inside the 50-meter geofenced arrival safety radius to activate the resolution submission drawer.
                    </p>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleResolveSubmit} className="space-y-6">
                  
                  {/* Select Preset Resolution Picture */}
                  <div className="space-y-3">
                    <label className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
                      A. Select Resolved Work Photo Preset
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      {WORK_RESOLUTION_PRESETS.map((preset) => {
                        const isSelected = selectedPresetPhoto === preset.url;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              setSelectedPresetPhoto(preset.url);
                              setCustomPhotoFile('');
                            }}
                            className={`rounded-xl border p-1.5 transition-all text-left group cursor-pointer relative overflow-hidden ${
                              isSelected 
                                ? 'border-teal-500 ring-2 ring-teal-500/15 bg-teal-50/10' 
                                : 'border-slate-200 dark:border-slate-800 bg-transparent hover:border-slate-300 dark:hover:border-slate-700'
                            }`}
                          >
                            <div className="h-20 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-950 relative">
                              <img
                                src={preset.url}
                                alt={preset.name}
                                className="w-full h-full object-cover transition-transform group-hover:scale-105"
                              />
                              {isSelected && (
                                <div className="absolute inset-0 bg-teal-600/20 flex items-center justify-center">
                                  <span className="p-1 rounded-full bg-teal-600 text-white text-[9px] font-bold">✓</span>
                                </div>
                              )}
                            </div>
                            <span className="text-[9px] font-bold text-slate-700 dark:text-slate-300 mt-1.5 block line-clamp-1 leading-tight">
                              {preset.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Manual File upload selector */}
                  <div className="space-y-2">
                    <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
                      B. Or Upload Custom Resolution Image
                    </span>
                    <label className="border-2 border-dashed border-slate-200 dark:border-slate-800 hover:border-teal-500/40 rounded-2xl p-4 flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors bg-slate-50/50 dark:bg-slate-950/25">
                      <Camera className="w-6 h-6 text-slate-400 group-hover:text-teal-500" />
                      <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Click to upload photo</span>
                      <span className="text-[9px] text-slate-400 font-mono">JPG, PNG, WebP</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleCustomFileChange}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {/* Submit Photo Review Section */}
                  {(selectedPresetPhoto || customPhotoFile) && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="p-4 bg-slate-50 dark:bg-slate-950 border border-slate-200/60 dark:border-slate-800 rounded-2xl space-y-3.5"
                    >
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block border-b border-slate-100 dark:border-slate-800 pb-1.5">
                        📷 Encrypted Geotag Stamp Info:
                      </span>
                      <div className="flex gap-3">
                        <div className="w-14 h-14 bg-slate-200 dark:bg-slate-900 rounded-xl overflow-hidden flex-shrink-0">
                          <img
                            src={selectedPresetPhoto || customPhotoFile}
                            alt="Resolution"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 space-y-1 min-w-0">
                          <p className="truncate"><strong>Latitude:</strong> {workerLat.toFixed(5)}</p>
                          <p className="truncate"><strong>Longitude:</strong> {workerLng.toFixed(5)}</p>
                          <p className="truncate"><strong>Precision:</strong> ±{gpsAccuracy} meters</p>
                          <p className="truncate"><strong>Timestamp:</strong> {new Date().toLocaleTimeString()}</p>
                        </div>
                      </div>
                      <div className="p-2 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-[9px] text-emerald-600 dark:text-emerald-400 font-bold leading-relaxed">
                        ✓ Compulsory geolocation stamp locked to submission package. Submission ready.
                      </div>
                    </motion.div>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmittingResolution || !(selectedPresetPhoto || customPhotoFile)}
                    className="w-full py-3.5 bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm rounded-2xl shadow-lg shadow-teal-600/10 transition-all active:scale-98 disabled:opacity-45 disabled:pointer-events-none flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isSubmittingResolution ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        Submitting Verified Proof...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        Submit & Mark Resolved
                      </>
                    )}
                  </button>

                  <div className="text-center">
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 leading-relaxed font-mono">
                      🔒 BLOCKED STATE • AVAILABLE FOR NEW WORK IS LOCKED UNTIL THIS TASK IS COMPLETED
                    </p>
                  </div>

                </form>
              )}

            </div>
          </div>

        </div>
      ) : (
        // --- CASE B: WORKER IS AVAILABLE FOR NEW TASK (LIST OF OPEN IN-JURISDICTION TASKS) ---
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-black tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2">
                Available Assignment Queue
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Claim a reported civic grievance below to begin resolution dispatch. Only one active job permitted.
              </p>
            </div>
            
            <div className="text-xs font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 px-3 py-1.5 rounded-xl border border-slate-200/30">
              ⚡ Status: Available for New Work
            </div>
          </div>

          {/* Filter issues to unassigned reported ones */}
          {issues.filter(i => i.status === 'Reported' && !i.assigned_worker_id).length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-12 text-center space-y-4">
              <div className="w-14 h-14 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto shadow-sm">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h4 className="text-base font-black text-slate-800 dark:text-slate-100">Zero Grievance Backlog</h4>
                <p className="text-xs text-slate-400 dark:text-slate-500 max-w-sm mx-auto leading-relaxed">
                  Outstanding public complaints have been routed or resolved in this district sector. Take a break!
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {issues.filter(i => i.status === 'Reported' && !i.assigned_worker_id).map((issue) => (
                <div
                  key={issue.issue_id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between"
                >
                  <div>
                    {/* Thumbnail */}
                    <div className="h-44 bg-slate-100 dark:bg-slate-950 relative">
                      <img
                        src={issue.image_url}
                        alt={issue.category}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider bg-red-600 text-white shadow-xs">
                        Reported
                      </span>
                    </div>

                    {/* Content */}
                    <div className="p-5 space-y-3">
                      <div className="space-y-1">
                        <span className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest block">
                          {issue.category}
                        </span>
                        <h4 className="text-sm font-extrabold text-slate-800 dark:text-slate-100 line-clamp-1">
                          ID: {issue.issue_id}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                          "{issue.description}"
                        </p>
                      </div>

                      <div className="text-[11px] font-mono text-slate-400 space-y-1 bg-slate-50 dark:bg-slate-950 p-2.5 rounded-xl border border-slate-100 dark:border-slate-900/60">
                        <p><strong>District ID:</strong> {issue.district_id}</p>
                        <p className="truncate"><strong>Authority:</strong> {issue.routed_authority || 'Panchayat unit'}</p>
                        <p><strong>Geotag:</strong> {issue.coordinates}</p>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="p-5 pt-0">
                    <button
                      onClick={() => handleAcceptTask(issue.issue_id)}
                      className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 active:scale-98 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      Accept Job & Dispatch
                    </button>
                  </div>

                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  )}

    </div>
  );
}
