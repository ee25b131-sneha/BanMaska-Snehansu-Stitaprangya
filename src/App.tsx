/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { ShieldAlert, Compass, Database, Settings, MapPin, Sparkles, CheckSquare, Layers, RefreshCw, AlertCircle, LogOut } from 'lucide-react';
import { Issue, IssueCategory, IssueStatus, DistrictId, UserSession } from './types';
import { INITIAL_ISSUES } from './data/mock-data';
import SidebarDrawer from './components/SidebarDrawer';
import OAuthModal from './components/OAuthModal';
import CitizenDashboard from './components/CitizenDashboard';
import AdminDashboard from './components/AdminDashboard';
import SchemaExplorer from './components/SchemaExplorer';
import IntroScreen from './components/IntroScreen';
import RoleSelector from './components/RoleSelector';
import WorkerDashboard from './components/WorkerDashboard';
import { routeGrievance } from './utils/routing';
import { nominatimReverseGeocode } from './utils/nominatim';

export default function App() {
  // Theme state
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('banmaska_theme');
    return (saved as 'light' | 'dark') || 'light';
  });

  // User session state
  const [user, setUser] = useState<UserSession | null>(() => {
    const saved = localStorage.getItem('banmaska_user');
    return saved ? JSON.parse(saved) : null;
  });

  // Grievances database state
  const [issues, setIssues] = useState<Issue[]>(() => {
    const saved = localStorage.getItem('banmaska_issues');
    return saved ? JSON.parse(saved) : INITIAL_ISSUES;
  });

  // Settings drawer state
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Intro and Role state for Phase 2A
  const [showIntro, setShowIntro] = useState(true);
  const [selectedRole, setSelectedRole] = useState<'citizen' | 'admin' | 'worker' | null>(() => {
    const saved = localStorage.getItem('banmaska_selected_role');
    return (saved as 'citizen' | 'admin' | 'worker') || null;
  });

  // Active workspace tab
  const [activeTab, setActiveTab] = useState<'citizen' | 'admin' | 'schemas'>('citizen');

  // Developer Auth state (Correction 1)
  const [isDeveloper, setIsDeveloper] = useState(false);

  // Live Location Header state
  const [liveLocation, setLiveLocation] = useState<string>('Detecting location...');
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number; accuracy?: number } | null>(null);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [locationError, setLocationError] = useState<string>('');
  const [detectedState, setDetectedState] = useState<string>('');
  const [detectedDistrict, setDetectedDistrict] = useState<string>('');
  const [detectedSubdivisions, setDetectedSubdivisions] = useState<string[]>([]);

  const fetchUserLocation = () => {
    if (!navigator.geolocation) {
      setLocationError('Geolocation not supported');
      setLiveLocation('Odisha, India');
      return;
    }

    setIsLocating(true);
    setLocationError('');

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
        setLocationError('');
        // We do not set isLocating to false here because the reverse geocoding useEffect will handle the complete resolution.
      },
      (err) => {
        console.warn('Geolocation query failed:', err);
        setLocationError('Permission denied / GPS timeout');
        setLiveLocation('Odisha, India');
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  // Watch permission changes and trigger re-fetch if granted later
  useEffect(() => {
    fetchUserLocation();

    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions.query({ name: 'geolocation' as PermissionName })
        .then((permissionStatus) => {
          const handlePermissionChange = () => {
            console.log('Geolocation permission state changed:', permissionStatus.state);
            if (permissionStatus.state === 'granted') {
              fetchUserLocation();
            } else if (permissionStatus.state === 'denied') {
              setLocationError('Location permission denied');
              setLiveLocation('Odisha, India');
            }
          };
          permissionStatus.addEventListener('change', handlePermissionChange);
          return () => {
            permissionStatus.removeEventListener('change', handlePermissionChange);
          };
        })
        .catch((err) => {
          console.warn('Permissions API not supported or query failed:', err);
        });
    }
  }, []);

  // Trigger Nominatim reverse-geocoding as soon as coordinates state updates
  useEffect(() => {
    if (!userCoords) return;

    let isMounted = true;
    const resolveAndSetLocation = async () => {
      setIsLocating(true);
      try {
        const result = await nominatimReverseGeocode(userCoords.lat, userCoords.lng);
        if (isMounted) {
          if (result.district && result.state) {
            setLiveLocation(`${result.district}, ${result.state}`);
            setDetectedState(result.state);
            setDetectedDistrict(result.district);
            setDetectedSubdivisions(result.subdivisions || []);
          } else if (result.state) {
            setLiveLocation(result.state);
            setDetectedState(result.state);
            setDetectedDistrict('');
            setDetectedSubdivisions([]);
          } else {
            setLiveLocation(`${userCoords.lat.toFixed(4)}, ${userCoords.lng.toFixed(4)}`);
            setDetectedSubdivisions([]);
          }
          setLocationError('');
        }
      } catch (err) {
        console.error('Header geocoding failed:', err);
        if (isMounted) {
          setLiveLocation(`${userCoords.lat.toFixed(4)}, ${userCoords.lng.toFixed(4)}`);
        }
      } finally {
        if (isMounted) {
          setIsLocating(false);
        }
      }
    };

    resolveAndSetLocation();

    return () => {
      isMounted = false;
    };
  }, [userCoords]);

  // Sync theme changes on root element (Correction 2)
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('banmaska_theme', theme);
  }, [theme]);

  // Sync user session to localStorage
  useEffect(() => {
    if (user) {
      localStorage.setItem('banmaska_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('banmaska_user');
    }
  }, [user]);

  // Sync issues database to localStorage
  useEffect(() => {
    localStorage.setItem('banmaska_issues', JSON.stringify(issues));
  }, [issues]);

  // Reset active tab to citizen if Developer Access is lost while on schemas view
  useEffect(() => {
    if (!isDeveloper && activeTab === 'schemas') {
      setActiveTab('citizen');
    }
  }, [isDeveloper, activeTab]);

  // Synchronize activeTab with selectedRole for lock-in safety
  useEffect(() => {
    if (selectedRole === 'citizen') {
      setActiveTab('citizen');
    } else if (selectedRole === 'admin') {
      setActiveTab('admin');
    }
  }, [selectedRole]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const handleLogin = (session: UserSession) => {
    setUser(session);
  };

  const handleLogout = () => {
    setUser(null);
  };

  // Handle lodging new citizen grievances with dynamic jurisdiction routing
  const handleLodgeGrievance = (grievance: {
    category: IssueCategory;
    description: string;
    image_url: string;
    coordinates: string;
    authority_override?: string;
    is_unconfirmed_routing?: boolean;
    district_override?: DistrictId;
    photo_captured_coordinates?: string;
    photo_captured_accuracy?: number;
  }) => {
    if (!user) return;

    // Use geographic coordinate & category-based routing
    const routingResult = routeGrievance(grievance.coordinates, grievance.category);

    const newIssue: Issue = {
      issue_id: 'issue_' + Math.random().toString(36).substring(2, 11),
      category: grievance.category,
      description: grievance.description,
      image_url: grievance.image_url,
      coordinates: grievance.coordinates,
      status: 'Reported',
      anon_token: user.anon_token,
      district_id: grievance.district_override || routingResult.district, // Geographically assigned district
      routed_authority: grievance.authority_override || routingResult.authority, // Geographically assigned authority
      is_unconfirmed_routing: grievance.is_unconfirmed_routing,
      timestamp: new Date().toISOString(),
      photo_captured_coordinates: grievance.photo_captured_coordinates,
      photo_captured_accuracy: grievance.photo_captured_accuracy,
    };

    setIssues((prev) => [newIssue, ...prev]);
  };

  // Handle administrative authority manual re-assignment
  const handleReassignAuthority = (issueId: string, nextAuthority: string) => {
    setIssues((prev) =>
      prev.map((issue) => {
        if (issue.issue_id === issueId) {
          return { ...issue, routed_authority: nextAuthority, is_unconfirmed_routing: false };
        }
        return issue;
      })
    );
  };

  // Handle administrative grievance update
  const handleUpdateStatus = (issueId: string, nextStatus: IssueStatus, workerId?: string) => {
    setIssues((prev) =>
      prev.map((issue) => {
        if (issue.issue_id === issueId) {
          const updated = { ...issue, status: nextStatus };
          if (workerId) {
            updated.assigned_worker_id = workerId;
          }
          return updated;
        }
        return issue;
      })
    );
  };

  // Handle worker resolution photo and details submission
  const handleResolveIssue = (
    issueId: string,
    details: {
      photo: string;
      coordinates: string;
      timestamp: string;
      accuracy: number;
    }
  ) => {
    setIssues((prev) =>
      prev.map((issue) => {
        if (issue.issue_id === issueId) {
          return {
            ...issue,
            status: 'Pending Verification' as IssueStatus,
            resolved_photo: details.photo,
            resolved_coordinates: details.coordinates,
            resolved_timestamp: details.timestamp,
            resolved_accuracy: details.accuracy,
            assigned_worker_id: localStorage.getItem('banmaska_worker_emp_id') || undefined
          };
        }
        return issue;
      })
    );
  };

  // Handle admin verification sign-off (Phase 2G)
  const handleVerifyIssue = (issueId: string, comment?: string) => {
    setIssues((prev) =>
      prev.map((issue) => {
        if (issue.issue_id === issueId) {
          const newMessages = [...(issue.messages || [])];
          if (comment && comment.trim() !== '') {
            newMessages.push({
              id: 'msg_' + Math.random().toString(36).substring(2, 11),
              timestamp: new Date().toISOString(),
              text: comment,
              type: 'info',
              read: false,
            });
          }
          return {
            ...issue,
            status: 'Resolved' as IssueStatus,
            messages: newMessages,
          };
        }
        return issue;
      })
    );
  };

  // Handle admin flagging/rejection (Phase 2G)
  const handleFlagIssue = (issueId: string, comment: string) => {
    setIssues((prev) =>
      prev.map((issue) => {
        if (issue.issue_id === issueId) {
          const newMessages = [...(issue.messages || [])];
          // 1. User comment
          newMessages.push({
            id: 'msg_' + Math.random().toString(36).substring(2, 11),
            timestamp: new Date().toISOString(),
            text: comment,
            type: 'flag',
            read: false,
          });
          // 2. Automated notification
          newMessages.push({
            id: 'msg_' + Math.random().toString(36).substring(2, 11),
            timestamp: new Date().toISOString(),
            text: `Please report to the Admin Office tomorrow regarding Task #${issueId}`,
            type: 'flag',
            read: false,
          });

          return {
            ...issue,
            status: 'Ongoing' as IssueStatus,
            resolved_photo: undefined, // Clear resolution photo so they can submit a new one
            resolved_coordinates: undefined,
            resolved_timestamp: undefined,
            resolved_accuracy: undefined,
            messages: newMessages,
          };
        }
        return issue;
      })
    );
  };

  // Mark a worker message as read (Phase 2G)
  const handleMarkMessageAsRead = (issueId: string, messageId: string) => {
    setIssues((prev) =>
      prev.map((issue) => {
        if (issue.issue_id === issueId) {
          return {
            ...issue,
            messages: (issue.messages || []).map((msg) =>
              msg.id === messageId ? { ...msg, read: true } : msg
            ),
          };
        }
        return issue;
      })
    );
  };

  const handleRefreshData = () => {
    setIssues(INITIAL_ISSUES);
  };

  if (showIntro) {
    return <IntroScreen onDismiss={() => setShowIntro(false)} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-50 transition-colors duration-300 flex flex-col font-sans">
      {/* 1. Top Navigation Bar */}
      <nav id="banmaska-top-nav" className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Logo Brand */}
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-teal-600 dark:bg-teal-500 text-white shadow-md shadow-teal-500/10">
              <Compass className="w-5 h-5 animate-spin-slow" />
            </div>
            <div>
              <span className="font-black text-lg tracking-tight bg-gradient-to-r from-teal-600 to-emerald-500 dark:from-teal-400 dark:to-emerald-400 bg-clip-text text-transparent animate-none">
                BanMaska
              </span>
              <p className="text-[9px] uppercase font-bold tracking-widest text-slate-400">Civic Guard</p>
            </div>
          </div>

          {/* Location Badge Indicator */}
          <div className="hidden md:flex items-center gap-2 bg-slate-50 dark:bg-slate-950/80 px-3.5 py-1.5 rounded-full border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 font-semibold tracking-wide">
            {isLocating ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 animate-spin" />
                <span>Locating...</span>
              </>
            ) : locationError ? (
              <>
                <AlertCircle className="w-3.5 h-3.5 text-rose-500" />
                <span className="text-rose-500 font-medium">{locationError}</span>
                <button
                  onClick={fetchUserLocation}
                  className="ml-1.5 px-2 py-0.5 bg-rose-500 text-white text-[9px] font-bold rounded-md hover:bg-rose-600 active:scale-95 transition-transform cursor-pointer"
                >
                  Retry
                </button>
              </>
            ) : (
              <>
                <MapPin className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 animate-bounce" style={{ animationDuration: '3s' }} />
                <span>{liveLocation}</span>
              </>
            )}
          </div>

          {/* Settings & Control Tray */}
          <div className="flex items-center gap-2">
            {selectedRole && (
              <button
                id="exit-to-role-selector-btn"
                onClick={() => {
                  setSelectedRole(null);
                  localStorage.removeItem('banmaska_selected_role');
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50/50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400 text-xs font-bold hover:bg-rose-100 dark:hover:bg-rose-950/40 cursor-pointer transition-all active:scale-95 shadow-sm"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Exit to Portal Selector</span>
                <span className="inline sm:hidden">Exit</span>
              </button>
            )}
            <button
              id="settings-gear-btn"
              onClick={() => setIsSidebarOpen(true)}
              className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-850 text-slate-600 dark:text-slate-300 shadow-xs cursor-pointer transition-transform hover:rotate-45"
              aria-label="System Settings"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>
      </nav>

      {/* Settings Sliding Drawer */}
      <SidebarDrawer
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        user={user}
        theme={theme}
        toggleTheme={toggleTheme}
        onLogout={handleLogout}
        isDeveloper={isDeveloper}
        setIsDeveloper={setIsDeveloper}
      />

      {/* 2. Main Workspace Layout */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 w-full flex-1 flex flex-col">
        {/* If no role selected, render Role Selector portal */}
        {!selectedRole ? (
          <RoleSelector
            onSelectRole={(role) => {
              setSelectedRole(role);
              localStorage.setItem('banmaska_selected_role', role);
            }}
          />
        ) : selectedRole === 'worker' ? (
          /* Render modular Worker Dashboard */
          <WorkerDashboard
            issues={issues}
            onUpdateStatus={handleUpdateStatus}
            onResolveIssue={handleResolveIssue}
            onMarkMessageAsRead={handleMarkMessageAsRead}
            onExit={() => {
              setSelectedRole(null);
              localStorage.removeItem('banmaska_selected_role');
            }}
          />
        ) : (
          <>
            {/* Developer Sub-tabs switcher (Only visible in verified Admin Command when Developer Mode is active) */}
            {selectedRole === 'admin' && isDeveloper && (
              <div className="flex border-b border-slate-200 dark:border-slate-800 text-sm font-semibold mb-6 overflow-x-auto select-none shrink-0 gap-1 scrollbar-none">
                <button
                  id="workspace-tab-admin"
                  onClick={() => setActiveTab('admin')}
                  className={`py-3 px-4 transition-all flex items-center gap-2 border-b-2 cursor-pointer whitespace-nowrap ${
                    activeTab === 'admin'
                      ? 'border-teal-600 text-teal-600 dark:border-teal-400 dark:text-teal-400 font-bold'
                      : 'border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                  }`}
                >
                  <ShieldAlert className="w-4 h-4" />
                  Authority Command
                </button>
                <button
                  id="workspace-tab-schemas"
                  onClick={() => setActiveTab('schemas')}
                  className={`py-3 px-4 transition-all flex items-center gap-2 border-b-2 cursor-pointer whitespace-nowrap ${
                    activeTab === 'schemas'
                      ? 'border-teal-600 text-teal-600 dark:border-teal-400 dark:text-teal-400 font-bold'
                      : 'border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                  }`}
                >
                  <Database className="w-4 h-4" />
                  Relational DB Schemas
                </button>
              </div>
            )}

            {/* 3. Role Locked Dashboard Views */}
            <main className="flex-1 w-full animate-none">
              {selectedRole === 'citizen' && (
                user ? (
                  <CitizenDashboard
                    user={user}
                    issues={issues}
                    onSubmitGrievance={handleLodgeGrievance}
                    liveLocationText={liveLocation}
                    userCoords={userCoords}
                  />
                ) : (
                  <div className="space-y-6 max-w-xl mx-auto py-8">
                    <div className="text-center space-y-2">
                      <h3 className="text-lg font-bold tracking-tight">Onboard Your Identity Shield</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        To maintain strict citizen privacy while ensuring legal auditable compliance, you must register a local Google credentials keyset.
                      </p>
                    </div>
                    <OAuthModal onLoginSuccess={handleLogin} />
                  </div>
                )
              )}

              {selectedRole === 'admin' && activeTab === 'admin' && (
                <AdminDashboard
                  issues={issues}
                  onUpdateStatus={handleUpdateStatus}
                  onReassignAuthority={handleReassignAuthority}
                  onRefreshData={handleRefreshData}
                  onVerifyIssue={handleVerifyIssue}
                  onFlagIssue={handleFlagIssue}
                  detectedState={detectedState}
                  detectedDistrict={detectedDistrict}
                  detectedSubdivisions={detectedSubdivisions}
                />
              )}

              {selectedRole === 'admin' && activeTab === 'schemas' && isDeveloper && (
                <SchemaExplorer />
              )}
            </main>
          </>
        )}
      </div>


    </div>
  );
}
