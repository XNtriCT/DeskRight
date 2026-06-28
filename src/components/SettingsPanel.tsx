/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  Settings, 
  Volume2, 
  VolumeX, 
  MessageSquare, 
  Sparkles, 
  AlertCircle, 
  ShieldAlert,
  Sliders,
  SlidersHorizontal
} from 'lucide-react';
import { PostureSettings } from '../types';

interface SettingsPanelProps {
  settings: PostureSettings;
  setSettings: React.Dispatch<React.SetStateAction<PostureSettings>>;
}

export default function SettingsPanel({ settings, setSettings }: SettingsPanelProps) {
  
  const updateSetting = <K extends keyof PostureSettings>(key: K, value: PostureSettings[K]) => {
    setSettings((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  return (
    <div 
      id="posture-settings-panel"
      className="premium-card p-6 relative overflow-hidden"
    >
      {/* Visual background element */}
      <div className="absolute -bottom-10 -left-10 w-24 h-24 bg-amber-500/5 rounded-full blur-2xl pointer-events-none" />

      {/* Title */}
      <div className="flex items-center space-x-3 mb-6 pb-4 border-b border-slate-800/60">
        <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/20 shadow-[0_0_10px_rgba(245,158,11,0.15)]">
          <Settings size={18} className="stroke-[2.5]" />
        </div>
        <div>
          <h3 className="font-display font-black text-slate-100 text-sm uppercase tracking-tight flex items-center">
            Tracking Diagnostics
          </h3>
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Tune sensitivity thresholds and alert levels</p>
        </div>
      </div>

      <div className="space-y-6">
        {/* Core Calibration Sensitivity */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-widest text-slate-400 flex items-center">
              <SlidersHorizontal size={13} className="mr-1.5 text-amber-500" />
              TOLERANCES
            </span>
            <span className="text-[9px] text-amber-500 bg-amber-950/40 px-2 py-0.5 rounded font-mono border border-amber-850/40 font-black uppercase tracking-wider">
              Gain: x{settings.sensitivity}
            </span>
          </div>

          {/* Sensitivity Slider */}
          <div>
            <div className="flex justify-between items-center mb-1 text-xs font-black uppercase text-slate-350">
              <span>Evaluation Speed/Gain</span>
              <span className="text-xs font-mono font-black">Level {settings.sensitivity}</span>
            </div>
            <input
              type="range"
              min="1"
              max="5"
              step="1"
              value={settings.sensitivity}
              onChange={(e) => updateSetting('sensitivity', parseInt(e.target.value))}
              className="w-full"
            />
          </div>

          {/* Slouch Tolerance Threshold */}
          <div>
            <div className="flex justify-between items-center mb-1 text-xs font-black uppercase text-slate-350">
              <span>Slouch Threshold (Max Deviation)</span>
              <span className="text-xs font-mono font-black">{settings.slouchThreshold}%</span>
            </div>
            <input
              type="range"
              min="10"
              max="60"
              step="5"
              value={settings.slouchThreshold}
              onChange={(e) => updateSetting('slouchThreshold', parseInt(e.target.value))}
              className="w-full"
            />
          </div>

          {/* Neck Slump Threshold */}
          <div>
            <div className="flex justify-between items-center mb-1 text-xs font-black uppercase text-slate-355">
              <span>Tech Neck Slump Threshold</span>
              <span className="text-xs font-mono font-black">{settings.neckSlumpThreshold}%</span>
            </div>
            <input
              type="range"
              min="10"
              max="60"
              step="5"
              value={settings.neckSlumpThreshold}
              onChange={(e) => updateSetting('neckSlumpThreshold', parseInt(e.target.value))}
              className="w-full"
            />
          </div>

          {/* Tilt Threshold */}
          <div>
            <div className="flex justify-between items-center mb-1 text-xs font-black uppercase text-slate-355">
              <span>Lateral Side-tilt Threshold</span>
              <span className="text-xs font-mono font-black">{settings.tiltThreshold}%</span>
            </div>
            <input
              type="range"
              min="5"
              max="45"
              step="5"
              value={settings.tiltThreshold}
              onChange={(e) => updateSetting('tiltThreshold', parseInt(e.target.value))}
              className="w-full"
            />
          </div>

          {/* Smart Typing Mode Toggle */}
          <div className="pt-4 border-t border-slate-900/60 flex items-center justify-between">
            <div>
              <span className="text-xs font-black uppercase text-slate-350 block">Smart Typing Mode</span>
              <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider block mt-0.5 max-w-[280px] leading-normal">
                Auto-mutes forward neck warnings when active typing is detected or when working in background windows
              </span>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={settings.muteNeckAlertsWhileTyping ?? true}
                onChange={(e) => updateSetting('muteNeckAlertsWhileTyping', e.target.checked)}
              />
              <div className="w-9 h-5 bg-slate-900 border border-slate-800 rounded-full peer peer-checked:after:translate-x-[16px] after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-slate-400 after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-gradient-to-r peer-checked:from-amber-400 peer-checked:to-amber-500 peer-checked:border-amber-300/30"></div>
            </label>
          </div>
        </div>

        {/* Audio Alerts Settings */}
        <div className="pt-4 border-t border-slate-900 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-widest text-slate-400 flex items-center">
              {settings.audioAlertsEnabled ? <Volume2 size={13} className="mr-1.5 text-amber-500" /> : <VolumeX size={13} className="mr-1.5 text-slate-505" />}
              HAPTIC AUDIO BEEPS
            </span>
            
            {/* Audio Toggle */}
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={settings.audioAlertsEnabled}
                onChange={(e) => updateSetting('audioAlertsEnabled', e.target.checked)}
              />
              <div className="w-9 h-5 bg-slate-900 border border-slate-800 rounded-full peer peer-checked:after:translate-x-[16px] after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-slate-400 after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-gradient-to-r peer-checked:from-amber-400 peer-checked:to-amber-500 peer-checked:border-amber-300/30"></div>
            </label>
          </div>

          {settings.audioAlertsEnabled && (
            <div className="space-y-1.5 animate-fadeIn">
              <div className="flex justify-between text-xs font-black uppercase text-slate-350">
                <span>Alert Synthesizer Volume</span>
                <span className="font-mono font-black">{settings.audioVolume}%</span>
              </div>
              <input
                type="range"
                min="10"
                max="100"
                value={settings.audioVolume}
                onChange={(e) => updateSetting('audioVolume', parseInt(e.target.value))}
                className="w-full"
              />
            </div>
          )}
        </div>

        {/* Custom Alarm Text Prompts */}
        <div className="pt-4 border-t border-slate-900 space-y-4">
          <span className="text-[11px] font-black uppercase tracking-widest text-slate-400 flex items-center">
            <MessageSquare size={13} className="mr-1.5 text-amber-500" />
            ALERT MESSAGE PROMPTS
          </span>

          {/* Friendly */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-black uppercase tracking-wider text-slate-450 flex items-center">
              <Sparkles size={11} className="mr-1 text-amber-500" />
              Level 1 (Friendly / Amber Warning)
            </label>
            <input
              type="text"
              value={settings.friendlyMessage}
              onChange={(e) => updateSetting('friendlyMessage', e.target.value)}
              className="w-full text-xs font-semibold bg-slate-900/40 border border-slate-800 focus:border-amber-500/50 focus:shadow-[0_0_12px_rgba(245,158,11,0.15)] rounded-xl px-4 py-2.5 text-slate-200 focus:outline-none transition-all duration-200"
            />
          </div>

          {/* Firm */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-black uppercase tracking-wider text-slate-450 flex items-center">
              <AlertCircle size={11} className="mr-1 text-amber-500" />
              Level 2 (Firm / Medium Severity Alert)
            </label>
            <input
              type="text"
              value={settings.firmMessage}
              onChange={(e) => updateSetting('firmMessage', e.target.value)}
              className="w-full text-xs font-semibold bg-slate-900/40 border border-slate-800 focus:border-amber-500/50 focus:shadow-[0_0_12px_rgba(245,158,11,0.15)] rounded-xl px-4 py-2.5 text-slate-200 focus:outline-none transition-all duration-200"
            />
          </div>

          {/* Commanding */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-black uppercase tracking-wider text-slate-455 flex items-center">
              <ShieldAlert size={11} className="mr-1 text-rose-500" />
              Level 3 (Commanding / Red Critical Alert)
            </label>
            <input
              type="text"
              value={settings.commandingMessage}
              onChange={(e) => updateSetting('commandingMessage', e.target.value)}
              className="w-full text-xs font-semibold bg-slate-900/40 border border-slate-800 focus:border-rose-500/50 focus:shadow-[0_0_12px_rgba(239,68,68,0.15)] rounded-xl px-4 py-2.5 text-slate-205 focus:outline-none transition-all duration-200"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
