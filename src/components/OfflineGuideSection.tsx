import React from 'react';
import {PWAInstallButton} from './PWAInstallButton';
import type {ModelStatus} from '../services/offlineVisionEngine';

interface OfflineGuideSectionProps {
  isOnline: boolean;
  modelStatus: ModelStatus;
}

export const OfflineGuideSection: React.FC<OfflineGuideSectionProps> = ({
  isOnline,
  modelStatus,
}) => {
  const shortcuts = [
    {key: 'Space', action: 'Start or pause camera vision'},
    {key: 'D', action: 'Speak immediate surroundings description'},
    {key: 'V', action: 'Toggle hands-free voice command microphone'},
    {key: 'P', action: 'Activate or exit Pocket Shield OLED lock'},
    {key: 'M', action: 'Mute or unmute all audio cues'},
  ];

  const modelReadyText =
    modelStatus === 'ready'
      ? 'Object neural weights cached on-device'
      : modelStatus === 'loading'
        ? 'Caching lightweight vision model locally'
        : 'Spatial & motion engine active offline';

  return (
    <section
      id="offline-guide"
      aria-labelledby="guide-heading"
      className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-8 dark:border-slate-800 dark:bg-[#11151C]"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6 dark:border-slate-800">
        <div>
          <h2
            id="guide-heading"
            className="font-display text-2xl font-bold text-slate-950 dark:text-slate-50"
          >
            Pocket Carry, Offline Privacy & Screen Reader Guide
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {isOnline ? 'Network connected' : 'Offline Mode Active'} · {modelReadyText} · No video leaves your phone
          </p>
        </div>

        <PWAInstallButton />
      </div>

      <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
        <div>
          <h3 className="font-display text-base font-semibold text-slate-950 dark:text-slate-100">
            01. Pocket Camera Placement
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Slide your phone upright into a shirt, jacket, or lanyard pocket with the rear camera lens peeking 1 to 2 centimeters above the pocket rim. If fabric covers the lens, PathEcho gently alerts you by voice and pauses heavy processing.
          </p>
        </div>

        <div>
          <h3 className="font-display text-base font-semibold text-slate-950 dark:text-slate-100">
            02. Low-Battery Eco Engineering
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Eco Pocket mode downscales frames to 160x120 pixels at 1.5 FPS and gates neural object recognition behind lightweight motion detection. Pair with Pocket Shield to turn OLED pixels black while walking.
          </p>
        </div>

        <div>
          <h3 className="font-display text-base font-semibold text-slate-950 dark:text-slate-100">
            03. Screen Reader & Keyboard Map
          </h3>
          <ul className="mt-2 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
            {shortcuts.map((s) => (
              <li key={s.key} className="flex items-center justify-between gap-3">
                <span>{s.action}</span>
                <kbd className="rounded-md border border-slate-300 bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-[#07090C] dark:text-amber-400">
                  {s.key}
                </kbd>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
};
