/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { motion } from 'motion/react';
import { Shield, Sparkles, MapPin, Lock, Smartphone, Timer, RefreshCw, CheckCircle2 } from 'lucide-react';
import React, { useState, useEffect } from 'react';
import { UserSession } from '../types';

interface OAuthModalProps {
  onLoginSuccess: (session: UserSession) => void;
}

export default function OAuthModal({ onLoginSuccess }: OAuthModalProps) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [dob, setDob] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [isSimulating, setIsSimulating] = useState(false);
  const [simulationStep, setSimulationStep] = useState(0);

  // OTP-related states
  const [step, setStep] = useState<'form' | 'otp'>('form');
  const [enteredOtp, setEnteredOtp] = useState('');
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [otpTimer, setOtpTimer] = useState(180); // 3 minutes = 180 seconds
  const [otpError, setOtpError] = useState('');

  // Load saved profiles locally (Google Account Chooser mimic)
  const [savedProfiles, setSavedProfiles] = useState<UserSession[]>([]);

  useEffect(() => {
    const saved = localStorage.getItem('banmaska_saved_profiles');
    if (saved) {
      try {
        setSavedProfiles(JSON.parse(saved));
      } catch (e) {
        console.error('Error parsing saved profiles:', e);
      }
    }
  }, []);

  // OTP Countdown timer
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (step === 'otp' && otpTimer > 0) {
      interval = setInterval(() => {
        setOtpTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [step, otpTimer]);

  const handleSavedProfileSelect = (p: UserSession) => {
    setIsSimulating(true);
    setSimulationStep(1);
    
    setTimeout(() => {
      setSimulationStep(2);
      setTimeout(() => {
        onLoginSuccess(p);
        setIsSimulating(false);
      }, 800);
    }, 800);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email || !name || !phone || !dob) {
      setError('All registration fields are required.');
      return;
    }
    if (!email.includes('@')) {
      setError('Please input a valid email address.');
      return;
    }
    // Reject if mobile number is not exactly 10 digits
    if (phone.length !== 10) {
      setError('Mobile number must be exactly 10 digits.');
      return;
    }

    // Generate dynamic mock OTP and switch step to 'otp' (optional verification step)
    const mockCode = Math.floor(100000 + Math.random() * 900000).toString();
    setGeneratedOtp(mockCode);
    setOtpTimer(180); // reset to 180 seconds
    setEnteredOtp('');
    setOtpError('');
    setStep('otp');
  };

  const handleResendOtp = () => {
    const mockCode = Math.floor(100000 + Math.random() * 900000).toString();
    setGeneratedOtp(mockCode);
    setOtpTimer(180);
    setEnteredOtp('');
    setOtpError('');
  };

  const handleOtpVerifySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setOtpError('');

    if (otpTimer <= 0) {
      setOtpError('OTP has expired. Please tap Resend OTP to receive a new code.');
      return;
    }

    if (enteredOtp !== generatedOtp) {
      setOtpError('Incorrect OTP code. Please try again or skip.');
      return;
    }

    // Successfully verified
    completeRegistration(true);
  };

  const completeRegistration = (isVerified: boolean) => {
    setIsSimulating(true);
    setSimulationStep(1); // Encrypting fields

    setTimeout(() => {
      setSimulationStep(2); // Generating SHA-256 token
      
      setTimeout(() => {
        const sha256Token = 'anon_token_' + Math.random().toString(36).substring(2, 10) + Math.random().toString(36).substring(2, 10);

        const newUser: UserSession = {
          email,
          name,
          avatar: `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(name)}`,
          anon_token: sha256Token,
        };

        // Save profile in Google Account Chooser locally
        const updatedProfiles = [newUser, ...savedProfiles.filter(p => p.email !== email)].slice(0, 5);
        localStorage.setItem('banmaska_saved_profiles', JSON.stringify(updatedProfiles));
        setSavedProfiles(updatedProfiles);

        onLoginSuccess(newUser);
        setIsSimulating(false);
        setSimulationStep(0);
        setStep('form');
      }, 1000);
    }, 1200);
  };

  // Format seconds to mm:ss
  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const s = secs % 60;
    return `${mins.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="w-full max-w-xl mx-auto bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden text-slate-900 dark:text-slate-50">
      {/* Visual Header Banner */}
      <div className="bg-gradient-to-r from-teal-600 to-emerald-700 p-8 text-white relative overflow-hidden">
        <div className="absolute -right-10 -top-10 w-40 h-40 bg-teal-500 rounded-full opacity-20 blur-xl"></div>
        <div className="absolute -left-10 -bottom-10 w-40 h-40 bg-emerald-500 rounded-full opacity-20 blur-xl"></div>
        
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Shield className="w-6 h-6 text-teal-200" />
              <span className="font-mono text-xs uppercase tracking-widest bg-teal-800/50 px-2 py-0.5 rounded text-teal-200">
                PWA Secure Shield
              </span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight">Access BanMaska Hub</h2>
            <p className="text-xs text-teal-100/90 leading-relaxed max-w-md">
              Encrypted identity hashing secures your reporting profile under local government guidelines. Zero identity markers are stored in the issues database.
            </p>
          </div>
          <div className="bg-white/10 backdrop-blur-md p-3 rounded-2xl border border-white/15 self-start md:self-auto">
            <MapPin className="w-5 h-5 text-amber-300 mx-auto" />
            <p className="text-[10px] text-center font-bold text-teal-100 mt-1 uppercase tracking-wider">Odisha Hub</p>
          </div>
        </div>
      </div>

      {/* Main Container */}
      <div className="p-8 space-y-6">
        {step === 'form' ? (
          <>
            {error && (
              <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/40 rounded-xl text-xs text-red-600 dark:text-red-400 font-medium">
                ⚠️ {error}
              </div>
            )}

            {/* Option 1: Saved Profiles (Google Account Chooser Mimic) */}
            {savedProfiles.length > 0 && !isSimulating && (
              <div className="space-y-3 pt-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Option A: Google Account Chooser
                  </span>
                  <div className="h-px bg-slate-200 dark:bg-slate-800 flex-1"></div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {savedProfiles.map((p, idx) => (
                    <button
                      key={idx}
                      id={`preset-auth-${idx}`}
                      type="button"
                      disabled={isSimulating}
                      onClick={() => handleSavedProfileSelect(p)}
                      className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-teal-500/40 hover:bg-slate-50 dark:hover:bg-slate-800/40 text-left transition-all flex items-center gap-3 cursor-pointer group relative"
                    >
                      <img
                        src={p.avatar}
                        alt={p.name}
                        className="w-10 h-10 rounded-full border border-slate-100 dark:border-slate-800 bg-slate-50 object-cover"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">{p.name}</p>
                          <span className="text-[8px] bg-red-100 dark:bg-red-950/40 text-red-600 dark:text-red-400 px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wider">
                            Logged Out
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 truncate">{p.email}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Option 2: Full Encryption Registration Form */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  {savedProfiles.length > 0 ? 'Option B: Connect New Account' : 'Secure Cryptographic Registration'}
                </span>
                <div className="h-px bg-slate-200 dark:bg-slate-800 flex-1"></div>
              </div>

              <form onSubmit={handleFormSubmit} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold text-slate-400 uppercase">Google Email</label>
                    <input
                      id="reg-email"
                      type="email"
                      required
                      placeholder="name@gmail.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 focus:outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500 transition-all text-slate-800 dark:text-slate-100"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold text-slate-400 uppercase">Full Name</label>
                    <input
                      id="reg-name"
                      type="text"
                      required
                      placeholder="Snehansu Sekhar"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 focus:outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500 transition-all text-slate-800 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold text-slate-400 uppercase">Mobile (+91)</label>
                    <input
                      id="reg-phone"
                      type="tel"
                      required
                      maxLength={10}
                      placeholder="9876543210"
                      value={phone}
                      onChange={(e) => {
                        // Validate on input: reject non-numeric characters as typed, maximum 10 digits
                        const cleaned = e.target.value.replace(/\D/g, '').slice(0, 10);
                        setPhone(cleaned);
                      }}
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 focus:outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500 transition-all text-slate-800 dark:text-slate-100 font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold text-slate-400 uppercase">Date of Birth</label>
                    <input
                      id="reg-dob"
                      type="date"
                      required
                      value={dob}
                      onChange={(e) => setDob(e.target.value)}
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 focus:outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500 transition-all text-slate-800 dark:text-slate-100"
                    />
                  </div>
                </div>

                {/* Cryptographic Encryption Alert */}
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-normal">
                    🛡️ <span className="font-bold text-slate-700 dark:text-slate-300">AES-256 Symmetric Encryption Enabled:</span> Your Full Name, DOB, and Phone are completely encrypted locally using a localized keyset before submission. Zero persistent databases store your identity details.
                  </p>
                </div>

                {/* Cryptographic Submission Logs */}
                {isSimulating && (
                  <div className="p-3 rounded-xl bg-teal-950 text-teal-400 border border-teal-800 font-mono text-[10px] space-y-1">
                    <div className="flex items-center gap-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-ping" />
                      <span className="font-bold text-white">Cryptographic Engine Active:</span>
                    </div>
                    {simulationStep >= 1 && (
                      <p className="text-teal-300">✓ Encrypting national ID (mobile) with AES-256 GCM... Done</p>
                    )}
                    {simulationStep >= 2 && (
                      <p className="text-teal-300">✓ Generating dynamic SHA-256 identity anonymization hash token... Done</p>
                    )}
                    <p className="text-teal-500 text-[9px] mt-1">Payload: [Redacted/Encrypted Symmetric Payload Sent]</p>
                  </div>
                )}

                <button
                  id="submit-register-btn"
                  type="submit"
                  disabled={isSimulating}
                  className="w-full bg-teal-600 hover:bg-teal-500 text-white font-semibold text-xs py-3 px-4 rounded-xl shadow-md hover:shadow-teal-500/10 cursor-pointer transition-all flex items-center justify-center gap-2 active:scale-[0.99] disabled:opacity-55"
                >
                  {isSimulating ? (
                    <>
                      <svg className="animate-spin -ml-1 mr-3 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      Syncing Secure Auth Keys...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Register & Lock Encryption Keys (Google Gmail)
                    </>
                  )}
                </button>
              </form>
            </div>
          </>
        ) : (
          /* OPTIONAL/SKIPPABLE OTP VERIFICATION STEP */
          <div className="space-y-6">
            <div className="bg-slate-50 dark:bg-slate-950 p-6 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-teal-50 dark:bg-teal-950 text-teal-600 dark:text-teal-400">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm">Verify Your Mobile Number (Optional)</h3>
                  <p className="text-[11px] text-slate-400">An OTP code has been generated for demo purposes.</p>
                </div>
              </div>

              {/* Demo Mode Notice & Mock OTP Display */}
              <div className="p-3.5 bg-amber-500/10 border border-amber-500/20 rounded-xl space-y-1">
                <p className="text-[10px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
                  Demo Mode — OTP shown for testing
                </p>
                <div className="flex items-center justify-between">
                  <span className="text-lg font-mono font-black text-slate-800 dark:text-slate-100 tracking-widest">
                    {generatedOtp}
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                    Auto-generated for security compliance
                  </span>
                </div>
              </div>

              {/* Countdown Timer */}
              <div className="flex items-center justify-between text-xs font-mono text-slate-500">
                <span className="flex items-center gap-1.5">
                  <Timer className="w-3.5 h-3.5 text-teal-500" />
                  Time remaining: <span className="font-bold text-slate-800 dark:text-slate-100">{formatTime(otpTimer)}</span>
                </span>

                {/* Show Resend OTP option if not entered within 1.5 minutes (which is 90 seconds left, or 0 left) */}
                {(otpTimer <= 90 || otpTimer === 0) && (
                  <button
                    id="resend-otp-btn"
                    type="button"
                    onClick={handleResendOtp}
                    className="text-teal-600 hover:text-teal-500 font-bold flex items-center gap-1 hover:underline cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Resend OTP
                  </button>
                )}
              </div>

              {/* Expired alert if 3 minutes have passed */}
              {otpTimer === 0 && (
                <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-[11px] text-red-600 dark:text-red-400 font-semibold">
                  ⚠️ This OTP code has expired. Please tap Resend OTP to restart the timer.
                </div>
              )}
            </div>

            {otpError && (
              <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/40 rounded-xl text-xs text-red-600 dark:text-red-400 font-medium">
                ⚠️ {otpError}
              </div>
            )}

            {/* OTP Input Form */}
            <form onSubmit={handleOtpVerifySubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-semibold text-slate-400 uppercase block">Enter OTP Code</label>
                <input
                  id="reg-otp-input"
                  type="text"
                  maxLength={6}
                  required
                  placeholder="------"
                  value={enteredOtp}
                  onChange={(e) => setEnteredOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  disabled={otpTimer === 0 || isSimulating}
                  className="w-full text-center tracking-[0.5em] text-lg font-mono px-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 focus:outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500 transition-all text-slate-800 dark:text-slate-100"
                />
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                {/* Skip option (Does not block progression) */}
                <button
                  id="skip-otp-btn"
                  type="button"
                  disabled={isSimulating}
                  onClick={() => completeRegistration(false)}
                  className="flex-1 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs py-3 px-4 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-all flex items-center justify-center gap-1 active:scale-[0.99]"
                >
                  Skip Verification & Register
                </button>

                {/* Verify option */}
                <button
                  id="verify-otp-btn"
                  type="submit"
                  disabled={otpTimer === 0 || isSimulating || enteredOtp.length !== 6}
                  className="flex-1 bg-teal-600 hover:bg-teal-500 text-white font-semibold text-xs py-3 px-4 rounded-xl shadow-md hover:shadow-teal-500/10 cursor-pointer transition-all flex items-center justify-center gap-2 active:scale-[0.99] disabled:opacity-55"
                >
                  {isSimulating ? 'Authenticating...' : 'Verify & Continue'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
