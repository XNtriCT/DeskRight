/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  LayoutDashboard, 
  Settings, 
  Activity, 
  ShieldCheck, 
  Flame, 
  Clock, 
  HelpCircle, 
  Tv, 
  Sparkles, 
  Minimize2, 
  Maximize2, 
  AlertTriangle, 
  Heart,
  Volume2,
  Bell,
  Sliders,
  ShieldAlert,
  ArrowRight,
  Save,
  TrendingUp,
  History,
  Target as TargetIcon,
  ChevronRight,
  Plus,
  GlassWater
} from 'lucide-react';
import { PostureMetrics, PostureSettings, CalibrationData, PostureSeverity } from './types';
import PostureVisualizer from './components/PostureVisualizer';
import SettingsPanel from './components/SettingsPanel';
import PostureSimulator from './components/PostureSimulator';
import HudNotification from './components/HudNotification';
import { soundManager } from './utils/audio';
import logoUrl from '../logo.png';

export default function App() {
  
  // Posture metrics state (MediaPipe outputs)
  const [metrics, setMetrics] = useState<PostureMetrics>({
    slouchScore: 0,
    tiltScore: 0,
    neckSlumpScore: 0,
    overallDeviation: 0,
  });

  // Posture simulator state (when manual testing is active)
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [simulationMetrics, setSimulationMetrics] = useState<PostureMetrics>({
    slouchScore: 0,
    tiltScore: 0,
    neckSlumpScore: 0,
    overallDeviation: 0,
  });

  // Camera device state
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);

  // Calibration state (holds reference heights and widths)
  const [calibration, setCalibration] = useState<CalibrationData>({
    isValid: true, // Default to a standard baseline reference model so it runs instantly
    shoulderY: 0.55,
    noseY: 0.35,
    shoulderDistance: 0.28,
    headToShoulderDist: 0.2,
  });

  // Settings
  const [settings, setSettings] = useState<PostureSettings>({
    slouchThreshold: 20,
    tiltThreshold: 15,
    neckSlumpThreshold: 20,
    sensitivity: 3,
    audioAlertsEnabled: true,
    audioVolume: 50,
    friendlyMessage: "Hey! Let's sit up a bit straighter, shall we? You've got this!",
    firmMessage: "Please correct your posture now. Your spine will thank you.",
    commandingMessage: "CRITICAL POSTURE DEVIATION! Sit upright immediately!",
    muteNeckAlertsWhileTyping: true,
  });

  // Analytics Stats
  const [stats, setStats] = useState({
    sessionStartTime: Date.now(),
    warningsCount: 0,
    secondsActive: 0,
    healthySeconds: 0,
  });

  const [activeTab, setActiveTab] = useState<'monitor' | 'analytics'>('monitor');

  // Listen for Electron tray menu navigation requests
  useEffect(() => {
    const handleChangeTab = (e: Event) => {
      const customEvent = e as CustomEvent<'monitor' | 'analytics'>;
      if (customEvent.detail) {
        setActiveTab(customEvent.detail);
      }
    };
    window.addEventListener('change-tab', handleChangeTab);
    return () => window.removeEventListener('change-tab', handleChangeTab);
  }, []);

  // Typing Activity Monitor (Smart suppress forward neck tilts when typing)
  const lastTypeTimeRef = useRef<number>(0);

  useEffect(() => {
    const handleKeyDown = () => {
      lastTypeTimeRef.current = Date.now();
    };
    window.addEventListener('keydown', handleKeyDown, { passive: true });
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Selectable History and Targets state
  const [sessionHistory, setSessionHistory] = useState<{
    id: string;
    date: string;
    duration: number;
    alignmentScore: number;
    warningsCount: number;
    metrics?: { slouchAvg: number; neckSlumpAvg: number; tiltAvg: number };
  }[]>(() => {
    const saved = localStorage.getItem('deskright_session_history');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error("Error parsing saved session history:", e);
      }
    }
    return [
      {
        id: 'session-1',
        date: '28 Jun 2026 09:15',
        duration: 3600,
        alignmentScore: 88,
        warningsCount: 8,
        metrics: { slouchAvg: 14, neckSlumpAvg: 18, tiltAvg: 8 }
      },
      {
        id: 'session-2',
        date: '27 Jun 2026 14:30',
        duration: 7200,
        alignmentScore: 76,
        warningsCount: 22,
        metrics: { slouchAvg: 22, neckSlumpAvg: 25, tiltAvg: 12 }
      },
      {
        id: 'session-3',
        date: '26 Jun 2026 11:00',
        duration: 5400,
        alignmentScore: 92,
        warningsCount: 4,
        metrics: { slouchAvg: 8, neckSlumpAvg: 10, tiltAvg: 4 }
      }
    ];
  });

  // Save session history on changes
  useEffect(() => {
    localStorage.setItem('deskright_session_history', JSON.stringify(sessionHistory));
  }, [sessionHistory]);

  const [selectedSessionId, setSelectedSessionId] = useState<string>('session-active');
  const [reportTab, setReportTab] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('daily');
  
  interface Target {
    id: string;
    timeframe: 'session' | 'day' | 'week' | 'month' | 'year';
    type: 'alignment' | 'warnings';
    value: number;
    progress: number;
    status: 'in-progress' | 'achieved' | 'failed';
  }
  
  const [targets, setTargets] = useState<Target[]>([
    { id: 't1', timeframe: 'session', type: 'alignment', value: 90, progress: 100, status: 'in-progress' },
    { id: 't2', timeframe: 'day', type: 'warnings', value: 10, progress: 0, status: 'in-progress' },
    { id: 't3', timeframe: 'week', type: 'alignment', value: 85, progress: 88, status: 'achieved' }
  ]);

  const [newTargetTimeframe, setNewTargetTimeframe] = useState<'session' | 'day' | 'week' | 'month' | 'year'>('session');
  const [newTargetType, setNewTargetType] = useState<'alignment' | 'warnings'>('alignment');
  const [newTargetValue, setNewTargetValue] = useState<number>(85);


  // Timer for session duration and alignment diagnostics
  useEffect(() => {
    const interval = setInterval(() => {
      setStats((prev) => {
        const activeMetrics = isSimulating ? simulationMetrics : metrics;
        const isBad = activeMetrics.overallDeviation > 15;
        return {
          ...prev,
          secondsActive: prev.secondsActive + 1,
          healthySeconds: prev.healthySeconds + (isBad ? 0 : 1),
        };
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isSimulating, simulationMetrics, metrics]);

  // State for Desktop Notification HUD - Default to true for standalone PC application
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(true);
  const lastNotificationTimeRef = useRef<number>(0);

  // Auto-enable if permission is already granted or request it on mount (skip browser prompt in Electron standalone context)
  useEffect(() => {
    const isElectron = typeof (window as any).electronAPI !== 'undefined';
    if (isElectron) {
      setNotificationsEnabled(true);
      return;
    }
    
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') {
        setNotificationsEnabled(true);
      } else if (Notification.permission === 'default') {
        Notification.requestPermission().then(permission => {
          setNotificationsEnabled(permission === 'granted');
        });
      }
    }
  }, []);

  const toggleNotifications = async () => {
    const isElectron = typeof (window as any).electronAPI !== 'undefined';
    if (isElectron) {
      // Toggle directly in Electron standalone mode without browser checks or alerts
      setNotificationsEnabled(!notificationsEnabled);
      return;
    }

    if (!('Notification' in window)) {
      alert("This browser does not support desktop notifications.");
      return;
    }

    if (!notificationsEnabled) {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        setNotificationsEnabled(true);
      } else {
        alert("Desktop notification permissions were denied. Please enable permissions in your browser's address bar to activate notifications.");
      }
    } else {
      setNotificationsEnabled(false);
    }
  };

  // Water Reminder State (Persisted)
  const [waterReminderEnabled, setWaterReminderEnabled] = useState<boolean>(() => {
    const saved = localStorage.getItem('water_reminder_enabled');
    return saved ? saved === 'true' : false;
  });

  const [waterInterval, setWaterInterval] = useState<number>(() => {
    const saved = localStorage.getItem('water_reminder_interval');
    return saved ? parseInt(saved) : 60;
  });

  const [lastWaterTime, setLastWaterTime] = useState<number>(() => {
    const saved = localStorage.getItem('last_water_time');
    return saved ? parseInt(saved) : Date.now();
  });

  useEffect(() => {
    localStorage.setItem('water_reminder_enabled', String(waterReminderEnabled));
  }, [waterReminderEnabled]);

  useEffect(() => {
    localStorage.setItem('water_reminder_interval', String(waterInterval));
  }, [waterInterval]);

  useEffect(() => {
    localStorage.setItem('last_water_time', String(lastWaterTime));
  }, [lastWaterTime]);

  // Drink Water Reminder Loop (Checks every 1 second)
  useEffect(() => {
    if (!waterReminderEnabled) return;
    
    const checkInterval = setInterval(() => {
      const elapsed = Date.now() - lastWaterTime;
      const intervalMs = waterInterval * 60 * 1000;
      
      if (elapsed >= intervalMs) {
        // Trigger notification
        if (typeof (window as any).electronAPI !== 'undefined') {
          (window as any).electronAPI.sendNotification("DeskRight Hydration Alert", "Time to drink some water and take a quick stretch!");
        } else if ('Notification' in window && Notification.permission === 'granted') {
          new Notification("DeskRight Hydration Alert", {
            body: "Time to drink some water and take a quick stretch!",
            tag: 'deskright-water',
          });
        }
        
        // Play firm chime alert as well if volume is configured
        if (settings.audioAlertsEnabled) {
          soundManager.playChime('firm', settings.audioVolume);
        }
        
        setLastWaterTime(Date.now());
      }
    }, 1000);

    return () => clearInterval(checkInterval);
  }, [waterReminderEnabled, waterInterval, lastWaterTime, settings.audioAlertsEnabled, settings.audioVolume]);

  const getWaterCountdownString = () => {
    if (!waterReminderEnabled) return 'Disabled';
    const elapsed = Date.now() - lastWaterTime;
    const intervalMs = waterInterval * 60 * 1000;
    const remainingMs = intervalMs - elapsed;
    if (remainingMs <= 0) return 'Due now';
    
    const totalSeconds = Math.max(0, Math.floor(remainingMs / 1000));
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins}m ${secs}s`;
  };

  // Handle live warning triggers and audio chimes in Dashboard view
  const activeMetrics = isSimulating ? simulationMetrics : metrics;
  const overallDev = activeMetrics.overallDeviation;

  let severity = PostureSeverity.GOOD;
  let activeWarningMessage = '';
  let borderGlowColor = 'border-slate-800';
  let bannerBg = 'from-emerald-500/10 to-teal-500/5 border-emerald-500/20';

  if (activeMetrics.isSideMonitorActive) {
    severity = PostureSeverity.GOOD;
    activeWarningMessage = "DeskRight: Looking at side monitor (Ok)";
    borderGlowColor = 'border-cyan-500 shadow-[0_0_15px_rgba(6,182,212,0.25)]';
    bannerBg = 'from-cyan-500/15 via-teal-500/10 to-transparent border-cyan-500/20';
  } else if (overallDev >= 80) {
    severity = PostureSeverity.RED;
    activeWarningMessage = settings.commandingMessage;
    borderGlowColor = 'border-red-500 shadow-[0_0_15px_rgba(239,68,68,0.25)]';
    bannerBg = 'from-red-500/20 via-rose-500/15 to-transparent border-red-500/35';
  } else if (overallDev >= 50) {
    severity = PostureSeverity.FIRM;
    activeWarningMessage = settings.firmMessage;
    borderGlowColor = 'border-amber-500 shadow-[0_0_15px_rgba(245,158,11,0.2)]';
    bannerBg = 'from-amber-500/15 via-orange-500/10 to-transparent border-amber-500/30';
  } else if (overallDev >= 15) {
    severity = PostureSeverity.AMBER;
    activeWarningMessage = settings.friendlyMessage;
    borderGlowColor = 'border-amber-400/80 shadow-[0_0_12px_rgba(245,158,11,0.15)]';
    bannerBg = 'from-amber-400/10 via-yellow-500/5 to-transparent border-amber-400/20';
  }

  // Trigger floating HUD notifications if posture drops when user is working in another window or minimized
  useEffect(() => {
    if (severity !== PostureSeverity.GOOD && notificationsEnabled && (document.visibilityState === 'hidden' || !document.hasFocus())) {
      const now = Date.now();
      // Rate limit to once every 12 seconds to prevent spamming while in another tab
      if (now - lastNotificationTimeRef.current > 12000) {
        if (typeof (window as any).electronAPI !== 'undefined') {
          // Native standalone Electron IPC notification (always triggers, even when fully minimized/hidden in tray)
          (window as any).electronAPI.sendNotification("DeskRight Posture Alert", activeWarningMessage);
          lastNotificationTimeRef.current = now;
        } else if ('Notification' in window && Notification.permission === 'granted') {
          // Browser fallback
          new Notification("DeskRight Posture Alert", {
            body: activeWarningMessage,
            tag: 'deskright-alert',
            silent: true, // Chime already handles audio
          });
          lastNotificationTimeRef.current = now;
        }
      }
    }
  }, [severity, activeWarningMessage, notificationsEnabled]);

  // Increment warns count when transitioning to bad posture
  useEffect(() => {
    if (severity !== PostureSeverity.GOOD && !activeMetrics.isSideMonitorActive) {
      setStats(prev => ({ ...prev, warningsCount: prev.warningsCount + 1 }));
    }
  }, [severity, activeMetrics.isSideMonitorActive]);

  // Play audio alarm on state change
  useEffect(() => {
    if (!settings.audioAlertsEnabled || activeMetrics.isSideMonitorActive) return;

    if (severity === PostureSeverity.AMBER) {
      soundManager.playChime('amber', settings.audioVolume);
    } else if (severity === PostureSeverity.FIRM) {
      soundManager.playChime('firm', settings.audioVolume);
    } else if (severity === PostureSeverity.RED) {
      soundManager.playChime('red', settings.audioVolume);
    }
  }, [severity, settings.audioAlertsEnabled, settings.audioVolume, activeMetrics.isSideMonitorActive]);

  const healthyRatio = stats.secondsActive > 0 
    ? Math.round((stats.healthySeconds / stats.secondsActive) * 100) 
    : 100;

  // Format Elapsed Time
  const formatTime = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Save current active tracking session to history database
  const saveActiveSession = () => {
    if (stats.secondsActive < 5) {
      alert("Active tracking session is too short to complete and save. Run tracking for at least 5 seconds.");
      return;
    }

    const newSession = {
      id: `session-${Date.now()}`,
      date: new Date().toLocaleString('en-US', { 
        day: '2-digit', 
        month: 'short', 
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).replace(',', ''),
      duration: stats.secondsActive,
      alignmentScore: healthyRatio,
      warningsCount: stats.warningsCount,
      metrics: {
        slouchAvg: Math.round(activeMetrics.slouchScore),
        neckSlumpAvg: Math.round(activeMetrics.neckSlumpScore),
        tiltAvg: Math.round(activeMetrics.tiltScore),
      }
    };

    setSessionHistory(prev => [newSession, ...prev]);
    setSelectedSessionId(newSession.id); // View saved report automatically
    
    // Reset active stats
    setStats({
      sessionStartTime: Date.now(),
      warningsCount: 0,
      secondsActive: 0,
      healthySeconds: 0,
    });
    
    alert("Session successfully finalized and logged into Spine History!");
  };

  // Calculate reports dynamically based on actual sessionHistory data
  const dynamicReportData = useMemo(() => {
    const now = Date.now();
    const oneDay = 24 * 60 * 60 * 1000;
    
    const getReportForTimeframe = (timeLimitMs: number, label: string) => {
      const filtered = sessionHistory.filter(s => {
        const idParts = s.id.split('-');
        const timestamp = parseInt(idParts[1]) || (now - oneDay);
        return (now - timestamp) <= timeLimitMs;
      });

      if (filtered.length === 0) {
        return {
          alignment: 100,
          warnings: 0,
          slouchHours: 'None detected',
          assessment: `No archived sessions found for this ${label} period. Start tracking to generate reports.`,
          recommendation: 'Ensure camera tracking is active to record your spine metrics.',
          breakdown: { slouch: 0, neck: 0, tilt: 0 },
          trend: [100, 100, 100]
        };
      }

      const totalWarnings = filtered.reduce((acc, s) => acc + s.warningsCount, 0);
      const avgAlignment = Math.round(filtered.reduce((acc, s) => acc + s.alignmentScore, 0) / filtered.length);
      
      const totalSlouch = filtered.reduce((acc, s) => acc + (s.metrics?.slouchAvg || 0), 0);
      const totalNeck = filtered.reduce((acc, s) => acc + (s.metrics?.neckSlumpAvg || 0), 0);
      const totalTilt = filtered.reduce((acc, s) => acc + (s.metrics?.tiltAvg || 0), 0);
      
      const breakdown = {
        slouch: Math.round(totalSlouch / filtered.length),
        neck: Math.round(totalNeck / filtered.length),
        tilt: Math.round(totalTilt / filtered.length)
      };

      let recommendation = 'Maintain current ergonomic setup and schedule daily posture breaks.';
      if (breakdown.neck > breakdown.slouch && breakdown.neck > breakdown.tilt) {
        recommendation = 'Neck slump average is high. Adjust your monitor height up by 2 inches to reduce cervical stress.';
      } else if (breakdown.slouch > breakdown.neck && breakdown.slouch > breakdown.tilt) {
        recommendation = 'Slouching deviation is dominant. Perform 3 Chest Opener and Shoulder Blade stretches.';
      } else if (breakdown.tilt > 0) {
        recommendation = 'Shoulder tilt detected. Ensure your armrests are level and check sitting balance.';
      }

      let assessment = `Excellent long-term alignment index of ${avgAlignment}% across ${filtered.length} sessions. Keep it up!`;
      if (avgAlignment < 85) {
        assessment = `Alignment averaged ${avgAlignment}% across ${filtered.length} sessions. Slouching dips were detected during fatigue hours.`;
      }

      const slouchHours = totalWarnings > 0 ? 'Accumulating during peak work blocks' : 'None detected';
      const trend = filtered.slice(0, 8).map(s => s.alignmentScore).reverse();

      return {
        alignment: avgAlignment,
        warnings: totalWarnings,
        slouchHours,
        assessment,
        recommendation,
        breakdown,
        trend: trend.length >= 2 ? trend : [...trend, avgAlignment]
      };
    };

    return {
      daily: getReportForTimeframe(oneDay, 'daily'),
      weekly: getReportForTimeframe(7 * oneDay, 'weekly'),
      monthly: getReportForTimeframe(30 * oneDay, 'monthly'),
      yearly: getReportForTimeframe(365 * oneDay, 'yearly')
    };
  }, [sessionHistory]);

  const reportData = dynamicReportData[reportTab];

  // Active Session details mapping
  const activeSessionStats = {
    id: 'session-active',
    date: 'Active Session (Current)',
    duration: stats.secondsActive,
    alignmentScore: healthyRatio,
    warningsCount: stats.warningsCount,
    metrics: {
      slouchAvg: Math.round(activeMetrics.slouchScore),
      neckSlumpAvg: Math.round(activeMetrics.neckSlumpScore),
      tiltAvg: Math.round(activeMetrics.tiltScore),
    }
  };

  const allSessions = [activeSessionStats, ...sessionHistory];
  const selectedSession = allSessions.find(s => s.id === selectedSessionId) || activeSessionStats;

  // Sync session goals with current live stats
  const updatedTargets = targets.map(t => {
    if (t.timeframe === 'session') {
      if (t.type === 'alignment') {
        const met = healthyRatio >= t.value;
        return { ...t, progress: healthyRatio, status: met ? 'achieved' as const : 'in-progress' as const };
      } else {
        const exceeded = stats.warningsCount > t.value;
        return { ...t, progress: stats.warningsCount, status: exceeded ? 'failed' as const : 'in-progress' as const };
      }
    }
    return t;
  });

  return (
    <div className="min-h-screen premium-bg text-slate-100 flex font-sans antialiased selection:bg-amber-500/35 selection:text-white overflow-x-hidden relative">
      
      {/* Corner HUD Notification Overlay (futuristic HUD alerts) */}
      <HudNotification
        severity={severity}
        message={activeWarningMessage}
        deviation={overallDev}
        metrics={activeMetrics}
        settings={settings}
      />

      {/* 1. Cyber Side Navigation Rail */}
      <aside className="w-64 bg-slate-950/60 border-r border-slate-900 flex flex-col justify-between shrink-0 relative z-30 backdrop-blur-md">
        <div className="p-6">
          
          {/* Brand Logo using logo.png */}
          <div className="flex items-center space-x-3 mb-10">
            <img 
              src={logoUrl} 
              alt="DeskRight Logo" 
              className="w-12 h-12 object-contain hover:scale-105 transition-transform duration-200 shrink-0 cursor-pointer" 
              onClick={() => setActiveTab('monitor')}
            />
            <div>
              <h1 className="font-display font-black text-xl text-slate-100 leading-none tracking-tighter uppercase">
                DESK<span className="text-amber-500">RIGHT</span>
              </h1>
              <span className="text-[8px] font-mono font-black tracking-widest text-slate-400 uppercase">
                SKELETAL TRACKING
              </span>
            </div>
          </div>

          {/* Navigation Links */}
          <div className="mb-4">
            <span className="text-[10px] uppercase tracking-widest text-slate-500 font-bold mb-3 block">Navigation</span>
            <nav className="space-y-3">
              <button
                onClick={() => setActiveTab('monitor')}
                className={`w-full px-4 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all duration-200 flex items-center space-x-3 border ${
                  activeTab === 'monitor'
                    ? 'bg-gradient-to-br from-amber-500 to-amber-600 text-slate-950 border-amber-400 shadow-[0_4px_12px_rgba(245,158,11,0.2)]'
                    : 'text-slate-300 hover:text-white bg-slate-900/40 hover:bg-slate-900/70 border-slate-800/40'
                }`}
              >
                <LayoutDashboard size={16} />
                <span>Diagnostics</span>
              </button>

              <button
                onClick={() => setActiveTab('analytics')}
                className={`w-full px-4 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all duration-200 flex items-center space-x-3 border ${
                  activeTab === 'analytics'
                    ? 'bg-gradient-to-br from-amber-500 to-amber-600 text-slate-950 border-amber-400 shadow-[0_4px_12px_rgba(245,158,11,0.2)]'
                    : 'text-slate-300 hover:text-white bg-slate-900/40 hover:bg-slate-900/70 border-slate-800/40'
                }`}
              >
                <Flame size={16} />
                <span>Biometrics</span>
              </button>
            </nav>
          </div>

          {/* Drink Water Reminder Section */}
          <div className="px-4 mb-4">
            <div className="p-4 bg-slate-900/30 rounded-2xl border border-slate-800/40 backdrop-blur-sm">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center space-x-2">
                  <GlassWater className={`transition-colors duration-300 ${waterReminderEnabled ? 'text-cyan-400 animate-pulse' : 'text-slate-500'}`} size={16} />
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-100">Hydration Alert</span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={waterReminderEnabled} 
                    onChange={() => setWaterReminderEnabled(!waterReminderEnabled)}
                    className="sr-only peer" 
                  />
                  <div className="w-7 h-3.5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-slate-500 after:border-slate-400 after:border after:rounded-full after:h-2.5 after:w-2.5 after:transition-all peer-checked:bg-cyan-500 peer-checked:after:bg-white"></div>
                </label>
              </div>

              <p className="text-[9px] text-slate-400 leading-normal mb-2.5">
                Friendly reminders to keep you hydrated and active.
              </p>

              {waterReminderEnabled && (
                <div className="space-y-2 pt-2 border-t border-slate-800/60">
                  <div className="flex justify-between text-[9px] text-slate-400 font-bold uppercase tracking-wider">
                    <span>Interval</span>
                    <span className="font-mono text-cyan-400 font-black">{waterInterval} min</span>
                  </div>
                  <input
                    type="range"
                    min="15"
                    max="180"
                    step="15"
                    value={waterInterval}
                    onChange={(e) => setWaterInterval(parseInt(e.target.value))}
                    className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                  />
                  <div className="text-center pt-1.5 border-t border-slate-900/40">
                    <span className="text-[8px] text-slate-500 block uppercase font-black tracking-wider">Next reminder in</span>
                    <span className="text-[10px] font-mono font-black text-cyan-400/90 mt-0.5 block">{getWaterCountdownString()}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Desktop Notifications Toggle Footer */}
        <div className="p-4 border-t border-slate-900 bg-slate-950/40">
          <div className="p-4 bg-slate-900/30 rounded-2xl border border-slate-800/60 text-center backdrop-blur-sm">
            <Bell className={`mx-auto mb-2 ${notificationsEnabled ? 'text-amber-500' : 'text-slate-500'}`} size={18} />
            <span className="block text-xs font-black uppercase tracking-tight text-slate-100">Desktop Alerts</span>
            <p className="text-[10px] text-slate-400 mt-1.5 leading-normal">
              Receive notifications in the system tray when posture deviation is detected.
            </p>
            <button
              onClick={toggleNotifications}
              className={`mt-4 w-full py-2.5 btn-3d-${notificationsEnabled ? 'danger' : 'primary'} text-xs flex items-center justify-center space-x-1.5`}
            >
              <span>{notificationsEnabled ? 'Disable Alerts' : 'Enable Alerts'}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* 2. Main Content Stage */}
      <main className="flex-1 flex flex-col relative min-w-0">
        
        {/* Top Header */}
        <header className="border-b border-slate-900 px-8 py-5 flex items-center justify-between shrink-0 relative z-20 bg-slate-950/20 backdrop-blur-md">
          <div>
            <h2 className="text-3xl font-black tracking-tight leading-none uppercase">
              {activeTab === 'monitor' ? (
                <>
                  DIAGNOSTIC <span className="outline-text">CONSOLE</span>
                </>
              ) : (
                <>
                  SPINE <span className="outline-text">ANALYTICS</span>
                </>
              )}
            </h2>
            <p className="text-xs text-slate-400 font-bold uppercase mt-1 tracking-wider">
              {activeTab === 'monitor' 
                ? 'Compare skeletal poses against calibrated baseline' 
                : 'Measuring continuous spine alignment indices'}
            </p>
          </div>

          {/* Quick Stats Header widget */}
          <div className="flex flex-wrap items-center gap-4">
            <button
              onClick={toggleNotifications}
              title="Toggle floating corner HUD overlay warnings"
              className={`flex items-center space-x-2.5 border px-4 py-2 rounded-xl cursor-pointer transition-all duration-200 ${
                notificationsEnabled 
                  ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.15)]' 
                  : 'bg-slate-900/40 border-slate-800/60 text-slate-400 hover:text-slate-350'
              }`}
            >
              <Bell size={16} className={notificationsEnabled ? "animate-bounce" : ""} />
              <div className="text-left">
                <span className="block text-[8px] text-slate-500 font-black tracking-wider leading-none">CORNER HUD</span>
                <span className="text-xs font-black uppercase tracking-tight">
                  {notificationsEnabled ? 'ENABLED' : 'DISABLED'}
                </span>
              </div>
            </button>

            <div className="flex items-center space-x-2.5 bg-slate-900/40 border border-slate-800/60 px-4 py-2 rounded-xl backdrop-blur-sm">
              <Clock size={16} className="text-amber-500" />
              <div>
                <span className="block text-[8px] text-slate-500 font-black tracking-wider leading-none">TRACK TIME</span>
                <span className="text-xs font-mono font-black text-slate-200">{formatTime(stats.secondsActive)}</span>
              </div>
            </div>

            <div className="flex items-center space-x-2.5 bg-slate-900/40 border border-slate-800/60 px-4 py-2 rounded-xl backdrop-blur-sm">
              <ShieldCheck size={16} className="text-emerald-500" />
              <div>
                <span className="block text-[8px] text-slate-500 font-black tracking-wider leading-none">ALIGNMENT SCORE</span>
                <span className="text-xs font-mono font-black text-emerald-400">{healthyRatio}%</span>
              </div>
            </div>
          </div>
        </header>

        {/* Page Content Tabs */}
        <div className="flex-1 p-8 overflow-y-auto">
          {activeTab === 'monitor' ? (
            /* Diagnostic Monitor Tab */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              
              {/* Left Side Visualizers (8 columns) */}
              <div className="lg:col-span-7 flex flex-col space-y-8">
                
                {/* Real Camera Pose Visualizer */}
                <PostureVisualizer
                  isSimulating={isSimulating}
                  setIsSimulating={setIsSimulating}
                  simulationMetrics={simulationMetrics}
                  metrics={metrics}
                  setMetrics={setMetrics}
                  calibration={calibration}
                  setCalibration={setCalibration}
                  settings={settings}
                  isCameraActive={isCameraActive}
                  setIsCameraActive={setIsCameraActive}
                  lastTypeTimeRef={lastTypeTimeRef}
                />

                {/* Simulator Tester console */}
                <PostureSimulator
                  isSimulating={isSimulating}
                  setIsSimulating={setIsSimulating}
                  simulationMetrics={simulationMetrics}
                  setSimulationMetrics={setSimulationMetrics}
                />
              </div>

              {/* Right Side Settings & Stats cards (5 columns) */}
              <div className="lg:col-span-5 flex flex-col space-y-8">
                
                {/* Real-time Spine Diagnostics HUD */}
                <div className="premium-card p-6 relative overflow-hidden">
                  <h3 className="font-display font-black text-slate-100 uppercase tracking-tight text-sm flex items-center mb-5 pb-3 border-b border-slate-800/60">
                    <Activity size={18} className="text-amber-500 mr-2 stroke-[2.5]" />
                    BIOMETRIC INDICATORS
                  </h3>

                  <div className="grid grid-cols-2 gap-4">
                    
                    {/* Live slouch card */}
                    <div className="p-4 bg-slate-900/40 border border-slate-800/60 rounded-2xl">
                      <span className="block text-[9px] text-slate-400 font-black uppercase tracking-wider">Slouch Index</span>
                      <span className={`text-2xl font-black block mt-1 ${activeMetrics.slouchScore > settings.slouchThreshold ? 'text-amber-500' : 'text-slate-300'}`}>
                        {activeMetrics.slouchScore.toFixed(0)}%
                      </span>
                      <span className="text-[9px] text-slate-500 mt-1 block uppercase font-bold">Limit: {settings.slouchThreshold}%</span>
                    </div>

                    {/* Live Tech-neck card */}
                    <div className="p-4 bg-slate-900/40 border border-slate-800/60 rounded-2xl">
                      <span className="block text-[9px] text-slate-400 font-black uppercase tracking-wider">Tech Neck</span>
                      <span className={`text-2xl font-black block mt-1 ${activeMetrics.neckSlumpScore > settings.neckSlumpThreshold ? 'text-amber-500' : 'text-slate-300'}`}>
                        {activeMetrics.neckSlumpScore.toFixed(0)}%
                      </span>
                      <span className="text-[9px] text-slate-500 mt-1 block uppercase font-bold">Limit: {settings.neckSlumpThreshold}%</span>
                    </div>

                    {/* Live Shoulder slant card */}
                    <div className="p-4 bg-slate-900/40 border border-slate-800/60 rounded-2xl col-span-2">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-[9px] text-slate-400 font-black uppercase tracking-wider">Spine Lateral Tilt</span>
                        <span className={`text-xs font-black uppercase ${activeMetrics.tiltScore > settings.tiltThreshold ? 'text-rose-500' : 'text-emerald-400'}`}>
                          {activeMetrics.tiltScore > settings.tiltThreshold ? 'Tilted' : 'Level'}
                        </span>
                      </div>
                      
                      {/* Interactive miniature level line bubble */}
                      <div className="w-full bg-slate-950/60 h-6 rounded-xl overflow-hidden border border-slate-800/60 relative flex items-center justify-center">
                        <div className="w-0.5 h-full bg-slate-800 absolute" />
                        <div 
                          style={{ transform: `translateX(${((activeMetrics.tiltScore * (Math.sin(overallDev) > 0 ? 1 : -1)) / 100) * 80}px)` }}
                          className={`w-4 h-4 rounded-full transition-transform duration-300 shadow-md ${
                            activeMetrics.tiltScore > settings.tiltThreshold ? 'bg-amber-500 glow-amber' : 'bg-emerald-500 shadow-emerald-500/30'
                          }`}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Diagnostics and threshold adjustments */}
                <SettingsPanel
                  settings={settings}
                  setSettings={setSettings}
                />
              </div>

            </div>
          ) : (
            /* Biometric Analytics Tab - Premium interactive version */
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start animate-fadeIn">
              
              {/* Left Column: Selectable history sidebar */}
              <div className="md:col-span-4 flex flex-col space-y-6">
                <div className="premium-card p-5">
                  <div className="flex items-center space-x-2 mb-4 pb-2.5 border-b border-slate-800/60">
                    <History className="text-amber-500" size={18} />
                    <h3 className="font-display font-black text-slate-100 text-sm uppercase tracking-tight">Session History</h3>
                  </div>
                  
                  <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                    {allSessions.map((session) => (
                      <button
                        key={session.id}
                        onClick={() => setSelectedSessionId(session.id)}
                        className={`w-full text-left p-3.5 rounded-xl border transition-all duration-200 ${
                          selectedSessionId === session.id
                            ? 'bg-slate-900/80 border-amber-500/60 text-slate-100 shadow-[0_4px_12px_rgba(245,158,11,0.05)]'
                            : 'bg-slate-950/30 border-slate-900/60 text-slate-400 hover:text-slate-200 hover:border-slate-800'
                        }`}
                      >
                        <div className="flex justify-between items-start">
                          <span className="text-[11px] font-black tracking-wider block font-mono">
                            {session.date}
                          </span>
                          <span className={`text-[9px] font-black uppercase font-mono px-1.5 py-0.5 rounded ${
                            session.id === 'session-active' 
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                              : 'bg-slate-900 text-slate-400 border border-slate-850'
                          }`}>
                            {session.id === 'session-active' ? 'Live' : 'Saved'}
                          </span>
                        </div>
                        
                        <div className="flex items-center justify-between mt-3 text-[10px] text-slate-400">
                          <span className="font-medium">Dur: {formatTime(session.duration)}</span>
                          <span className={`font-black ${
                            session.alignmentScore >= 85 ? 'text-emerald-400' : session.alignmentScore >= 60 ? 'text-amber-400' : 'text-rose-500'
                          }`}>
                            Score: {session.alignmentScore}%
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Targets Quick Panel */}
                <div className="premium-card p-5">
                  <div className="flex items-center space-x-2 mb-4 pb-2.5 border-b border-slate-800/60">
                    <TargetIcon className="text-amber-500" size={18} />
                    <h3 className="font-display font-black text-slate-100 text-sm uppercase tracking-tight">Active Goals</h3>
                  </div>

                  <div className="space-y-4">
                    {updatedTargets.map((t) => (
                      <div key={t.id} className="p-3 bg-slate-900/40 border border-slate-800/60 rounded-xl space-y-2">
                        <div className="flex justify-between text-[10px]">
                          <span className="font-black uppercase text-slate-400 tracking-wider">
                            {t.timeframe} Goal
                          </span>
                          <span className={`font-black uppercase tracking-widest text-[8px] px-1.5 py-0.5 rounded font-mono ${
                            t.status === 'achieved' ? 'bg-emerald-500/10 text-emerald-450 border border-emerald-500/20' :
                            t.status === 'failed' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' :
                            'bg-amber-500/10 text-amber-450 border border-amber-500/20 animate-pulse'
                          }`}>
                            {t.status}
                          </span>
                        </div>
                        
                        <div className="text-xs font-bold text-slate-350">
                          {t.type === 'alignment' 
                            ? `Maintain > ${t.value}% posture alignment`
                            : `Limit slouch warnings to under ${t.value}`}
                        </div>

                        {/* Goal Progress gauge */}
                        <div className="space-y-1">
                          <div className="h-1 bg-slate-950 rounded-full overflow-hidden">
                            <div 
                              className={`h-full ${t.status === 'failed' ? 'bg-rose-600 shadow-[0_0_8px_#ef4444]' : 'bg-amber-500 shadow-[0_0_8px_#f59e0b]'}`}
                              style={{ width: `${Math.min(100, (t.progress / t.value) * 100)}%` }}
                            />
                          </div>
                          <div className="flex justify-between text-[8px] font-mono text-slate-500">
                            <span>Progress: {t.progress.toFixed(0)}{t.type === 'alignment' ? '%' : ''}</span>
                            <span>Target: {t.value}{t.type === 'alignment' ? '%' : ''}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Add New Target Form */}
                  <div className="mt-5 pt-4 border-t border-slate-900 space-y-3">
                    <span className="block text-[9px] font-black uppercase tracking-widest text-slate-400">Set New Target</span>
                    
                    <div className="grid grid-cols-2 gap-2">
                      <select 
                        value={newTargetTimeframe}
                        onChange={(e) => setNewTargetTimeframe(e.target.value as any)}
                        className="bg-slate-900 border border-slate-800 text-[10px] rounded-lg px-2.5 py-1.5 text-slate-200 focus:outline-none"
                      >
                        <option value="session">Session</option>
                        <option value="day">Day</option>
                        <option value="week">Week</option>
                        <option value="month">Month</option>
                        <option value="year">Year</option>
                      </select>

                      <select 
                        value={newTargetType}
                        onChange={(e) => setNewTargetType(e.target.value as any)}
                        className="bg-slate-900 border border-slate-800 text-[10px] rounded-lg px-2.5 py-1.5 text-slate-200 focus:outline-none"
                      >
                        <option value="alignment">Alignment %</option>
                        <option value="warnings">Warnings count</option>
                      </select>
                    </div>

                    <div className="flex items-center space-x-2">
                      <input 
                        type="number"
                        value={newTargetValue}
                        onChange={(e) => setNewTargetValue(parseInt(e.target.value) || 0)}
                        className="w-full bg-slate-900 border border-slate-800 text-xs rounded-lg px-2.5 py-1.5 text-slate-200 font-mono text-center focus:outline-none"
                        placeholder="Target value"
                      />
                      <button
                        onClick={() => {
                          const newT: Target = {
                            id: 't-' + Date.now(),
                            timeframe: newTargetTimeframe,
                            type: newTargetType,
                            value: newTargetValue,
                            progress: 0,
                            status: 'in-progress'
                          };
                          setTargets([...targets, newT]);
                        }}
                        className="p-1.5 btn-3d-cyan text-xs rounded-lg flex items-center justify-center shrink-0"
                      >
                        <Plus size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Central Dashboard Area (Selected Session details & Reports tabs) */}
              <div className="md:col-span-8 flex flex-col space-y-8">
                
                {/* 1. Details of the Selected Session */}
                <div className="premium-card p-6">
                  <div className="flex justify-between items-center mb-6 pb-3 border-b border-slate-800/60">
                    <div>
                      <h4 className="font-display font-black text-slate-100 text-lg uppercase tracking-tight">
                        {selectedSession.id === 'session-active' ? 'Active Session Diagnostics' : 'Session Report Details'}
                      </h4>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">
                        {selectedSession.date}
                      </p>
                    </div>
                    
                    <div className="flex items-center space-x-3">
                      {selectedSession.id === 'session-active' ? (
                        <>
                          <button
                            onClick={saveActiveSession}
                            className="px-3.5 py-1.5 btn-3d-cyan text-[10px] font-black uppercase flex items-center space-x-1.5"
                            title="Log current tracking stats to permanent history"
                          >
                            <Save size={12} />
                            <span>Complete & Save</span>
                          </button>
                          <span className="text-[9px] font-mono tracking-widest bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-3 py-1.5 rounded-xl uppercase font-black">
                            LIVE
                          </span>
                        </>
                      ) : (
                        <span className="text-[9px] font-mono tracking-widest bg-amber-500/10 border border-amber-500/20 text-amber-500 px-3 py-1.5 rounded-xl uppercase font-black">
                          ARCHIVED
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Stat boxes */}
                  <div className="grid grid-cols-3 gap-4 mb-6">
                    <div className="p-4 bg-slate-900/30 border border-slate-800/40 rounded-xl">
                      <span className="block text-[9px] text-slate-500 font-black uppercase tracking-wider">Alignment Index</span>
                      <span className="text-3xl font-black text-emerald-450 block mt-1">
                        {selectedSession.alignmentScore}%
                      </span>
                    </div>

                    <div className="p-4 bg-slate-900/30 border border-slate-800/40 rounded-xl">
                      <span className="block text-[9px] text-slate-500 font-black uppercase tracking-wider">Slouch Warnings</span>
                      <span className="text-3xl font-black text-rose-500 block mt-1">
                        {selectedSession.warningsCount}
                      </span>
                    </div>

                    <div className="p-4 bg-slate-900/30 border border-slate-800/40 rounded-xl">
                      <span className="block text-[9px] text-slate-500 font-black uppercase tracking-wider">Duration</span>
                      <span className="text-3xl font-black text-amber-500 block mt-1 font-mono">
                        {formatTime(selectedSession.duration)}
                      </span>
                    </div>
                  </div>

                  {/* Posture Breakdown indicators */}
                  <div>
                    <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Postural Stress Breakdown</h5>
                    
                    <div className="space-y-4">
                      {/* Slouch */}
                      <div>
                        <div className="flex justify-between text-[11px] font-bold text-slate-355 mb-1">
                          <span>Slouch Ratio (Shoulder Height Drop)</span>
                          <span>{selectedSession.metrics.slouchAvg}%</span>
                        </div>
                        <div className="h-2 w-full bg-slate-950 rounded-full overflow-hidden border border-slate-900">
                          <div 
                            className="h-full bg-amber-550 shadow-[0_0_6px_#d97706]" 
                            style={{ width: `${selectedSession.metrics.slouchAvg}%` }} 
                          />
                        </div>
                      </div>

                      {/* Tech Neck */}
                      <div>
                        <div className="flex justify-between text-[11px] font-bold text-slate-355 mb-1">
                          <span>Forward Neck Slump (Tech Neck)</span>
                          <span>{selectedSession.metrics.neckSlumpAvg}%</span>
                        </div>
                        <div className="h-2 w-full bg-slate-950 rounded-full overflow-hidden border border-slate-900">
                          <div 
                            className="h-full bg-amber-550 shadow-[0_0_6px_#d97706]" 
                            style={{ width: `${selectedSession.metrics.neckSlumpAvg}%` }} 
                          />
                        </div>
                      </div>

                      {/* Lateral Tilt */}
                      <div>
                        <div className="flex justify-between text-[11px] font-bold text-slate-355 mb-1">
                          <span>Spine Lateral Tilt</span>
                          <span>{selectedSession.metrics.tiltAvg}%</span>
                        </div>
                        <div className="h-2 w-full bg-slate-955 rounded-full overflow-hidden border border-slate-900">
                          <div 
                            className="h-full bg-amber-555 shadow-[0_0_6px_#d97706]" 
                            style={{ width: `${selectedSession.metrics.tiltAvg}%` }} 
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. Spine Reports (Daily, Weekly, Monthly, Yearly tabs) */}
                <div className="premium-card p-6">
                  
                  {/* Tabs */}
                  <div className="flex justify-between items-center mb-6 pb-3 border-b border-slate-800/60">
                    <div>
                      <h4 className="font-display font-black text-slate-100 text-base uppercase tracking-tight">Ergonomic Spine Reports</h4>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">Aggregate posture indices over extended periods</p>
                    </div>

                    <div className="flex items-center space-x-1.5 bg-slate-950/80 p-1 rounded-xl border border-slate-900">
                      {(['daily', 'weekly', 'monthly', 'yearly'] as const).map((period) => (
                        <button
                          key={period}
                          onClick={() => setReportTab(period)}
                          className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all duration-200 cursor-pointer ${
                            reportTab === period
                              ? 'bg-amber-500 text-slate-950 font-black shadow-[0_2px_8px_rgba(245,158,11,0.25)]'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {period}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Report summary content */}
                  <div className="space-y-6">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-4 bg-slate-900/30 border border-slate-850 rounded-xl">
                        <span className="block text-[9px] text-slate-500 font-black uppercase tracking-wider">Average Alignment</span>
                        <span className="text-3xl font-black text-emerald-440 block mt-1">{reportData.alignment}%</span>
                      </div>
                      
                      <div className="p-4 bg-slate-900/30 border border-slate-850 rounded-xl">
                        <span className="block text-[9px] text-slate-500 font-black uppercase tracking-wider">Total Warnings</span>
                        <span className="text-3xl font-black text-rose-500 block mt-1">{reportData.warnings}</span>
                      </div>
                    </div>

                    {/* Time-of-day slouch hours */}
                    <div className="p-4 bg-amber-550/5 border border-amber-500/20 rounded-xl flex items-center justify-between">
                      <div>
                        <span className="text-[9px] text-amber-500 font-black uppercase tracking-wider block">Peak Posture Deviation Period</span>
                        <span className="text-xs font-bold text-slate-200 mt-1 block">{reportData.slouchHours}</span>
                      </div>
                      <TrendingUp size={24} className="text-amber-500 opacity-60" />
                    </div>

                    {/* Progress graphs bars */}
                    <div>
                      <span className="block text-[9px] text-slate-500 font-black uppercase tracking-widest mb-3">Skeletal Health Trend Over Time</span>
                      <div className="flex items-end justify-between h-20 px-4 bg-slate-955 border border-slate-900 rounded-xl pt-4">
                        {reportData.trend.map((val, idx) => (
                          <div key={idx} className="flex flex-col items-center flex-1 space-y-1.5">
                            <div 
                              className="w-4 bg-gradient-to-t from-amber-600 to-amber-400 rounded-t shadow-[0_0_6px_rgba(245,158,11,0.2)]"
                              style={{ height: `${(val / 100) * 45}px` }}
                              title={`Alignment score: ${val}%`}
                            />
                            <span className="text-[7px] font-mono text-slate-500 uppercase">
                              {reportTab === 'daily' ? `H${idx + 1}` : 
                               reportTab === 'weekly' ? `Day${idx + 1}` : 
                               reportTab === 'monthly' ? `W${idx + 1}` : `M${idx * 2 + 1}`}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Diagnostic Assessment */}
                    <div className="p-4 bg-slate-900/50 border border-slate-800/80 rounded-xl space-y-1.5">
                      <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Clinical Assessment</span>
                      <p className="text-xs text-slate-300 font-medium leading-relaxed">
                        {reportData.assessment}
                      </p>
                    </div>

                    {/* Physical stretches suggestions */}
                    <div className="p-4 bg-cyan-950/10 border border-cyan-500/15 rounded-xl space-y-2">
                      <span className="text-[10px] font-black uppercase tracking-widest text-cyan-400">Ergonomic Recommendation</span>
                      <p className="text-xs text-slate-200 font-bold">
                        {reportData.recommendation}
                      </p>
                      <div className="text-[10px] text-slate-400 leading-normal font-medium">
                        These exercises target cervical spine relief, neck extensor stretching, and lumbar support adjustments to offset fatigue during peak periods.
                      </div>
                    </div>

                  </div>
                </div>

              </div>

            </div>
          )}
        </div>
      </main>

    </div>
  );
}
