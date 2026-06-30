/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { motion } from 'motion/react';
import { Database, ShieldCheck, Play, Bell, Info, Copy, Check, Sparkles } from 'lucide-react';
import { POSTGRES_DDL_SCHEMAS } from '../data/db-schemas';
import { DistrictId } from '../types';

interface NotificationLog {
  id: string;
  senderDistrict: DistrictId;
  receiverDistrict: DistrictId;
  token: string;
  message: string;
  timestamp: string;
  success: boolean;
}

export default function SchemaExplorer() {
  const [activeTab, setActiveTab] = useState<'issues' | 'secured' | 'trigger'>('issues');
  const [copied, setCopied] = useState(false);

  // Trigger Simulation States
  const [simDistrict, setSimDistrict] = useState<DistrictId>('Khurda');
  const [logs, setLogs] = useState<NotificationLog[]>([
    {
      id: 'log-1',
      senderDistrict: 'Khurda',
      receiverDistrict: 'Khurda',
      token: 'anon_token_7b9d',
      message: 'Trigger Executed: Status update of "Potholes" set to "Resolved". User in Khurda notified.',
      timestamp: new Date().toLocaleTimeString(),
      success: true,
    },
    {
      id: 'log-2',
      senderDistrict: 'Khurda',
      receiverDistrict: 'Angul',
      token: 'anon_token_3a4f',
      message: 'Evaluation Blocked: User district_id "Angul" does not match trigger source "Khurda". Notification discarded.',
      timestamp: new Date().toLocaleTimeString(),
      success: false,
    }
  ]);

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const executeTriggerSimulation = () => {
    const time = new Date().toLocaleTimeString();
    
    // Simulate query:
    const matchLog: NotificationLog = {
      id: `log-${Math.random()}`,
      senderDistrict: simDistrict,
      receiverDistrict: simDistrict,
      token: simDistrict === 'Khurda' ? 'anon_token_1f3c' : 'anon_token_5e6a',
      message: `Trigger Executed: Database matching completed. Dispatched resolution notice to "${simDistrict}" municipal pool.`,
      timestamp: time,
      success: true
    };

    const blockLog: NotificationLog = {
      id: `log-${Math.random()}`,
      senderDistrict: simDistrict,
      receiverDistrict: simDistrict === 'Khurda' ? 'Angul' : 'Khurda',
      token: simDistrict === 'Khurda' ? 'anon_token_5e6a' : 'anon_token_1f3c',
      message: `Evaluation Blocked: Prevented bleed. Discarded dispatch to "${simDistrict === 'Khurda' ? 'Angul' : 'Khurda'}" municipal pool.`,
      timestamp: time,
      success: false
    };

    setLogs((prev) => [matchLog, blockLog, ...prev.slice(0, 6)]);
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-sm max-w-4xl mx-auto pb-12 text-slate-900 dark:text-slate-50">
      {/* Header section */}
      <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-teal-600 dark:text-teal-400" />
            <h3 className="font-bold text-base tracking-tight">PostgreSQL Relational Blueprints</h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Audit and verify the Citizen Anonymity Layer and boundary notification trigger isolation logic.
          </p>
        </div>

        {/* SQL Copy code */}
        <button
          id="copy-sql-btn"
          onClick={() => {
            const currentSQL =
              activeTab === 'issues'
                ? POSTGRES_DDL_SCHEMAS.issuesTable
                : activeTab === 'secured'
                ? POSTGRES_DDL_SCHEMAS.securedUsersTable
                : POSTGRES_DDL_SCHEMAS.boundaryTrigger;
            handleCopy(currentSQL);
          }}
          className="text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-850 px-3 py-2 rounded-xl text-slate-700 dark:text-slate-300 font-semibold cursor-pointer transition-all flex items-center gap-1.5 shadow-sm"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4 text-emerald-500" />
              SQL Copied!
            </>
          ) : (
            <>
              <Copy className="w-4 h-4" />
              Copy Current DDL SQL
            </>
          )}
        </button>
      </div>

      {/* TABS Selection */}
      <div className="border-b border-slate-100 dark:border-slate-800 flex bg-slate-50/50 dark:bg-slate-950/20 px-4 text-xs">
        <button
          id="tab-schema-issues"
          onClick={() => setActiveTab('issues')}
          className={`py-3.5 px-4 font-bold transition-all border-b-2 cursor-pointer ${
            activeTab === 'issues'
              ? 'border-teal-600 text-teal-600 dark:border-teal-400 dark:text-teal-400 font-bold'
              : 'border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
          }`}
        >
          1. Public Issues Table DDL (No PII)
        </button>
        <button
          id="tab-schema-secured"
          onClick={() => setActiveTab('secured')}
          className={`py-3.5 px-4 font-bold transition-all border-b-2 cursor-pointer ${
            activeTab === 'secured'
              ? 'border-teal-600 text-teal-600 dark:border-teal-400 dark:text-teal-400'
              : 'border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
          }`}
        >
          2. Secured Audit Table DDL (AES-256)
        </button>
        <button
          id="tab-schema-trigger"
          onClick={() => setActiveTab('trigger')}
          className={`py-3.5 px-4 font-bold transition-all border-b-2 cursor-pointer ${
            activeTab === 'trigger'
              ? 'border-teal-600 text-teal-600 dark:border-teal-400 dark:text-teal-400'
              : 'border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
          }`}
        >
          3. Boundary Notification Trigger
        </button>
      </div>

      {/* CODE DISPLAY PANEL */}
      <div className="grid grid-cols-1 lg:grid-cols-10 gap-6 p-6">
        {/* Left 6 Columns - Syntax Highlight Display */}
        <div className="lg:col-span-6 space-y-3">
          <div className="bg-slate-950 rounded-2xl p-4 overflow-x-auto border border-slate-900 font-mono text-[10px] leading-relaxed text-emerald-400 max-h-[380px] overflow-y-auto">
            <pre>
              {activeTab === 'issues' && POSTGRES_DDL_SCHEMAS.issuesTable}
              {activeTab === 'secured' && POSTGRES_DDL_SCHEMAS.securedUsersTable}
              {activeTab === 'trigger' && POSTGRES_DDL_SCHEMAS.boundaryTrigger}
            </pre>
          </div>
          <p className="text-[10px] text-slate-400 flex items-start gap-1.5">
            <Info className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
            <span>
              {activeTab === 'issues' && 'The Issues table enforces separation by logging only the randomized anon_token. No emails, names, or mobile numbers can enter this ledger.'}
              {activeTab === 'secured' && 'The Secured_Users table sits in a restricted schema (secure_audit) accessible only to decryption-authorized auditing protocols. All sensitive columns store AES-256 byte segments.'}
              {activeTab === 'trigger' && 'This trigger function runs inside the PostgreSQL engine automatically, targeting only the unique anon_token mapping matching the district_id, securing boundary boundaries.'}
            </span>
          </p>
        </div>

        {/* Right 4 Columns - Interactive Trigger Simulator Sandbox */}
        <div className="lg:col-span-4 bg-slate-50 dark:bg-slate-950 p-5 rounded-2xl border border-slate-100 dark:border-slate-800 flex flex-col justify-between h-full min-h-[380px]">
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h4 className="text-xs font-bold uppercase text-slate-400 flex items-center gap-1">
                <ShieldCheck className="w-4 h-4 text-teal-600" />
                Boundary Trigger Sandbox
              </h4>
              <span className="text-[8px] font-bold bg-teal-500/10 text-teal-600 px-2 py-0.5 rounded uppercase">
                Interactive
              </span>
            </div>

            <p className="text-[10px] text-slate-500 leading-normal">
              Test how the backend trigger query coordinates municipal events: setting an issue to "Resolved" must only trigger notifications for citizens in that specific district.
            </p>

            {/* Simulated trigger inputs */}
            <div className="space-y-3 pt-2">
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-slate-400 uppercase">Trigger Source District</label>
                <div className="flex gap-2">
                  <button
                    id="sim-khurda-btn"
                    onClick={() => setSimDistrict('Khurda')}
                    className={`py-1.5 px-3 rounded-lg text-[10px] font-bold border transition-all flex-1 cursor-pointer ${
                      simDistrict === 'Khurda'
                        ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/20 text-teal-600'
                        : 'border-slate-200 dark:border-slate-800 text-slate-500 bg-white dark:bg-slate-900'
                    }`}
                  >
                    Khurda District
                  </button>
                  <button
                    id="sim-angul-btn"
                    onClick={() => setSimDistrict('Angul')}
                    className={`py-1.5 px-3 rounded-lg text-[10px] font-bold border transition-all flex-1 cursor-pointer ${
                      simDistrict === 'Angul'
                        ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/20 text-teal-600'
                        : 'border-slate-200 dark:border-slate-800 text-slate-500 bg-white dark:bg-slate-900'
                    }`}
                  >
                    Angul District
                  </button>
                </div>
              </div>

              <button
                id="execute-sim-btn"
                onClick={executeTriggerSimulation}
                className="w-full bg-teal-600 hover:bg-teal-500 text-white font-bold py-2 px-3 rounded-xl text-[10px] tracking-wide cursor-pointer transition-all flex items-center justify-center gap-1.5 shadow-sm active:scale-95"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Update Status to 'Resolved'
              </button>
            </div>
          </div>

          {/* Trigger Event Logs Feed */}
          <div className="space-y-2 pt-4 border-t border-slate-200/60 dark:border-slate-800/60 flex-1 flex flex-col justify-end">
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block flex items-center gap-1">
              <Bell className="w-3 h-3 text-teal-600 animate-swing" />
              Trigger Logs Feed ({simDistrict === 'Khurda' ? 'Khurda updates' : 'Angul updates'})
            </span>

            <div className="space-y-1.5 max-h-[160px] overflow-y-auto font-mono text-[8px] leading-relaxed text-slate-400">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className={`p-2 rounded border leading-normal flex flex-col gap-0.5 ${
                    log.success
                      ? 'bg-teal-500/5 border-teal-500/10 text-slate-600 dark:text-slate-300'
                      : 'bg-red-500/5 border-red-500/10 text-slate-400'
                  }`}
                >
                  <div className="flex justify-between items-center text-[7px] font-bold">
                    <span className={log.success ? 'text-teal-600' : 'text-slate-400'}>
                      {log.success ? '✓ DISPATCHED' : '✖ SHIELDED'}
                    </span>
                    <span className="text-slate-500">{log.timestamp}</span>
                  </div>
                  <p className="font-semibold text-slate-700 dark:text-slate-200">{log.message}</p>
                  <p className="text-[7px]">Recipient Hash: {log.token} • Area Bound: {log.receiverDistrict.toUpperCase()}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
