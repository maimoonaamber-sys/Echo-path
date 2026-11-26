/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Mic, Play, Square, Volume2} from 'lucide-react';
import {TopBar} from './components/TopBar';
import {SpatialRadarCanvas} from './components/SpatialRadarCanvas';
import {VoiceControlPanel} from './components/VoiceControlPanel';
import {AccessibilityControls} from './components/AccessibilityControls';
import {AudioFeedLog} from './components/AudioFeedLog';
import {PocketShieldOverlay} from './components/PocketShieldOverlay';
import {OfflineGuideSection} from './components/OfflineGuideSection';
import {offlineVisionEngine, renderDemoStreetFrame, type ModelStatus} from './services/offlineVisionEngine';
import {spatialAudio} from './services/spatialAudio';
import {useVoiceCommands} from './hooks/useVoiceCommands';
import {useBatteryMonitor} from './hooks/useBatteryMonitor';
import {useOnlineStatus} from './hooks/usePWAInstall';
import type {AccessibilitySettings, AudioEventLogItem, SceneAnalysis} from './types/vision';

const STORAGE_KEY = 'pathecho_settings_v1';

const DEFAULT_SETTINGS: AccessibilitySettings = {
  powerMode: 'eco_pocket',
  verbosity: 'balanced',
  speechRate: 1.05,
  speechPitch: 1.0,
  speechVolume: 0.9,
  spatialChimes: true,
  hapticsEnabled: true,
  longRangeBoost: true,
  pocketShieldActive: false,
  theme: 'obsidian',
  voiceControlActive: false,
  audioMuted: false,
  reducedMotion: false,
};

function loadInitialSettings(): AccessibilitySettings {
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {...DEFAULT_SETTINGS, reducedMotion: prefersReduced};
    const parsed = JSON.parse(raw) as Partial<AccessibilitySettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      pocketShieldActive: false,
      voiceControlActive: false,
    };
  } catch {
    return {...DEFAULT_SETTINGS, reducedMotion: prefersReduced};
  }
}

