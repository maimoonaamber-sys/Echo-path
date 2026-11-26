import React, {useRef} from 'react';
import {motion, AnimatePresence} from 'motion/react';
import {Mic, MicOff, Volume2, Unlock} from 'lucide-react';

interface PocketShieldOverlayProps {
  active: boolean;
  isScanning: boolean;
  latestSpeech: string;
  voiceListening: boolean;
  reducedMotion: boolean;
  onToggleVoice: () => void;
  onDescribeNow: () => void;
  onExit: () => void;
}

export const PocketShieldOverlay: React.FC<PocketShieldOverlayProps> = ({
  active,
  isScanning,
  latestSpeech,
  voiceListening,
  reducedMotion,
  onToggleVoice,
  onDescribeNow,
  onExit,
}) => {
  const lastTapRef = useRef(0);

  const handleSurfaceTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 360) {
      onExit();
    }
    lastTapRef.current = now;
  };

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Pocket Shield battery-saving screen lock"
          initial={reducedMotion ? {opacity: 1} : {opacity: 0}}
          animate={{opacity: 1}}
          exit={reducedMotion ? {opacity: 0} : {opacity: 0}}
          transition={{duration: 0.2}}
          onClick={handleSurfaceTap}
          className="fixed inset-0 z-50 flex flex-col justify-between bg-black p-6 text-slate-200 select-none"
        >
          <div className="flex items-center justify-between gap-4 border-b border-slate-900 pb-4">
            <p className="text-sm font-medium text-slate-400">
              Pocket Shield Active · {isScanning ? 'Audio Vision Running' : 'Vision Paused'}
            </p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onExit();
              }}
              className="min-h-[48px] inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950 px-4 py-2 text-sm font-semibold text-amber-400 hover:bg-slate-900 whitespace-nowrap shrink-0"
            >
              <Unlock className="h-4 w-4" aria-hidden="true" />
              <span>Unlock Screen</span>
            </button>
          </div>

          <div className="mx-auto max-w-md text-center space-y-6">
            <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full border border-amber-500/30 bg-slate-950">
              <motion.div
                animate={
                  reducedMotion
                    ? {}
                    : {scale: [1, 1.18, 1], opacity: [0.5, 0.9, 0.5]}
                }
                transition={{duration: 2.8, repeat: Infinity, ease: 'easeInOut'}}
                className="h-12 w-12 rounded-full bg-amber-500/20 border border-amber-400/50"
              />
            </div>

            <div className="space-y-2">
              <h2 className="font-display text-2xl font-semibold text-slate-100">
                OLED Screen Dimmed for Pocket Carry
              </h2>
              <p className="text-base text-slate-400 leading-relaxed">
                Keep the camera lens peeking over your pocket edge. Double-tap anywhere or press Unlock Screen to return.
              </p>
            </div>

            <div
              aria-live="polite"
              className="rounded-2xl border border-slate-900 bg-slate-950/90 p-4 text-left"
            >
              <p className="text-xs font-medium text-slate-500">Latest Audio Guidance</p>
              <p className="mt-1 text-base font-medium text-amber-300">
                {latestSpeech || 'Listening to path ahead.'}
              </p>
            </div>
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="mx-auto flex w-full max-w-md flex-col sm:flex-row gap-3 pb-4"
          >
            <button
              type="button"
              onClick={onDescribeNow}
              className="min-h-[56px] flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-amber-500 px-5 py-3 text-base font-semibold text-slate-950 hover:bg-amber-400"
            >
              <Volume2 className="h-5 w-5" aria-hidden="true" />
              <span>Describe Ahead</span>
            </button>
            <button
              type="button"
              onClick={onToggleVoice}
              aria-pressed={voiceListening}
              className="min-h-[56px] flex-1 inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-800 bg-slate-950 px-5 py-3 text-base font-semibold text-slate-100 hover:bg-slate-900"
            >
              {voiceListening ? (
                <Mic className="h-5 w-5 text-amber-400" aria-hidden="true" />
              ) : (
                <MicOff className="h-5 w-5 text-slate-400" aria-hidden="true" />
              )}
              <span>{voiceListening ? 'Voice Mic On' : 'Enable Voice Mic'}</span>
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
