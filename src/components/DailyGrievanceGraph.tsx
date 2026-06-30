/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Calendar, ChevronLeft, ChevronRight, BarChart3, TrendingUp } from 'lucide-react';
import { Issue } from '../types';

interface DailyGrievanceGraphProps {
  issues: Issue[];
}

type RangeOption = '7d' | '14d' | '30d' | '60d';

export default function DailyGrievanceGraph({ issues }: DailyGrievanceGraphProps) {
  const [range, setRange] = useState<RangeOption>('30d');
  const [hoveredBar, setHoveredBar] = useState<{
    date: string;
    formattedDate: string;
    count: number;
    x: number;
    y: number;
  } | null>(null);

  // Pagination / Scroll state (days offset from today)
  const [scrollOffset, setScrollOffset] = useState<number>(0);

  // We define "today" based on the system's active date context: June 30, 2026.
  const today = useMemo(() => new Date('2026-06-30T12:00:00Z'), []);

  // Compute the list of dates to show based on selected range and scroll offset
  const dateList = useMemo(() => {
    const dates: string[] = [];
    const daysToShow = range === '7d' ? 7 : range === '14d' ? 14 : range === '30d' ? 30 : 60;
    
    // We walk backwards from today (modified by scroll offset)
    for (let i = daysToShow - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setUTCDate(today.getUTCDate() - i - scrollOffset);
      const year = d.getUTCFullYear();
      const month = String(d.getUTCMonth() + 1).padStart(2, '0');
      const day = String(d.getUTCDate()).padStart(2, '0');
      dates.push(`${year}-${month}-${day}`);
    }
    return dates;
  }, [range, scrollOffset, today]);

  // Map issues into grievance counts per day
  const dailyCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    
    // Initialize empty counts for all dates in range
    dateList.forEach(date => {
      counts[date] = 0;
    });

    // Populate counts from scoped issues
    issues.forEach(issue => {
      if (issue.timestamp) {
        const issueDate = issue.timestamp.slice(0, 10);
        if (counts[issueDate] !== undefined) {
          counts[issueDate] += 1;
        }
      }
    });

    return dateList.map(date => {
      const dObj = new Date(date + 'T12:00:00Z');
      const formattedDate = dObj.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC'
      });
      return {
        date,
        formattedDate,
        count: counts[date] || 0
      };
    });
  }, [dateList, issues]);

  // Find the maximum count to scale the bars
  const maxCount = useMemo(() => {
    const maxVal = Math.max(...dailyCounts.map(item => item.count), 0);
    // Return at least 5 for gridline scaling
    return maxVal === 0 ? 5 : Math.ceil(maxVal * 1.2);
  }, [dailyCounts]);

  const handleScrollLeft = () => {
    const increment = range === '7d' ? 7 : range === '14d' ? 14 : range === '30d' ? 30 : 60;
    setScrollOffset(prev => prev + increment);
  };

  const handleScrollRight = () => {
    const increment = range === '7d' ? 7 : range === '14d' ? 14 : range === '30d' ? 30 : 60;
    setScrollOffset(prev => Math.max(0, prev - increment));
  };

  const handleResetScroll = () => {
    setScrollOffset(0);
  };

  // SVG Chart Geometry
  const width = 800;
  const height = 220;
  const paddingLeft = 35;
  const paddingRight = 15;
  const paddingTop = 20;
  const paddingBottom = 25;

  const chartWidth = width - paddingLeft - paddingRight;
  const chartHeight = height - paddingTop - paddingBottom;

  // Total count in current range
  const totalInPeriod = useMemo(() => {
    return dailyCounts.reduce((acc, curr) => acc + curr.count, 0);
  }, [dailyCounts]);

  // Average per day in current range
  const avgPerDay = useMemo(() => {
    if (dailyCounts.length === 0) return 0;
    return (totalInPeriod / dailyCounts.length).toFixed(1);
  }, [totalInPeriod, dailyCounts]);

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm space-y-4">
      {/* Header Panel */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-teal-50 dark:bg-teal-950 text-teal-600 dark:text-teal-400 rounded-lg">
              <BarChart3 className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-sm tracking-tight text-slate-800 dark:text-slate-100">
              Daily Grievance Lodgement Trend
            </h3>
          </div>
          <p className="text-xs text-slate-400">
            Chronological report tracking patterns within your jurisdiction bounds.
          </p>
        </div>

        {/* Date Filters & Scrolling Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Range Buttons */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-250/20">
            {(['7d', '14d', '30d', '60d'] as RangeOption[]).map(opt => (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  setRange(opt);
                  setScrollOffset(0); // Reset scroll when range changes
                }}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase transition-all cursor-pointer ${
                  range === opt
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {opt === '7d' ? '7 Days' : opt === '14d' ? '14 Days' : opt === '30d' ? '30 Days' : '60 Days'}
              </button>
            ))}
          </div>

          {/* Scrolling buttons */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleScrollLeft}
              title="Scroll Back in Time"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-950 cursor-pointer text-slate-600 dark:text-slate-350"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            
            {scrollOffset > 0 && (
              <button
                type="button"
                onClick={handleResetScroll}
                className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-950 cursor-pointer text-[9px] font-bold text-teal-650 dark:text-teal-400"
              >
                Today
              </button>
            )}

            <button
              type="button"
              onClick={handleScrollRight}
              disabled={scrollOffset === 0}
              title="Scroll Forward in Time"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-950 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed text-slate-600 dark:text-slate-350"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Summary KPI Inline stats */}
      <div className="grid grid-cols-3 gap-2.5 bg-slate-50 dark:bg-slate-950 p-3 rounded-2xl border border-slate-100 dark:border-slate-800 text-xs">
        <div className="text-center sm:text-left sm:pl-4 border-r border-slate-200/50 dark:border-slate-800/50">
          <p className="text-[10px] text-slate-400 font-medium">Total Registered</p>
          <p className="text-sm font-bold text-teal-600 dark:text-teal-400">
            {totalInPeriod} {totalInPeriod === 1 ? 'grievance' : 'grievances'}
          </p>
        </div>
        <div className="text-center sm:text-left sm:pl-4 border-r border-slate-200/50 dark:border-slate-800/50">
          <p className="text-[10px] text-slate-400 font-medium">Daily Frequency</p>
          <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
            {avgPerDay} / day
          </p>
        </div>
        <div className="text-center sm:text-left sm:pl-4 flex flex-col justify-center">
          <p className="text-[10px] text-slate-400 font-medium">Reporting Range</p>
          <p className="text-[10px] font-mono font-bold text-slate-500 dark:text-slate-400 truncate">
            {dailyCounts[0]?.formattedDate} - {dailyCounts[dailyCounts.length - 1]?.formattedDate}
          </p>
        </div>
      </div>

      {/* SVG Interactive Chart Canvas */}
      <div className="relative">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible select-none"
        >
          {/* Horizontal Gridlines & Y-Axis values */}
          {Array.from({ length: 4 }).map((_, i) => {
            const ratio = i / 3;
            const y = paddingTop + chartHeight * (1 - ratio);
            const val = Math.round(maxCount * ratio);

            return (
              <g key={i} className="opacity-40 dark:opacity-20">
                <line
                  x1={paddingLeft}
                  y1={y}
                  x2={width - paddingRight}
                  y2={y}
                  stroke="currentColor"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                  className="text-slate-300 dark:text-slate-700"
                />
                <text
                  x={paddingLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="text-[10px] font-mono fill-slate-400 dark:fill-slate-500 font-semibold"
                >
                  {val}
                </text>
              </g>
            );
          })}

          {/* Interactive Bars */}
          {dailyCounts.map((item, idx) => {
            const barWidth = Math.max(2, chartWidth / dailyCounts.length - 4);
            const x = paddingLeft + idx * (chartWidth / dailyCounts.length) + 2;
            const barHeight = maxCount > 0 ? (item.count / maxCount) * chartHeight : 0;
            const y = paddingTop + chartHeight - barHeight;

            const isHovered = hoveredBar?.date === item.date;

            // X-Axis Date Labels spacing depending on density
            const labelInterval =
              range === '7d' ? 1 : range === '14d' ? 2 : range === '30d' ? 5 : 10;
            const showLabel = idx % labelInterval === 0 || idx === dailyCounts.length - 1;

            return (
              <g key={item.date}>
                {/* Visual Bar Accent */}
                <rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={Math.max(barHeight, 0)}
                  rx={Math.min(4, barWidth / 2)}
                  className={`transition-all duration-200 cursor-pointer ${
                    isHovered
                      ? 'fill-teal-500 shadow-md filter brightness-110'
                      : item.count > 0
                      ? 'fill-teal-600/85 dark:fill-teal-500/70'
                      : 'fill-slate-100 dark:fill-slate-950'
                  }`}
                  onMouseEnter={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setHoveredBar({
                      date: item.date,
                      formattedDate: item.formattedDate,
                      count: item.count,
                      x: x + barWidth / 2,
                      y: y - 8
                    });
                  }}
                  onMouseLeave={() => setHoveredBar(null)}
                />

                {/* Micro circle accent at the peak of active bars */}
                {item.count > 0 && (
                  <circle
                    cx={x + barWidth / 2}
                    cy={y}
                    r={isHovered ? 3.5 : 2}
                    className={`transition-colors pointer-events-none ${
                      isHovered ? 'fill-white' : 'fill-teal-400'
                    }`}
                  />
                )}

                {/* X-axis label */}
                {showLabel && (
                  <text
                    x={x + barWidth / 2}
                    y={height - paddingBottom + 16}
                    textAnchor="middle"
                    className="text-[9px] font-semibold font-mono fill-slate-400 dark:fill-slate-500"
                  >
                    {item.formattedDate}
                  </text>
                )}
              </g>
            );
          })}

          {/* Baseline X-axis Line */}
          <line
            x1={paddingLeft}
            y1={height - paddingBottom}
            x2={width - paddingRight}
            y2={height - paddingBottom}
            stroke="currentColor"
            strokeWidth="1.5"
            className="text-slate-200 dark:text-slate-800"
          />
        </svg>

        {/* Hover Tooltip Overlay with Framer Motion */}
        <AnimatePresence>
          {hoveredBar && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 5 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 5 }}
              transition={{ duration: 0.1 }}
              style={{
                position: 'absolute',
                left: `${(hoveredBar.x / width) * 100}%`,
                top: `${(hoveredBar.y / height) * 100}%`,
                transform: 'translate(-50%, -100%)',
              }}
              className="pointer-events-none z-30 mb-2 whitespace-nowrap bg-slate-900 text-white dark:bg-white dark:text-slate-950 p-2.5 rounded-xl shadow-xl border border-slate-800 dark:border-slate-200 text-center flex flex-col space-y-0.5"
            >
              <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 font-mono tracking-wider">
                {hoveredBar.formattedDate}
              </span>
              <span className="text-xs font-black flex items-center gap-1 justify-center">
                <TrendingUp className="w-3 h-3 text-teal-400 dark:text-teal-600 shrink-0" />
                {hoveredBar.count} {hoveredBar.count === 1 ? 'Grievance' : 'Grievances'}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