export default function App() {
  const [settings, setSettings] = useState<AccessibilitySettings>(loadInitialSettings);
  const [isScanning, setIsScanning] = useState(false);
  const [sourceMode, setSourceMode] = useState<'camera' | 'simulator'>('camera');
  const [hidePreviewForBattery, setHidePreviewForBattery] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<SceneAnalysis | null>(null);
  const [modelStatus, setModelStatus] = useState<ModelStatus>('idle');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [audioLogs, setAudioLogs] = useState<AudioEventLogItem[]>([]);
  const [politeAnnouncement, setPoliteAnnouncement] = useState('');
  const [assertiveAnnouncement, setAssertiveAnnouncement] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const demoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const wakeLockRef = useRef<{release: () => Promise<void>} | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const analysisRef = useRef(analysis);
  analysisRef.current = analysis;

  const battery = useBatteryMonitor();
  const isOnline = useOnlineStatus();

  const appendLog = useCallback(
    (text: string, priority: AudioEventLogItem['priority']) => {
      setAudioLogs((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          text,
          priority,
          timestamp: Date.now(),
        },
        ...prev.slice(0, 24),
      ]);
      if (priority === 'urgent') {
        setAssertiveAnnouncement(text);
      } else {
        setPoliteAnnouncement(text);
      }
    },
    [],
  );

  // Sync theme & persist offline settings
  useEffect(() => {
    const isDark = settings.theme === 'obsidian';
    document.documentElement.classList.toggle('dark', isDark);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#07090C' : '#FFFFFF');
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage quota issues
    }
  }, [settings]);

  // Subscribe to speech activity & offline vision model status
  useEffect(() => {
    spatialAudio.setSpeakingListener(setIsSpeaking);
    const unsub = offlineVisionEngine.subscribeModelStatus(setModelStatus);
    return () => {
      unsub();
    };
  }, []);

  // Auto-suggest Eco Pocket mode when battery drops <= 20%
  const lowBatteryNotifiedRef = useRef(false);
  useEffect(() => {
    if (
      battery.supported &&
      battery.levelPercent !== null &&
      battery.levelPercent <= 20 &&
      !battery.charging &&
      !lowBatteryNotifiedRef.current
    ) {
      lowBatteryNotifiedRef.current = true;
      setSettings((prev) => ({...prev, powerMode: 'eco_pocket'}));
      const msg = `Battery at ${battery.levelPercent} percent. Switched to Eco Pocket mode to extend runtime.`;
      spatialAudio.speak(msg, settingsRef.current, {priority: 'setting'});
      appendLog(msg, 'setting');
    }
  }, [battery, appendLog]);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const releaseWakeLock = useCallback(() => {
    if (wakeLockRef.current) {
      wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
    }
  }, []);

  const requestWakeLock = useCallback(async () => {
    const nav = navigator as unknown as {
      wakeLock?: {request: (type: 'screen') => Promise<{release: () => Promise<void>}>};
    };
    if (nav.wakeLock && !wakeLockRef.current) {
      try {
        wakeLockRef.current = await nav.wakeLock.request('screen');
      } catch {
        // Wake lock optional
      }
    }
  }, []);

  const startVision = useCallback(
    async (explicitMode?: 'camera' | 'simulator') => {
      spatialAudio.unlockAudio();
      const targetMode = explicitMode ?? sourceMode;
      setCameraError(null);
      offlineVisionEngine.warmupModel();

      if (targetMode === 'camera') {
        if (!navigator.mediaDevices?.getUserMedia) {
          setCameraError('Camera API is unavailable in this browser.');
          setIsScanning(false);
          return;
        }
        try {
          stopCameraStream();
          const stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: {ideal: 'environment'},
              width: {ideal: 640},
              height: {ideal: 480},
            },
            audio: false,
          });
          streamRef.current = stream;
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            await videoRef.current.play();
          }
          setIsScanning(true);
          requestWakeLock();
          const msg = 'Live camera vision started.';
          spatialAudio.playCommandAck(settingsRef.current, true);
          spatialAudio.speak(msg, settingsRef.current, {priority: 'setting'});
          appendLog(msg, 'setting');
        } catch (err) {
          const message =
            err instanceof Error ? err.message : 'Permission denied or no camera detected.';
          setCameraError(message);
          setIsScanning(false);
          spatialAudio.speak(
            'Camera unavailable. You can switch to Practice Walk mode to test audio guidance.',
            settingsRef.current,
            {priority: 'setting'},
          );
        }
      } else {
        stopCameraStream();
        setIsScanning(true);
        requestWakeLock();
        const msg = 'Practice walk simulator started.';
        spatialAudio.playCommandAck(settingsRef.current, true);
        spatialAudio.speak(msg, settingsRef.current, {priority: 'setting'});
        appendLog(msg, 'setting');
      }
    },
    [sourceMode, stopCameraStream, requestWakeLock, appendLog],
  );

  const stopVision = useCallback(() => {
    setIsScanning(false);
    stopCameraStream();
    releaseWakeLock();
    spatialAudio.stopSpeech();
    const msg = 'Vision scanner paused.';
    spatialAudio.playCommandAck(settingsRef.current, false);
    spatialAudio.speak(msg, settingsRef.current, {priority: 'setting'});
    appendLog(msg, 'setting');
  }, [stopCameraStream, releaseWakeLock, appendLog]);

  const handleToggleScanning = useCallback(() => {
    if (isScanning) stopVision();
    else startVision();
  }, [isScanning, startVision, stopVision]);

  const handleSwitchSourceMode = useCallback(
    (mode: 'camera' | 'simulator') => {
      setSourceMode(mode);
      if (isScanning) {
        startVision(mode);
      }
    },
    [isScanning, startVision],
  );

  const handleUpdateSettings = useCallback(
    (
      updater: (prev: AccessibilitySettings) => AccessibilitySettings,
      announcement: string,
    ) => {
      spatialAudio.unlockAudio();
      setSettings((prev) => {
        const next = updater(prev);
        if (announcement) {
          spatialAudio.playCommandAck(next, true);
          spatialAudio.speak(announcement, next, {priority: 'setting'});
          appendLog(announcement, 'setting');
        }
        return next;
      });
    },
    [appendLog],
  );

  const handleDescribeNow = useCallback(() => {
    spatialAudio.unlockAudio();
    const current = analysisRef.current;
    const text = current
      ? current.summaryText
      : isScanning
        ? 'Scanning path ahead, please wait a moment.'
        : 'Vision scanner is paused. Press Start Vision or say Start camera.';
    spatialAudio.speak(text, settingsRef.current, {priority: 'setting'});
    appendLog(text, 'normal');
  }, [isScanning, appendLog]);

  const handleAnnounceHelp = useCallback(() => {
    const helpText =
      'Available voice commands: Start camera, Pause scanning, Describe surroundings, Pocket mode on, Low battery mode, Speak faster, Speak slower, Minimal alerts, Detailed alerts, High contrast, or Dark mode.';
    spatialAudio.speak(helpText, settingsRef.current, {priority: 'setting'});
    appendLog(helpText, 'setting');
  }, [appendLog]);

  // Hands-free voice command integration
  const voice = useVoiceCommands(settings.voiceControlActive, {
    onStartCamera: () => startVision(),
    onStopCamera: () => stopVision(),
    onDescribeNow: () => handleDescribeNow(),
    onUpdateSettings: handleUpdateSettings,
    onAnnounceHelp: () => handleAnnounceHelp(),
  });

  // Main low-battery adaptive vision loop
  useEffect(() => {
    if (!isScanning) return;

    let cancelled = false;
    let rafId = 0;
    let lastSampleAt = 0;
    let simTick = 0;

    const intervalForPower = (mode: AccessibilitySettings['powerMode']) => {
      if (mode === 'eco_pocket') return 660; // ~1.5 FPS
      if (mode === 'balanced') return 330; // ~3 FPS
      return 165; // ~6 FPS
    };

    const tick = async (now: number) => {
      if (cancelled) return;
      rafId = requestAnimationFrame(tick);

      if (document.hidden) return;

      const curSettings = settingsRef.current;
      const minInterval = intervalForPower(curSettings.powerMode);
      if (now - lastSampleAt < minInterval) return;
      lastSampleAt = now;

      let sourceEl: HTMLVideoElement | HTMLCanvasElement | null = null;

      if (sourceMode === 'simulator') {
        const canvas = demoCanvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            simTick += 3;
            renderDemoStreetFrame(ctx, canvas.width, canvas.height, simTick);
            sourceEl = canvas;
          }
        }
      } else if (videoRef.current && videoRef.current.readyState >= 2) {
        sourceEl = videoRef.current;
      }

      if (!sourceEl) return;

      const result = await offlineVisionEngine.analyzeFrame(sourceEl, {
        powerMode: curSettings.powerMode,
        verbosity: curSettings.verbosity,
        longRangeBoost: curSettings.longRangeBoost,
      });

      if (cancelled) return;
      setAnalysis(result);

      if (result.isPocketObstructed) {
        const spoke = spatialAudio.speak(
          'Camera covered inside pocket. Adjust phone edge.',
          curSettings,
          {priority: 'urgent', dedupeKey: 'pocket-covered', cooldownMs: 5500},
        );
        if (spoke) {
          spatialAudio.triggerHaptic('obstructed', curSettings.hapticsEnabled);
          appendLog(result.summaryText, 'urgent');
        }
        return;
      }

      if (result.obstacles.length > 0) {
        const top = result.obstacles[0];
        spatialAudio.playSpatialChime(top.zone, top.distanceBand, curSettings);

        if (result.urgentWarning) {
          const spoke = spatialAudio.speak(result.urgentWarning, curSettings, {
            priority: 'urgent',
            dedupeKey: `urgent-${top.label}-${top.zone}`,
            cooldownMs: 2600,
          });
          if (spoke) {
            spatialAudio.triggerHaptic('immediate', curSettings.hapticsEnabled);
            appendLog(result.urgentWarning, 'urgent');
          }
        } else if (curSettings.verbosity !== 'minimal') {
          const spoke = spatialAudio.speak(result.summaryText, curSettings, {
            priority: 'normal',
            dedupeKey: `norm-${top.label}-${top.zone}-${top.distanceBand}`,
            cooldownMs: 4800,
          });
          if (spoke) {
            if (top.distanceBand === 'nearby') {
              spatialAudio.triggerHaptic('nearby', curSettings.hapticsEnabled);
            }
            appendLog(result.summaryText, 'normal');
          }
        }
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [isScanning, sourceMode, appendLog]);

  // Cleanup camera & wake lock on unmount
  useEffect(() => {
    return () => {
      stopCameraStream();
      releaseWakeLock();
      spatialAudio.stopSpeech();
    };
  }, [stopCameraStream, releaseWakeLock]);

  // Global keyboard shortcuts for screen-reader & switch-control users
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleToggleScanning();
      } else if (e.key === 'd' || e.key === 'D') {
        handleDescribeNow();
      } else if (e.key === 'v' || e.key === 'V') {
        handleUpdateSettings(
          (prev) => ({...prev, voiceControlActive: !prev.voiceControlActive}),
          settingsRef.current.voiceControlActive
            ? 'Voice microphone turned off.'
            : 'Voice microphone listening.',
        );
      } else if (e.key === 'p' || e.key === 'P') {
        handleUpdateSettings(
          (prev) => ({...prev, pocketShieldActive: !prev.pocketShieldActive}),
          settingsRef.current.pocketShieldActive
            ? 'Pocket shield unlocked.'
            : 'Pocket shield enabled.',
        );
      } else if (e.key === 'm' || e.key === 'M') {
        handleUpdateSettings(
          (prev) => ({...prev, audioMuted: !prev.audioMuted}),
          settingsRef.current.audioMuted ? 'Audio unmuted.' : '',
        );
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleToggleScanning, handleDescribeNow, handleUpdateSettings]);

  const navigateSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({behavior: settings.reducedMotion ? 'auto' : 'smooth'});
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950 dark:bg-[#07090C] dark:text-slate-50 pb-20 md:pb-12">
      {/* Skip link for screen reader & keyboard navigation */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-amber-500 focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-slate-950"
      >
        Skip to main vision controls
      </a>

      {/* Screen-reader live announcement regions */}
      <div aria-live="assertive" aria-atomic="true" className="sr-only">
        {assertiveAnnouncement}
      </div>
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {politeAnnouncement}
      </div>

      <TopBar
        pocketShieldActive={settings.pocketShieldActive}
        onTogglePocketShield={() =>
          handleUpdateSettings(
            (prev) => ({...prev, pocketShieldActive: !prev.pocketShieldActive}),
            settings.pocketShieldActive ? 'Pocket shield unlocked.' : 'Pocket shield enabled.',
          )
        }
        onNavigateSection={navigateSection}
      />

      <main
        id="main-content"
        className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Primary Column: Long-Range Camera Vision & Live Audio Feed */}
          <div className="lg:col-span-7 space-y-6">
            <SpatialRadarCanvas
              videoRef={videoRef}
              demoCanvasRef={demoCanvasRef}
              isScanning={isScanning}
              sourceMode={sourceMode}
              hidePreviewForBattery={hidePreviewForBattery}
              cameraError={cameraError}
              analysis={analysis}
              modelStatus={modelStatus}
              powerMode={settings.powerMode}
              longRangeBoost={settings.longRangeBoost}
              reducedMotion={settings.reducedMotion}
              onToggleScanning={handleToggleScanning}
              onSwitchSourceMode={handleSwitchSourceMode}
              onToggleHidePreview={() => setHidePreviewForBattery((v) => !v)}
              onDescribeNow={handleDescribeNow}
            />

            <AudioFeedLog
              logs={audioLogs}
              obstacles={analysis?.obstacles ?? []}
              audioMuted={settings.audioMuted}
              onToggleMute={() =>
                handleUpdateSettings(
                  (prev) => ({...prev, audioMuted: !prev.audioMuted}),
                  settings.audioMuted ? 'Audio unmuted.' : '',
                )
              }
              onClearLogs={() => setAudioLogs([])}
            />
          </div>

          {/* Right Secondary Column: Hands-Free Voice Control & Accessibility Settings */}
          <div className="lg:col-span-5 space-y-6">
            <VoiceControlPanel
              voiceEnabled={settings.voiceControlActive}
              listening={voice.listening}
              supported={voice.supported}
              isSpeaking={isSpeaking}
              lastTranscript={voice.lastTranscript}
              lastActionFeedback={voice.lastActionFeedback}
              errorMsg={voice.errorMsg}
              reducedMotion={settings.reducedMotion}
              onToggleVoice={() =>
                handleUpdateSettings(
                  (prev) => ({...prev, voiceControlActive: !prev.voiceControlActive}),
                  settings.voiceControlActive
                    ? 'Voice microphone turned off.'
                    : 'Voice microphone active.',
                )
              }
              onExecuteCommand={(cmd) => voice.executeCommandText(cmd)}
            />

            <AccessibilityControls
              settings={settings}
              battery={battery}
              onUpdate={handleUpdateSettings}
            />
          </div>
        </div>

        <OfflineGuideSection isOnline={isOnline} modelStatus={modelStatus} />
      </main>

      {/* Mobile Thumb-Zone Bottom Bar (<= 15% mobile sticky cap: 56px height) */}
      <nav
        aria-label="Mobile quick controls"
        className="fixed bottom-0 left-0 right-0 z-30 flex h-14 items-center justify-around border-t border-slate-200 bg-white/95 px-2 backdrop-blur-md md:hidden dark:border-slate-800 dark:bg-[#07090C]/95"
      >
        <button
          type="button"
          onClick={handleToggleScanning}
          aria-pressed={isScanning}
          className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400"
        >
          {isScanning ? (
            <>
              <Square className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>Pause</span>
            </>
          ) : (
            <>
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>Start</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleDescribeNow}
          className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100"
        >
          <Volume2 className="h-4 w-4" aria-hidden="true" />
          <span>Describe</span>
        </button>

        <button
          type="button"
          onClick={() =>
            handleUpdateSettings(
              (prev) => ({...prev, voiceControlActive: !prev.voiceControlActive}),
              settings.voiceControlActive ? 'Voice mic off.' : 'Voice mic listening.',
            )
          }
          aria-pressed={settings.voiceControlActive}
          className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100"
        >
          <Mic
            className={`h-4 w-4 ${settings.voiceControlActive ? 'text-amber-500' : ''}`}
            aria-hidden="true"
          />
          <span>{settings.voiceControlActive ? 'Mic On' : 'Voice'}</span>
        </button>
      </nav>

      {/* OLED Black Pocket Shield Overlay */}
      <PocketShieldOverlay
        active={settings.pocketShieldActive}
        isScanning={isScanning}
        latestSpeech={audioLogs[0]?.text ?? analysis?.summaryText ?? ''}
        voiceListening={settings.voiceControlActive}
        reducedMotion={settings.reducedMotion}
        onToggleVoice={() =>
          handleUpdateSettings(
            (prev) => ({...prev, voiceControlActive: !prev.voiceControlActive}),
            settings.voiceControlActive ? 'Voice mic off.' : 'Voice mic listening.',
          )
        }
        onDescribeNow={handleDescribeNow}
        onExit={() =>
          handleUpdateSettings(
            (prev) => ({...prev, pocketShieldActive: false}),
            'Pocket shield unlocked.',
          )
        }
      />
    </div>
  );
}
