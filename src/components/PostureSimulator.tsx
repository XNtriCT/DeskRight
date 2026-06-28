/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Sliders, HelpCircle, Sparkles, CheckCircle } from 'lucide-react';
import { PostureMetrics } from '../types';

interface PostureSimulatorProps {
  isSimulating: boolean;
  setIsSimulating: (sim: boolean) => void;
  simulationMetrics: PostureMetrics;
  setSimulationMetrics: React.Dispatch<React.SetStateAction<PostureMetrics>>;
}

export default function PostureSimulator({
  isSimulating,
  setIsSimulating,
  simulationMetrics,
  setSimulationMetrics,
}: PostureSimulatorProps) {
  const handleSliderChange = (key: keyof PostureMetrics, val: number) => {
    setSimulationMetrics((prev) => {
      const next = { ...prev, [key]: val };
      // Recalculate combined overall deviation
      const overall = Math.max(next.slouchScore, next.tiltScore, next.neckSlumpScore);
      return { ...next, overallDeviation: overall };
    });
  };

  return (
    <div 
      id="posture-simulator-card" 
      className="premium-card p-6 relative overflow-hidden"
    >
      {/* Decorative gradient aura */}
      <div className="absolute -top-12 -right-12 w-24 h-24 bg-amber-500/5 rounded-full blur-2xl pointer-events-none" />

      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center space-x-3">
          <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/20 shadow-[0_0_10px_rgba(245,158,11,0.15)]">
            <Sliders size={18} className="stroke-[2.5]" />
          </div>
          <div>
            <h3 className="font-display font-black text-slate-100 text-sm uppercase tracking-tight flex items-center">
              Posture Simulator
              <Sparkles size={14} className="ml-1.5 text-amber-500 animate-pulse" />
            </h3>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Test progressive alert popups instantly</p>
          </div>
        </div>

        {/* Toggle Switch */}
        <label className="relative inline-flex items-center cursor-pointer">
          <input
            type="checkbox"
            className="sr-only peer"
            checked={isSimulating}
            onChange={(e) => setIsSimulating(e.target.checked)}
          />
          <div className="w-11 h-6 bg-slate-900 border border-slate-800 rounded-full peer peer-checked:peer-checked:after:translate-x-[20px] after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-slate-400 peer-checked:after:bg-slate-950 after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-gradient-to-r peer-checked:from-amber-400 peer-checked:to-amber-500 peer-checked:border-amber-300/30"></div>
          <span className="ml-2.5 text-xs font-black uppercase tracking-widest text-slate-300 select-none">
            {isSimulating ? 'Active' : 'Off'}
          </span>
        </label>
      </div>

      {!isSimulating ? (
        <div className="bg-slate-900/30 border border-slate-850 rounded-2xl p-5 text-center">
          <HelpCircle className="mx-auto text-slate-500 mb-2" size={24} />
          <p className="text-xs text-slate-300 font-bold uppercase tracking-wider leading-relaxed max-w-xs mx-auto">
            Enable the simulator above to preview the posture correction alerts without camera feeds!
          </p>
        </div>
      ) : (
        <div className="space-y-4 animate-fadeIn">
          {/* Slouch Metric Slider */}
          <div>
            <div className="flex justify-between items-center mb-1 text-xs font-black uppercase text-slate-350">
              <span className="flex items-center">
                Slouch Deviation
                <span className="ml-1 text-[9px] bg-slate-900 border border-slate-800 text-slate-400 px-1.5 py-0.5 rounded font-black">Roll</span>
              </span>
              <span className={`font-mono font-black ${simulationMetrics.slouchScore > 50 ? 'text-rose-500' : simulationMetrics.slouchScore > 15 ? 'text-amber-500' : 'text-emerald-400'}`}>
                {simulationMetrics.slouchScore}%
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={simulationMetrics.slouchScore}
              onChange={(e) => handleSliderChange('slouchScore', parseInt(e.target.value))}
              className="w-full"
            />
          </div>

          {/* Neck Slump Slider */}
          <div>
            <div className="flex justify-between items-center mb-1 text-xs font-black uppercase text-slate-355">
              <span className="flex items-center">
                Neck Protrusion
                <span className="ml-1 text-[9px] bg-slate-900 border border-slate-800 text-slate-400 px-1.5 py-0.5 rounded font-black">Tech Neck</span>
              </span>
              <span className={`font-mono font-black ${simulationMetrics.neckSlumpScore > 50 ? 'text-rose-500' : simulationMetrics.neckSlumpScore > 15 ? 'text-amber-400' : 'text-emerald-400'}`}>
                {simulationMetrics.neckSlumpScore}%
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={simulationMetrics.neckSlumpScore}
              onChange={(e) => handleSliderChange('neckSlumpScore', parseInt(e.target.value))}
              className="w-full"
            />
          </div>

          {/* Tilt Metric Slider */}
          <div>
            <div className="flex justify-between items-center mb-1 text-xs font-black uppercase text-slate-355">
              <span className="flex items-center">
                Shoulder / Head Tilt
                <span className="ml-1 text-[9px] bg-slate-900 border border-slate-800 text-slate-400 px-1.5 py-0.5 rounded font-black">Alignment</span>
              </span>
              <span className={`font-mono font-black ${simulationMetrics.tiltScore > 50 ? 'text-rose-500' : simulationMetrics.tiltScore > 15 ? 'text-amber-400' : 'text-emerald-400'}`}>
                {simulationMetrics.tiltScore}%
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={simulationMetrics.tiltScore}
              onChange={(e) => handleSliderChange('tiltScore', parseInt(e.target.value))}
              className="w-full"
            />
          </div>

          {/* Severity gauge footer */}
          <div className="pt-4 border-t border-slate-900 flex items-center justify-between text-[11px] text-slate-400">
            <span className="font-bold uppercase tracking-wider text-[9px]">Overall Simulation Deviation:</span>
            <span className={`font-mono font-black px-2.5 py-1 rounded text-xs ${
              simulationMetrics.overallDeviation >= 80 ? 'bg-rose-500/10 border border-rose-500/20 text-rose-400 font-black' :
              simulationMetrics.overallDeviation >= 50 ? 'bg-amber-600/10 border border-amber-600/20 text-amber-400 font-black' :
              simulationMetrics.overallDeviation >= 15 ? 'bg-amber-450/10 border border-amber-400/20 text-amber-400 font-black' :
              'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-black'
            }`}>
              {simulationMetrics.overallDeviation}% ({
                simulationMetrics.overallDeviation >= 80 ? 'Severe (Red)' :
                simulationMetrics.overallDeviation >= 50 ? 'Firm (Orange)' :
                simulationMetrics.overallDeviation >= 15 ? 'Warning (Amber)' :
                'Perfect (Green)'
              })
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
