/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion } from 'motion/react';
import { CheckSquare, ShieldAlert, Wrench, Lock, ArrowRight, Compass, ShieldCheck } from 'lucide-react';

interface RoleSelectorProps {
  onSelectRole: (role: 'citizen' | 'admin' | 'worker') => void;
}

export default function RoleSelector({ onSelectRole }: RoleSelectorProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.4 }}
      className="max-w-4xl mx-auto py-12 px-4 sm:px-6 flex flex-col items-center justify-center space-y-10"
    >
      {/* Brand Heading Block */}
      <div className="text-center space-y-3 max-w-xl">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-500/20">
          <ShieldCheck className="w-3.5 h-3.5" />
          Secure Workspace Router
        </div>
        <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-800 dark:text-slate-100">
          Select Your Portal
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          To begin contributing to public governance or reviewing local issue resolutions, select your corresponding command role below.
        </p>
      </div>

      {/* 3-Card Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full">
        
        {/* Card 1: Citizen Station */}
        <motion.div
          whileHover={{ y: -6, scale: 1.01 }}
          transition={{ duration: 0.2 }}
          onClick={() => onSelectRole('citizen')}
          className="bg-white dark:bg-slate-900 border-2 border-transparent hover:border-teal-500/60 dark:hover:border-teal-400/50 rounded-3xl p-6 shadow-md hover:shadow-xl dark:shadow-slate-950/25 transition-all text-left flex flex-col justify-between cursor-pointer relative overflow-hidden group min-h-[300px]"
        >
          {/* Subtle gradient light background on hover */}
          <div className="absolute inset-0 bg-gradient-to-br from-teal-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
          
          <div className="relative z-10 space-y-4 flex-1 flex flex-col justify-between">
            <div className="space-y-4">
              {/* Icon */}
              <div className="w-12 h-12 bg-teal-600/10 text-teal-600 dark:bg-teal-400/20 dark:text-teal-400 rounded-2xl flex items-center justify-center shadow-sm">
                <CheckSquare className="w-6 h-6" />
              </div>
              
              <div className="space-y-2">
                <h3 className="text-lg font-black tracking-tight text-slate-800 dark:text-slate-100 flex items-center justify-between">
                  Citizen Station
                  <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 bg-teal-600 text-white dark:bg-teal-500/20 dark:text-teal-400 rounded-md">
                    Active
                  </span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Lodge local civic grievances (potholes, garbage, water supply) geographically and track real-time resolution status anonymously.
                </p>
              </div>
            </div>

            <div className="pt-4 flex items-center text-xs font-bold text-teal-600 dark:text-teal-400 group-hover:gap-2 gap-1.5 transition-all">
              <span>Access Citizen Portal</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </div>
        </motion.div>

        {/* Card 2: Authority Command */}
        <motion.div
          whileHover={{ y: -6, scale: 1.01 }}
          transition={{ duration: 0.2 }}
          onClick={() => onSelectRole('admin')}
          className="bg-white dark:bg-slate-900 border-2 border-transparent hover:border-indigo-500/60 dark:hover:border-indigo-400/50 rounded-3xl p-6 shadow-md hover:shadow-xl dark:shadow-slate-950/25 transition-all text-left flex flex-col justify-between cursor-pointer relative overflow-hidden group min-h-[300px]"
        >
          {/* Subtle gradient light background on hover */}
          <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
          
          <div className="relative z-10 space-y-4 flex-1 flex flex-col justify-between">
            <div className="space-y-4">
              {/* Icon */}
              <div className="w-12 h-12 bg-indigo-600/10 text-indigo-600 dark:bg-indigo-400/20 dark:text-indigo-400 rounded-2xl flex items-center justify-center shadow-sm">
                <ShieldAlert className="w-6 h-6" />
              </div>
              
              <div className="space-y-2">
                <h3 className="text-lg font-black tracking-tight text-slate-800 dark:text-slate-100 flex items-center justify-between">
                  Authority Command
                  <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 bg-indigo-600 text-white dark:bg-indigo-500/20 dark:text-indigo-400 rounded-md">
                    Verified
                  </span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  For administrative officers, BDOs, and department leads to oversee jurisdiction limits, reassign routes, and update resolution states.
                </p>
              </div>
            </div>

            <div className="pt-4 flex items-center text-xs font-bold text-indigo-600 dark:text-indigo-400 group-hover:gap-2 gap-1.5 transition-all">
              <span>Enter Administrative Suite</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </div>
        </motion.div>

        {/* Card 3: Worker Operations */}
        <motion.div
          whileHover={{ y: -6, scale: 1.01 }}
          transition={{ duration: 0.2 }}
          onClick={() => onSelectRole('worker')}
          className="bg-white dark:bg-slate-900 border-2 border-transparent hover:border-amber-500/60 dark:hover:border-amber-400/50 rounded-3xl p-6 shadow-md hover:shadow-xl dark:shadow-slate-950/25 transition-all text-left flex flex-col justify-between cursor-pointer relative overflow-hidden group min-h-[300px]"
        >
          {/* Subtle gradient light background on hover */}
          <div className="absolute inset-0 bg-gradient-to-br from-amber-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
          
          <div className="relative z-10 space-y-4 flex-1 flex flex-col justify-between">
            <div className="space-y-4">
              {/* Icon */}
              <div className="w-12 h-12 bg-amber-600/10 text-amber-600 dark:bg-amber-400/20 dark:text-amber-400 rounded-2xl flex items-center justify-center shadow-sm">
                <Wrench className="w-6 h-6" />
              </div>
              
              <div className="space-y-2">
                <h3 className="text-lg font-black tracking-tight text-slate-800 dark:text-slate-100 flex items-center justify-between">
                  Worker Dashboard
                  <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 bg-amber-600 text-white dark:bg-amber-500/20 dark:text-amber-400 rounded-md">
                    Active
                  </span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  For on-site workers and repair crews to receive, accept, execute, and upload visual proof of resolution for designated work assignments.
                </p>
              </div>
            </div>

            <div className="pt-4 flex items-center text-xs font-bold text-amber-600 dark:text-amber-400 group-hover:gap-2 gap-1.5 transition-all">
              <span>Access Worker Portal</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </div>
        </motion.div>

      </div>

      {/* Mini Brand Footer */}
      <div className="pt-4 text-center">
        <p className="text-[10px] uppercase tracking-widest font-bold text-slate-400 flex items-center gap-2 justify-center">
          <Compass className="w-3.5 h-3.5 animate-spin-slow" />
          BanMaska Civil Resolution System • Version 1.2
        </p>
      </div>
    </motion.div>
  );
}
