/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import { Compass, Sparkles } from 'lucide-react';

interface IntroScreenProps {
  onDismiss: () => void;
}

export default function IntroScreen({ onDismiss }: IntroScreenProps) {
  useEffect(() => {
    // Auto-advance to the role selector after 2.5 seconds
    const timer = setTimeout(() => {
      onDismiss();
    }, 2500);

    return () => clearTimeout(timer);
  }, [onDismiss]);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5 }}
      onClick={onDismiss}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-radial from-slate-900 via-slate-950 to-black text-white cursor-pointer select-none overflow-hidden"
    >
      {/* Abstract premium glowing orbs */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-teal-500/10 rounded-full blur-3xl animate-pulse" style={{ animationDuration: '4s' }} />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl animate-pulse" style={{ animationDuration: '6s' }} />

      <div className="text-center space-y-8 max-w-lg px-6 relative z-10 flex flex-col items-center">
        {/* Animated Icon Ring */}
        <motion.div
          initial={{ scale: 0.8, opacity: 0, rotate: -45 }}
          animate={{ scale: 1, opacity: 1, rotate: 0 }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          className="p-5 rounded-3xl bg-teal-500/15 border border-teal-500/35 text-teal-400 shadow-2xl shadow-teal-500/10"
        >
          <Compass className="w-12 h-12 animate-spin-slow" />
        </motion.div>

        {/* Brand Name & Tagline */}
        <div className="space-y-3.5">
          <motion.h1
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.2, duration: 0.6 }}
            className="text-4xl sm:text-5xl font-black tracking-tight bg-gradient-to-r from-teal-400 via-emerald-400 to-teal-400 bg-clip-text text-transparent"
          >
            BanMaska
          </motion.h1>

          <motion.p
            initial={{ y: 15, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.4, duration: 0.6 }}
            className="text-sm sm:text-base font-semibold tracking-wide text-slate-300"
          >
            "A day towards better governance."
          </motion.p>
        </div>

        {/* Tap to Skip or loading status */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.6 }}
          transition={{ delay: 1.0, duration: 0.5 }}
          className="pt-8 text-xs font-mono text-slate-500 tracking-widest flex items-center gap-1.5"
        >
          <Sparkles className="w-3.5 h-3.5 text-teal-500" />
          TAP ANYWHERE TO ENTER
        </motion.div>

        {/* Loading progress bar */}
        <div className="absolute bottom-[-100px] left-0 right-0 h-[2px] bg-slate-900 rounded-full overflow-hidden max-w-[200px] mx-auto">
          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: '100%' }}
            transition={{ repeat: Infinity, duration: 1.5, ease: 'easeInOut' }}
            className="w-1/2 h-full bg-teal-500"
          />
        </div>
      </div>
    </motion.div>
  );
}
