import React from 'react';
import {Volume2, VolumeX, Trash2} from 'lucide-react';
import type {AudioEventLogItem, DetectedObstacle} from '../types/vision';

interface AudioFeedLogProps {
  logs: AudioEventLogItem[];
  obstacles: DetectedObstacle[];
  audioMuted: boolean;
  onToggleMute: () => void;
  onClearLogs: () => void;
}

export const AudioFeedLog: React.FC<AudioFeedLogProps> = ({
  logs,
  obstacles,
  audioMuted,
  onToggleMute,
  onClearLogs,
}) => {
  return (
    <section
      aria-labelledby="audio-feed-heading"
      className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#11151C]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="audio-feed-heading"
            className="font-display text-xl font-bold text-slate-950 dark:text-slate-50"
          >
            Live Obstacle & Audio Log
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            On-device speech synthesis · Zero external network calls
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            aria-pressed={audioMuted}
            className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
              audioMuted
                ? 'border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
                : 'border-slate-300 bg-slate-50 text-slate-900 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#0B0E13] dark:text-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {audioMuted ? (
              <>
                <VolumeX className="h-4 w-4" aria-hidden="true" />
                <span>Muted</span>
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4 text-amber-500" aria-hidden="true" />
                <span>Audio Active</span>
              </>
            )}
          </button>

          {logs.length > 0 && (
            <button
              type="button"
              onClick={onClearLogs}
              aria-label="Clear audio log"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-950 dark:border-slate-800 dark:bg-[#0B0E13] dark:text-slate-400 dark:hover:text-slate-100"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Currently Detected Obstacles Summary */}
      <div className="mt-4">
        <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          Current Field of View ({obstacles.length})
        </h3>
        {obstacles.length === 0 ? (
          <p className="mt-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600 dark:border-slate-800 dark:bg-[#0B0E13] dark:text-slate-400">
            No obstacles flagged in front of the lens.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-slate-50 dark:divide-slate-800 dark:border-slate-800 dark:bg-[#0B0E13]">
            {obstacles.slice(0, 4).map((obs) => (
              <li
                key={obs.id}
                className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm"
              >
                <div className="min-w-0">
                  <span className="font-semibold capitalize text-slate-950 dark:text-slate-100">
                    {obs.label}
                  </span>
                  <span className="ml-2 text-xs text-slate-600 dark:text-slate-400">
                    {obs.clockPosition} · {obs.approaching ? 'Approaching' : 'Steady'}
                  </span>
                </div>
                <span className="font-mono text-sm font-semibold tabular-nums text-amber-700 dark:text-amber-400 shrink-0">
                  {obs.distanceMeters.toFixed(1)}m
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Spoken History */}
      <div className="mt-4">
        <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          Recent Audio Announcements
        </h3>
        {logs.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Spoken alerts and voice confirmations will appear here.
          </p>
        ) : (
          <ul className="mt-2 max-h-56 space-y-2 overflow-y-auto pr-1">
            {logs.slice(0, 8).map((item) => (
              <li
                key={item.id}
                className="flex items-baseline justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm dark:border-slate-800 dark:bg-[#0B0E13]"
              >
                <span
                  className={
                    item.priority === 'urgent'
                      ? 'font-semibold text-amber-700 dark:text-amber-300'
                      : 'text-slate-800 dark:text-slate-200'
                  }
                >
                  {item.text}
                </span>
                <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-500 shrink-0">
                  {new Date(item.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};
