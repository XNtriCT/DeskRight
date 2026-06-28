/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ShieldAlert, AlertTriangle, Activity, Sparkles } from 'lucide-react';
import { PostureMetrics, PostureSeverity, PostureSettings } from '../types';

interface HudNotificationProps {
  severity: PostureSeverity;
  message: string;
  deviation: number;
  metrics: PostureMetrics;
  settings: PostureSettings;
}

export default function HudNotification({
  severity,
  message,
  deviation,
  metrics,
  settings,
}: HudNotificationProps) {
  if (severity === PostureSeverity.GOOD && !metrics.isSideMonitorActive) return null;

  // Determine HUD aesthetics based on severity
  let title = 'SYSTEM OK';
  let borderClass = 'border-cyan-500/40 text-cyan-400 hud-border-cyan';
  let badgeBg = 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30';
  let icon = <Sparkles className="animate-pulse" size={18} />;
  let severityLabel = 'MONITORING';

  if (metrics.isSideMonitorActive) {
    title = 'SIDE LOOK WAIVED';
    borderClass = 'border-cyan-500/40 text-cyan-400 hud-border-cyan';
    badgeBg = 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30';
    icon = <Activity size={18} />;
    severityLabel = 'SIDE VIEW';
  } else if (severity === PostureSeverity.RED) {
    title = 'CRITICAL ALIGNMENT ALERT';
    borderClass = 'border-rose-500/60 text-rose-400 hud-border-red';
    badgeBg = 'bg-rose-500/30 text-rose-300 border-rose-500/40';
    icon = <ShieldAlert className="animate-bounce" size={18} />;
    severityLabel = 'SEV 3 - COMMANDING';
  } else if (severity === PostureSeverity.FIRM) {
    title = 'POSTURE CORRECTION ALERT';
    borderClass = 'border-amber-500/50 text-amber-400 hud-border-amber';
    badgeBg = 'bg-amber-500/25 text-amber-300 border-amber-500/30';
    icon = <AlertTriangle className="animate-pulse" size={18} />;
    severityLabel = 'SEV 2 - FIRM';
  } else if (severity === PostureSeverity.AMBER) {
    title = 'ERGONOMIC REMINDER';
    borderClass = 'border-amber-400/40 text-amber-400 hud-border-amber';
    badgeBg = 'bg-amber-400/20 text-amber-300 border-amber-400/30';
    icon = <AlertTriangle size={18} />;
    severityLabel = 'SEV 1 - FRIENDLY';
  }

  return (
    <div 
      className={`fixed top-6 right-6 z-50 w-80 rounded-2xl border backdrop-blur-md bg-slate-950/70 p-5 ${borderClass} shadow-2xl animate-scaleUp overflow-hidden hud-scanline`}
      style={{
        boxShadow: severity === PostureSeverity.RED 
          ? '0 20px 40px -10px rgba(239, 68, 68, 0.25), inset 0 0 15px rgba(239, 68, 68, 0.1)' 
          : '0 20px 40px -10px rgba(245, 158, 11, 0.15), inset 0 0 15px rgba(245, 158, 11, 0.05)'
      }}
    >
      {/* Decorative moving scanning laser sweep */}
      <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-current to-transparent opacity-60 animate-pulse" />

      {/* Futuristic HUD Header */}
      <div className="flex items-center justify-between mb-3.5 pb-2 border-b border-white/5">
        <div className="flex items-center space-x-2">
          {icon}
          <span className="text-[10px] font-black tracking-widest font-mono uppercase text-slate-300">
            {title}
          </span>
        </div>
        <span className={`text-[8px] font-black font-mono tracking-widest px-2 py-0.5 rounded border uppercase ${badgeBg}`}>
          {severityLabel}
        </span>
      </div>

      {/* Main warning message */}
      <div className="mb-4">
        <p className="text-xs font-bold leading-normal text-slate-100 font-display italic">
          "{message}"
        </p>
      </div>

      {/* Micro Metrics dials inside the HUD */}
      <div className="space-y-2 pt-2.5 border-t border-white/5">
        <div className="flex justify-between text-[9px] font-mono tracking-wider text-slate-400 font-black uppercase">
          <span>Overall Deviation</span>
          <span className="text-slate-100 font-bold">{deviation.toFixed(0)}%</span>
        </div>
        
        {/* Deviation mini progress bar */}
        <div className="h-1.5 w-full bg-slate-900 rounded-full overflow-hidden border border-white/5">
          <div 
            className={`h-full transition-all duration-300 rounded-full ${
              severity === PostureSeverity.RED ? 'bg-rose-600' : 'bg-amber-500'
            }`}
            style={{ width: `${deviation}%` }}
          />
        </div>

        {/* Individual metrics micro bars */}
        {!metrics.isSideMonitorActive && (
          <div className="grid grid-cols-3 gap-2 pt-1">
            {/* Slouch */}
            <div>
              <div className="flex justify-between text-[8px] font-mono text-slate-500 leading-none mb-0.5">
                <span>Slouch</span>
                <span className={metrics.slouchScore > settings.slouchThreshold ? 'text-amber-400 font-bold' : ''}>
                  {metrics.slouchScore.toFixed(0)}%
                </span>
              </div>
              <div className="h-1 bg-slate-900 rounded-full overflow-hidden">
                <div 
                  className={`h-full ${metrics.slouchScore > settings.slouchThreshold ? 'bg-amber-500' : 'bg-slate-700'}`}
                  style={{ width: `${metrics.slouchScore}%` }}
                />
              </div>
            </div>

            {/* Neck */}
            <div>
              <div className="flex justify-between text-[8px] font-mono text-slate-500 leading-none mb-0.5">
                <span>Neck</span>
                <span className={metrics.neckSlumpScore > settings.neckSlumpThreshold ? 'text-amber-400 font-bold' : ''}>
                  {metrics.neckSlumpScore.toFixed(0)}%
                </span>
              </div>
              <div className="h-1 bg-slate-900 rounded-full overflow-hidden">
                <div 
                  className={`h-full ${metrics.neckSlumpScore > settings.neckSlumpThreshold ? 'bg-amber-500' : 'bg-slate-700'}`}
                  style={{ width: `${metrics.neckSlumpScore}%` }}
                />
              </div>
            </div>

            {/* Tilt */}
            <div>
              <div className="flex justify-between text-[8px] font-mono text-slate-500 leading-none mb-0.5">
                <span>Tilt</span>
                <span className={metrics.tiltScore > settings.tiltThreshold ? 'text-amber-400 font-bold' : ''}>
                  {metrics.tiltScore.toFixed(0)}%
                </span>
              </div>
              <div className="h-1 bg-slate-900 rounded-full overflow-hidden">
                <div 
                  className={`h-full ${metrics.tiltScore > settings.tiltThreshold ? 'bg-amber-500' : 'bg-slate-700'}`}
                  style={{ width: `${metrics.tiltScore}%` }}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
