import React from 'react';
import {ShieldCheck} from 'lucide-react';

interface TopBarProps {
  pocketShieldActive: boolean;
  onTogglePocketShield: () => void;
  onNavigateSection: (id: string) => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  pocketShieldActive,
  onTogglePocketShield,
  onNavigateSection,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#07090C]/90">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#vision-scanner"
          onClick={(e) => {
            e.preventDefault();
            onNavigateSection('vision-scanner');
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0 dark:text-slate-50"
        >
          PathEcho
        </a>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary sections"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300"
        >
          <a
            href="#vision-scanner"
            onClick={(e) => {
              e.preventDefault();
              onNavigateSection('vision-scanner');
            }}
            className="min-h-[44px] flex items-center hover:text-slate-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 dark:hover:text-amber-400"
          >
            Vision
          </a>
          <a
            href="#voice-control"
            onClick={(e) => {
              e.preventDefault();
              onNavigateSection('voice-control');
            }}
            className="min-h-[44px] flex items-center hover:text-slate-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 dark:hover:text-amber-400"
          >
            Voice Control
          </a>
          <a
            href="#accessibility-settings"
            onClick={(e) => {
              e.preventDefault();
              onNavigateSection('accessibility-settings');
            }}
            className="min-h-[44px] flex items-center hover:text-slate-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 dark:hover:text-amber-400"
          >
            Accessibility
          </a>
          <a
            href="#offline-guide"
            onClick={(e) => {
              e.preventDefault();
              onNavigateSection('offline-guide');
            }}
            className="min-h-[44px] flex items-center hover:text-slate-950 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 dark:hover:text-amber-400"
          >
            Offline Guide
          </a>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onTogglePocketShield}
            aria-pressed={pocketShieldActive}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 transition-colors whitespace-nowrap shrink-0 dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400"
          >
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Pocket Shield</span>
          </button>
        </div>
      </div>
    </header>
  );
};
