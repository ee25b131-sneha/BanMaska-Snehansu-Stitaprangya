/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { motion, AnimatePresence } from 'motion/react';
import { X, User, Phone, Sun, Moon, MapPin, Shield, Copy, Check, Terminal, Lock } from 'lucide-react';
import { UserSession } from '../types';
import { useState } from 'react';

interface SidebarDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserSession | null;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  onLogout: () => void;
  isDeveloper: boolean;
  setIsDeveloper: (val: boolean) => void;
  liveLocationText?: string;
}

export default function SidebarDrawer({
  isOpen,
  onClose,
  user,
  theme,
  toggleTheme,
  onLogout,
  isDeveloper,
  setIsDeveloper,
  liveLocationText,
}: SidebarDrawerProps) {
  const [copied, setCopied] = useState(false);
  const [devPass, setDevPass] = useState('');
  const [devError, setDevError] = useState('');

  const copyToken = () => {
    if (user?.anon_token) {
      navigator.clipboard.writeText(user.anon_token);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDevVerify = () => {
    if (devPass === 'ODISHADEV' || devPass === 'DEVPASS100' || devPass === 'admin') {
      setIsDeveloper(true);
      setDevPass('');
      setDevError('');
    } else {
      setDevError('Invalid developer security credentials.');
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop overlay */}
          <motion.div
            id="sidebar-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.5 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-slate-900"
          />

          {/* Sliding panel */}
          <motion.div
            id="sidebar-panel"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 220 }}
            className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-md bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col h-full text-slate-900 dark:text-slate-50"
          >
            {/* Header */}
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-teal-600 dark:text-teal-400" />
                <h3 className="font-semibold text-lg tracking-tight">System Configuration</h3>
              </div>
              <button
                id="close-sidebar-btn"
                onClick={onClose}
                className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-50 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content (Scrollable) */}
            <div className="flex-1 overflow-y-auto p-6 space-y-8">
              {/* Profile Card */}
              {user ? (
                <div className="bg-slate-50 dark:bg-slate-950 p-5 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-4">
                  <div className="flex items-center gap-4">
                    <img
                      src={user.avatar}
                      alt={user.name}
                      referrerPolicy="no-referrer"
                      className="w-14 h-14 rounded-full border-2 border-teal-500 object-cover"
                    />
                    <div>
                      <h4 className="font-semibold text-slate-900 dark:text-slate-50">{user.name}</h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{user.email}</p>
                      <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full text-xs font-medium bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-400">
                        <MapPin className="w-3 h-3" />
                        {liveLocationText || 'Odisha'}
                      </span>
                    </div>
                  </div>

                  {/* Anonymity Hash Info */}
                  <div className="pt-4 border-t border-slate-200/60 dark:border-slate-800/60 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-medium text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                        SHA-256 Anon Token
                      </span>
                      <button
                        id="copy-token-btn"
                        onClick={copyToken}
                        className="text-xs text-teal-600 dark:text-teal-400 hover:underline flex items-center gap-1 font-medium cursor-pointer"
                      >
                        {copied ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            Copy Token
                          </>
                        )}
                      </button>
                    </div>
                    <div className="bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 font-mono text-[10px] text-slate-600 dark:text-slate-400 break-all select-all flex items-center justify-between">
                      <span>{user.anon_token}</span>
                    </div>
                    <p className="text-[10px] text-slate-400 leading-normal">
                      🛡️ This randomized SHA-256 token is the only link between your submissions and your secure audit profile. Public officials can never see your name or email.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="text-center p-6 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
                  <User className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto mb-2" />
                  <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">Not authenticated with Google</p>
                  <p className="text-xs text-slate-400 mt-1">Please sign in from the main panel to report issues.</p>
                </div>
              )}

              {/* Developer Gated Access Mode (Correction 1) */}
              <div className="space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-1">
                  <Terminal className="w-3.5 h-3.5" />
                  System Developer Console
                </h4>
                {isDeveloper ? (
                  <div className="p-4 bg-emerald-500/10 dark:bg-emerald-500/20 border border-emerald-500/30 dark:border-emerald-500/40 rounded-xl space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                        ✓ Developer Access Granted
                      </span>
                      <button
                        onClick={() => setIsDeveloper(false)}
                        className="text-[10px] text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 underline cursor-pointer"
                      >
                        Lock Session
                      </button>
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      The "Relational DB Schemas" workspace is now unlocked on the primary workspace tabs interface.
                    </p>
                  </div>
                ) : (
                  <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                    <p className="text-[10px] text-slate-400 leading-normal">
                      Security Gate: Input credentials (e.g. <code>DEVPASS100</code>) to access backend relational databases.
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="password"
                        placeholder="Security Key"
                        value={devPass}
                        onChange={(e) => setDevPass(e.target.value)}
                        className="flex-1 text-xs px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 focus:outline-none focus:border-teal-500 text-slate-850 dark:text-slate-100 font-mono"
                      />
                      <button
                        onClick={handleDevVerify}
                        className="bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-850 dark:hover:bg-slate-750 px-3.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors"
                      >
                        Unlock
                      </button>
                    </div>
                    {devError && <p className="text-[9px] text-red-500 font-bold">{devError}</p>}
                  </div>
                )}
              </div>

              {/* Theme Settings */}
              <div className="space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Appearance Mode
                </h4>
                <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-100 dark:border-slate-800">
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    {theme === 'light' ? 'Light Palette' : 'Dark High-Contrast'}
                  </span>
                  <button
                    id="theme-toggle-btn"
                    onClick={toggleTheme}
                    className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-teal-600 dark:text-teal-400 shadow-sm hover:scale-105 transition-transform cursor-pointer"
                    aria-label="Toggle Theme"
                  >
                    {theme === 'light' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              {/* Helpdesk Contact */}
              <div className="space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Governance Helpdesk
                </h4>
                <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-100 dark:border-slate-800 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-lg bg-teal-50 dark:bg-teal-950 text-teal-600 dark:text-teal-400">
                      <Phone className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">Toll-Free Support Line</p>
                      <a
                        href="tel:+919438012345"
                        className="text-sm font-semibold text-slate-800 dark:text-slate-100 hover:text-teal-600 hover:underline"
                      >
                        +91 94380 12345
                      </a>
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-400 leading-relaxed">
                    Dedicated support desk for district grievance systems. Calls are completely anonymous unless audited for security validation.
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            {user && (
              <div className="p-6 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50">
                <button
                  id="logout-btn"
                  onClick={() => {
                    onLogout();
                    onClose();
                  }}
                  className="w-full py-2.5 px-4 rounded-xl border border-red-200 dark:border-red-900/30 text-red-600 dark:text-red-400 font-medium text-sm hover:bg-red-50 dark:hover:bg-red-950/20 transition-all cursor-pointer text-center animate-none"
                >
                  Disconnect Google Session
                </button>
                <p className="text-center text-[10px] text-slate-400 mt-3">
                  BanMaska PWA v1.4.0 • Bhubaneswar Hub
                </p>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
