import React from 'react';
import {motion} from 'motion/react';
import {
  Camera,
  CameraOff,
  Eye,
  EyeOff,
  Play,
  Square,
  Volume2,
  Compass,
} from 'lucide-react';
import type {SceneAnalysis, PowerMode} from '../types/vision';
import type {ModelStatus} from '../services/offlineVisionEngine';

interface SpatialRadarCanvasProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  demoCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  isScanning: boolean;
  sourceMode: 'camera' | 'simulator';
  hidePreviewForBattery: boolean;
  cameraError: string | null;
  analysis: SceneAnalysis | null;
  modelStatus: ModelStatus;
  powerMode: PowerMode;
  longRangeBoost: boolean;
  reducedMotion: boolean;
  onToggleScanning: () => void;
  onSwitchSourceMode: (mode: 'camera' | 'simulator') => void;
  onToggleHidePreview: () => void;
  onDescribeNow: () => void;
}

export const SpatialRadarCanvas: React.FC<SpatialRadarCanvasProps> = ({
  videoRef,
  demoCanvasRef,
  isScanning,
  sourceMode,
  hidePreviewForBattery,
  cameraError,
  analysis,
  modelStatus,
  powerMode,
  longRangeBoost,
  reducedMotion,
  onToggleScanning,
  onSwitchSourceMode,
  onToggleHidePreview,
  onDescribeNow,
}) => {
  const obstacles = analysis?.obstacles ?? [];
  const laneLoad = analysis?.laneLoad ?? {left: 0, center: 0, right: 0};

  const fpsLabel =
    powerMode === 'eco_pocket' ? '1.5 FPS Eco' : powerMode === 'balanced' ? '3 FPS Balanced' : '6 FPS Precision';

  const modelLabel =
    modelStatus === 'ready'
      ? 'On-device AI + Spatial'
      : modelStatus === 'loading'
        ? 'Caching vision weights'
        : 'Spatial motion detector';

  return (
    <section
      id="vision-scanner"
      aria-labelledby="vision-heading"
      className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-[#11151C]"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1
            id="vision-heading"
            className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-slate-50"
          >
            Long-Range Audio Vision
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            100% offline processing · {fpsLabel} · {modelLabel}
          </p>
        </div>

        {/* Source mode segmented control */}
        <div
          role="group"
          aria-label="Vision input source"
          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-[#07090C]"
        >
          <button
            type="button"
            onClick={() => onSwitchSourceMode('camera')}
            aria-pressed={sourceMode === 'camera'}
            className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              sourceMode === 'camera'
                ? 'bg-white text-slate-950 shadow-sm dark:bg-[#1A202B] dark:text-amber-400'
                : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            <span>Live Camera</span>
          </button>
          <button
            type="button"
            onClick={() => onSwitchSourceMode('simulator')}
            aria-pressed={sourceMode === 'simulator'}
            className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              sourceMode === 'simulator'
                ? 'bg-white text-slate-950 shadow-sm dark:bg-[#1A202B] dark:text-amber-400'
                : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <Compass className="h-4 w-4" aria-hidden="true" />
            <span>Practice Walk</span>
          </button>
        </div>
      </div>

      {/* Camera / Spatial Radar Viewport */}
      <div className="relative mt-5 aspect-[16/10] w-full overflow-hidden rounded-2xl border border-slate-200 bg-[#07090C] dark:border-slate-800">
        {/* Live Camera Video */}
        <video
          ref={videoRef}
          playsInline
          muted
          aria-hidden="true"
          className={`h-full w-full object-cover transition-opacity duration-200 ${
            sourceMode === 'camera' && !hidePreviewForBattery && isScanning
              ? 'opacity-100'
              : 'opacity-0 pointer-events-none'
          }`}
        />

        {/* Offline Practice Walk Simulator Canvas */}
        <canvas
          ref={demoCanvasRef}
          width={640}
          height={400}
          aria-hidden="true"
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-200 ${
            sourceMode === 'simulator' && !hidePreviewForBattery && isScanning
              ? 'opacity-100'
              : 'opacity-0 pointer-events-none'
          }`}
        />

        {/* Dark battery-saving preview blackout */}
        {(hidePreviewForBattery || !isScanning) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#07090C] p-6 text-center">
            <div className="relative flex h-24 w-24 items-center justify-center">
              {isScanning && !reducedMotion && (
                <>
                  <motion.div
                    animate={{scale: [1, 1.8], opacity: [0.55, 0]}}
                    transition={{duration: 2.2, repeat: Infinity, ease: 'easeOut'}}
                    className="absolute inset-0 rounded-full border border-amber-400/50"
                  />
                  <motion.div
                    animate={{scale: [1, 1.45], opacity: [0.65, 0]}}
                    transition={{duration: 2.2, delay: 0.7, repeat: Infinity, ease: 'easeOut'}}
                    className="absolute inset-0 rounded-full border border-amber-400/60"
                  />
                </>
              )}
              <div className="flex h-16 w-16 items-center justify-center rounded-full border border-amber-500/40 bg-slate-950 text-amber-400">
                {isScanning ? (
                  <EyeOff className="h-7 w-7" aria-hidden="true" />
                ) : (
                  <CameraOff className="h-7 w-7 text-slate-400" aria-hidden="true" />
                )}
              </div>
            </div>
            <p className="mt-4 font-display text-lg font-semibold text-slate-100">
              {isScanning
                ? 'Display Preview Hidden — Saving Battery'
                : 'Vision Scanner Paused'}
            </p>
            <p className="mt-1 max-w-md text-sm text-slate-400">
              {isScanning
                ? 'Audio guidance and obstacle detection continue running in pocket mode with minimal screen power.'
                : 'Press Start Vision or say "Start camera" to begin hands-free obstacle detection.'}
            </p>
          </div>
        )}

        {/* Measured contrast scrim + spatial lane guides */}
        {isScanning && !hidePreviewForBattery && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/35"
          >
            {/* 3-lane vertical hairline guides */}
            <div className="absolute inset-y-0 left-1/3 w-px bg-white/15" />
            <div className="absolute inset-y-0 left-2/3 w-px bg-white/15" />

            {/* Long-Range Horizon Crop Bracket */}
            {longRangeBoost && (
              <div className="absolute left-[26%] top-[16%] h-[48%] w-[48%] rounded-xl border border-dashed border-sky-400/60">
                <span className="absolute -top-5 left-2 text-[11px] font-medium text-sky-300">
                  Long-Range Horizon Zone
                </span>
              </div>
            )}

            {/* Detected Obstacle Bounding Boxes */}
            {obstacles.map((obs) => {
              const [x, y, w, h] = obs.bbox;
              const isImmediate = obs.distanceBand === 'immediate';
              const borderClass = isImmediate
                ? 'border-amber-400 bg-amber-500/15'
                : obs.distanceBand === 'nearby'
                  ? 'border-sky-400 bg-sky-400/10'
                  : 'border-slate-200/80 bg-slate-200/5';
              const tagBg = isImmediate
                ? 'bg-amber-400 text-slate-950'
                : 'bg-slate-950/90 text-slate-50';

              return (
                <div
                  key={obs.id}
                  style={{
                    left: `${x * 100}%`,
                    top: `${y * 100}%`,
                    width: `${Math.max(8, w * 100)}%`,
                    height: `${Math.max(10, h * 100)}%`,
                  }}
                  className={`absolute rounded-lg border-2 ${borderClass}`}
                >
                  <div
                    className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-semibold shadow-sm ${tagBg}`}
                  >
                    <span className="capitalize">{obs.label}</span>
                    <span className="font-mono tabular-nums">{obs.distanceMeters.toFixed(1)}m</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pocket Lens Covered Alert */}
        {isScanning && analysis?.isPocketObstructed && (
          <div
            role="status"
            className="absolute inset-x-4 top-4 rounded-xl border border-amber-400 bg-slate-950/95 p-3 text-sm font-medium text-amber-300 shadow-lg"
          >
            Camera lens appears covered by pocket fabric. Shift phone slightly so the top camera peeks out.
          </div>
        )}

        {/* Camera Error Banner */}
        {cameraError && sourceMode === 'camera' && (
          <div
            role="alert"
            className="absolute inset-x-4 bottom-4 rounded-xl border border-amber-500/60 bg-slate-950/95 p-3.5 text-sm text-slate-100 shadow-lg"
          >
            <p className="font-semibold text-amber-300">Camera unavailable</p>
            <p className="mt-0.5 text-slate-300">
              {cameraError} Switch to Practice Walk to test offline spatial audio guidance immediately.
            </p>
          </div>
        )}
      </div>

      {/* 3-Lane Spatial Clearance Bar (Screen-Reader + Visual) */}
      <div
        aria-label="Spatial lane clearance"
        className="mt-4 grid grid-cols-3 gap-3"
      >
        {(['left', 'center', 'right'] as const).map((zone) => {
          const load = laneLoad[zone];
          const statusWord =
            load > 0.72 ? 'Obstacle close' : load > 0.35 ? 'Object ahead' : 'Clear';
          const barColor =
            load > 0.72
              ? 'bg-amber-500'
              : load > 0.35
                ? 'bg-sky-500'
                : 'bg-emerald-500';
          return (
            <div
              key={zone}
              className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-[#0B0E13]"
            >
              <div className="flex items-center justify-between gap-2 text-xs font-medium">
                <span className="capitalize text-slate-700 dark:text-slate-300">
                  {zone === 'center' ? 'Ahead' : zone}
                </span>
                <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                  {statusWord}
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className={`h-full origin-left transition-transform duration-150 ${barColor}`}
                  style={{transform: `scaleX(${Math.max(0.08, load)})`}}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Primary Action Toolbar */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onToggleScanning}
          aria-pressed={isScanning}
          className={`min-h-[48px] flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
            isScanning
              ? 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
              : 'bg-amber-600 text-white hover:bg-amber-700 dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400'
          }`}
        >
          {isScanning ? (
            <>
              <Square className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>Pause Vision</span>
            </>
          ) : (
            <>
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>Start Vision</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onDescribeNow}
          className="min-h-[48px] flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-[#0B0E13] dark:text-slate-100 dark:hover:bg-slate-800"
        >
          <Volume2 className="h-4 w-4" aria-hidden="true" />
          <span>Describe Surroundings</span>
        </button>

        <button
          type="button"
          onClick={onToggleHidePreview}
          aria-pressed={hidePreviewForBattery}
          className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-[#0B0E13] dark:text-slate-300 dark:hover:bg-slate-800"
        >
          {hidePreviewForBattery ? (
            <>
              <Eye className="h-4 w-4" aria-hidden="true" />
              <span>Show Video</span>
            </>
          ) : (
            <>
              <EyeOff className="h-4 w-4" aria-hidden="true" />
              <span>Hide Video (Save Battery)</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
};
