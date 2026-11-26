import React from 'react';
import {BatteryCharging, BatteryLow, Sun, Moon} from 'lucide-react';
import type {AccessibilitySettings, PowerMode, VerbosityMode} from '../types/vision';
import type {BatteryState} from '../hooks/useBatteryMonitor';

interface AccessibilityControlsProps {
  settings: AccessibilitySettings;
  battery: BatteryState;
  onUpdate: (
    updater: (prev: AccessibilitySettings) => AccessibilitySettings,
    announcement: string,
  ) => void;
}

export const AccessibilityControls: React.FC<AccessibilityControlsProps> = ({
  settings,
  battery,
  onUpdate,
}) => {
  const powerModes: Array<{id: PowerMode; title: string; detail: string}> = [
    {id: 'eco_pocket', title: 'Eco Pocket', detail: '1.5 FPS · Motion-gated AI'},
    {id: 'balanced', title: 'Balanced', detail: '3 FPS · Everyday walk'},
    {id: 'high_precision', title: 'Precision', detail: '6 FPS · Busy streets'},
  ];

  const verbosityModes: Array<{id: VerbosityMode; label: string}> = [
    {id: 'minimal', label: 'Minimal Hazards'},
    {id: 'balanced', label: 'Balanced'},
    {id: 'detailed', label: 'Detailed'},
  ];

  const isLowBattery =
    battery.supported && battery.levelPercent !== null && battery.levelPercent <= 20 && !battery.charging;

  return (
    <section
      id="accessibility-settings"
      aria-labelledby="a11y-heading"
      className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#11151C]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="a11y-heading"
            className="font-display text-xl font-bold text-slate-950 dark:text-slate-50"
          >
            Accessibility & Power Settings
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Tuned for prolonged daily battery life and zero-glare legibility.
          </p>
        </div>

        {battery.supported && battery.levelPercent !== null && (
          <div className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
            {battery.charging ? (
              <BatteryCharging className="h-4 w-4 text-emerald-500" aria-hidden="true" />
            ) : (
              <BatteryLow
                className={`h-4 w-4 ${isLowBattery ? 'text-amber-500' : 'text-slate-400'}`}
                aria-hidden="true"
              />
            )}
            <span className="font-mono tabular-nums">{battery.levelPercent}% Battery</span>
          </div>
        )}
      </div>

      {/* Power & Battery Consumption Profile */}
      <div className="mt-5">
        <span
          id="power-mode-label"
          className="block text-sm font-semibold text-slate-900 dark:text-slate-100"
        >
          Battery Consumption Profile
        </span>
        <div
          role="radiogroup"
          aria-labelledby="power-mode-label"
          className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2"
        >
          {powerModes.map((pm) => {
            const active = settings.powerMode === pm.id;
            return (
              <button
                key={pm.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() =>
                  onUpdate(
                    (prev) => ({...prev, powerMode: pm.id}),
                    `${pm.title} power profile selected.`,
                  )
                }
                className={`min-h-[56px] rounded-xl border p-3 text-left transition-colors ${
                  active
                    ? 'border-amber-500 bg-amber-50 text-slate-950 dark:bg-amber-500/15 dark:text-amber-300'
                    : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#0B0E13] dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <span className="block text-sm font-semibold">{pm.title}</span>
                <span className="mt-0.5 block text-xs text-slate-600 dark:text-slate-400">
                  {pm.detail}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Audio Verbosity */}
      <div className="mt-5">
        <span
          id="verbosity-label"
          className="block text-sm font-semibold text-slate-900 dark:text-slate-100"
        >
          Spoken Guidance Detail
        </span>
        <div
          role="radiogroup"
          aria-labelledby="verbosity-label"
          className="mt-2 grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-[#07090C]"
        >
          {verbosityModes.map((v) => {
            const active = settings.verbosity === v.id;
            return (
              <button
                key={v.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() =>
                  onUpdate(
                    (prev) => ({...prev, verbosity: v.id}),
                    `${v.label} guidance active.`,
                  )
                }
                className={`min-h-[44px] rounded-lg px-2 py-1.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap truncate ${
                  active
                    ? 'bg-white text-slate-950 shadow-sm dark:bg-[#1A202B] dark:text-amber-400'
                    : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {v.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Speech Rate & Volume Sliders */}
      <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-[#0B0E13]">
          <div className="flex items-center justify-between text-sm">
            <label
              htmlFor="speech-rate-slider"
              className="font-semibold text-slate-900 dark:text-slate-100"
            >
              Speech Speed
            </label>
            <span className="font-mono tabular-nums text-slate-600 dark:text-amber-400">
              {settings.speechRate.toFixed(2)}x
            </span>
          </div>
          <input
            id="speech-rate-slider"
            type="range"
            min={0.7}
            max={1.6}
            step={0.05}
            value={settings.speechRate}
            aria-valuetext={`${settings.speechRate.toFixed(2)} times normal speed`}
            onChange={(e) => {
              const rate = parseFloat(e.target.value);
              onUpdate((prev) => ({...prev, speechRate: rate}), '');
            }}
            className="mt-3 h-2 w-full cursor-pointer accent-amber-500"
          />
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-[#0B0E13]">
          <div className="flex items-center justify-between text-sm">
            <label
              htmlFor="speech-volume-slider"
              className="font-semibold text-slate-900 dark:text-slate-100"
            >
              Audio Volume
            </label>
            <span className="font-mono tabular-nums text-slate-600 dark:text-amber-400">
              {Math.round(settings.speechVolume * 100)}%
            </span>
          </div>
          <input
            id="speech-volume-slider"
            type="range"
            min={0.2}
            max={1}
            step={0.05}
            value={settings.speechVolume}
            aria-valuetext={`${Math.round(settings.speechVolume * 100)} percent volume`}
            onChange={(e) => {
              const vol = parseFloat(e.target.value);
              onUpdate((prev) => ({...prev, speechVolume: vol, audioMuted: false}), '');
            }}
            className="mt-3 h-2 w-full cursor-pointer accent-amber-500"
          />
        </div>
      </div>

      {/* Accessible Switches */}
      <div className="mt-5 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-slate-50 dark:divide-slate-800 dark:border-slate-800 dark:bg-[#0B0E13]">
        <SwitchRow
          id="switch-spatial-chimes"
          label="Stereo Spatial Sonar Chimes"
          description="Left, center, and right directional tones indicate object direction."
          checked={settings.spatialChimes}
          onToggle={() =>
            onUpdate(
              (prev) => ({...prev, spatialChimes: !prev.spatialChimes}),
              settings.spatialChimes ? 'Spatial chimes off.' : 'Spatial chimes on.',
            )
          }
        />
        <SwitchRow
          id="switch-long-range"
          label="Long-Range Horizon Zoom"
          description="Inspects distant center horizon (4m to 12m+) for approaching hazards."
          checked={settings.longRangeBoost}
          onToggle={() =>
            onUpdate(
              (prev) => ({...prev, longRangeBoost: !prev.longRangeBoost}),
              settings.longRangeBoost
                ? 'Long-range horizon zoom off.'
                : 'Long-range horizon zoom on.',
            )
          }
        />
        <SwitchRow
          id="switch-haptics"
          label="Pocket Vibration Alerts"
          description="Pulses when obstacles enter immediate range while in your pocket."
          checked={settings.hapticsEnabled}
          onToggle={() =>
            onUpdate(
              (prev) => ({...prev, hapticsEnabled: !prev.hapticsEnabled}),
              settings.hapticsEnabled ? 'Pocket haptics off.' : 'Pocket haptics on.',
            )
          }
        />
        <SwitchRow
          id="switch-reduced-motion"
          label="Reduce Visual Animations"
          description="Stops radar rings and waveform motion for visual comfort."
          checked={settings.reducedMotion}
          onToggle={() =>
            onUpdate(
              (prev) => ({...prev, reducedMotion: !prev.reducedMotion}),
              settings.reducedMotion ? 'Animations enabled.' : 'Reduced motion enabled.',
            )
          }
        />
      </div>

      {/* High-Contrast Theme Switch */}
      <div className="mt-5 flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#0B0E13]">
        <div>
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Visual Contrast Theme
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Switch between OLED Obsidian (battery saving) and High-Contrast Daylight.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            onUpdate(
              (prev) => ({
                ...prev,
                theme: prev.theme === 'obsidian' ? 'daylight' : 'obsidian',
              }),
              settings.theme === 'obsidian'
                ? 'High-contrast daylight theme activated.'
                : 'OLED Obsidian dark theme activated.',
            )
          }
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-[#11151C] dark:text-slate-100 dark:hover:bg-slate-800"
        >
          {settings.theme === 'obsidian' ? (
            <>
              <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
              <span>Daylight Contrast</span>
            </>
          ) : (
            <>
              <Moon className="h-4 w-4 text-slate-700" aria-hidden="true" />
              <span>OLED Obsidian</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
};

interface SwitchRowProps {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}

const SwitchRow: React.FC<SwitchRowProps> = ({id, label, description, checked, onToggle}) => (
  <div className="flex items-center justify-between gap-4 p-4">
    <div className="min-w-0">
      <label
        htmlFor={id}
        className="block text-sm font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
      >
        {label}
      </label>
      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">{description}</p>
    </div>
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-3 focus-visible:outline-amber-400 ${
        checked ? 'bg-amber-600 dark:bg-amber-500' : 'bg-slate-300 dark:bg-slate-700'
      }`}
    >
      <span
        aria-hidden="true"
        className={`inline-block h-6 w-6 rounded-full bg-white shadow transition-transform duration-150 ${
          checked ? 'translate-x-6' : 'translate-x-0.5'
        }`}
      />
    </button>
  </div>
);
