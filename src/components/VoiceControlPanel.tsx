import React, {useState} from 'react';
import {motion} from 'motion/react';
import {Mic, MicOff, Send} from 'lucide-react';

interface VoiceControlPanelProps {
  voiceEnabled: boolean;
  listening: boolean;
  supported: boolean;
  isSpeaking: boolean;
  lastTranscript: string;
  lastActionFeedback: string;
  errorMsg: string | null;
  reducedMotion: boolean;
  onToggleVoice: () => void;
  onExecuteCommand: (commandText: string) => void;
}

const QUICK_COMMANDS = [
  'Describe surroundings',
  'Pocket mode on',
  'Low battery mode',
  'Speak faster',
  'Minimal alerts',
  'High contrast',
  'Dark mode',
  'Help',
];

const WAVE_HEIGHTS = [0.42, 0.78, 1.0, 0.65, 0.92, 0.54, 0.85, 0.48, 0.72];

export const VoiceControlPanel: React.FC<VoiceControlPanelProps> = ({
  voiceEnabled,
  listening,
  supported,
  isSpeaking,
  lastTranscript,
  lastActionFeedback,
  errorMsg,
  reducedMotion,
  onToggleVoice,
  onExecuteCommand,
}) => {
  const [manualCommand, setManualCommand] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCommand.trim()) return;
    onExecuteCommand(manualCommand);
    setManualCommand('');
  };

  const activeWave = listening || isSpeaking;

  return (
    <section
      id="voice-control"
      aria-labelledby="voice-heading"
      className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#11151C]"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2
            id="voice-heading"
            className="font-display text-xl font-bold text-slate-950 dark:text-slate-50"
          >
            Hands-Free Voice Control
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Control all accessibility settings by voice without touching the screen.
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleVoice}
          aria-pressed={voiceEnabled}
          className={`min-h-[48px] inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
            voiceEnabled
              ? 'bg-amber-600 text-white hover:bg-amber-700 dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400'
              : 'border border-slate-300 bg-slate-50 text-slate-900 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#0B0E13] dark:text-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          {voiceEnabled ? (
            <>
              <Mic className="h-4 w-4" aria-hidden="true" />
              <span>{listening ? 'Listening Active' : 'Mic Enabled'}</span>
            </>
          ) : (
            <>
              <MicOff className="h-4 w-4" aria-hidden="true" />
              <span>Enable Voice Mic</span>
            </>
          )}
        </button>
      </div>

      {/* Animated Voice / Audio Waveform Visualizer */}
      <div className="mt-4 flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#0B0E13]">
        <div
          aria-hidden="true"
          className="flex h-10 items-center gap-1.5"
        >
          {WAVE_HEIGHTS.map((peak, idx) => (
            <motion.span
              key={idx}
              className={`w-1.5 h-8 rounded-full origin-center ${
                isSpeaking
                  ? 'bg-sky-500 dark:bg-sky-400'
                  : listening
                    ? 'bg-amber-600 dark:bg-amber-400'
                    : 'bg-slate-300 dark:bg-slate-700'
              }`}
              animate={
                activeWave && !reducedMotion
                  ? {scaleY: [0.28, peak, 0.35], opacity: [0.65, 1, 0.7]}
                  : {scaleY: activeWave ? peak * 0.8 : 0.25, opacity: activeWave ? 0.9 : 0.5}
              }
              transition={
                activeWave && !reducedMotion
                  ? {
                      duration: 0.75 + (idx % 3) * 0.16,
                      repeat: Infinity,
                      repeatType: 'mirror',
                      ease: 'easeInOut',
                      delay: idx * 0.06,
                    }
                  : {duration: 0.18}
              }
            />
          ))}
        </div>

        <div className="min-w-0 flex-1 text-right" aria-live="polite">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {isSpeaking
              ? 'Speaking Audio Guidance'
              : listening
                ? 'Listening for Voice Command'
                : supported
                  ? 'Voice Mic Standby'
                  : 'Browser Mic Unavailable — Use Command Bar Below'}
          </p>
          <p className="mt-0.5 truncate text-sm font-medium text-slate-900 dark:text-slate-100">
            {lastActionFeedback ||
              (lastTranscript ? `Heard: "${lastTranscript}"` : 'Try saying "Pocket mode on" or "Speak faster"')}
          </p>
        </div>
      </div>

      {errorMsg && (
        <p role="alert" className="mt-3 text-sm font-medium text-amber-700 dark:text-amber-400">
          {errorMsg}
        </p>
      )}

      {/* Accessible Voice Command Input & Quick Trigger Chips */}
      <form onSubmit={handleSubmit} className="mt-4 flex gap-2">
        <label htmlFor="voice-command-input" className="sr-only">
          Type or test a voice command
        </label>
        <input
          id="voice-command-input"
          type="text"
          value={manualCommand}
          onChange={(e) => setManualCommand(e.target.value)}
          placeholder='Type a command (e.g. "Low battery mode", "Speak slower")'
          className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-950 placeholder:text-slate-500 dark:border-slate-700 dark:bg-[#07090C] dark:text-slate-100 dark:placeholder:text-slate-500"
        />
        <button
          type="submit"
          aria-label="Run voice command"
          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>

      <div className="mt-4">
        <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
          Quick Voice Phrases (tap to trigger)
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {QUICK_COMMANDS.map((phrase) => (
            <button
              key={phrase}
              type="button"
              onClick={() => onExecuteCommand(phrase)}
              className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:border-amber-500 hover:bg-amber-50 transition-colors whitespace-nowrap shrink-0 dark:border-slate-800 dark:bg-[#0B0E13] dark:text-slate-200 dark:hover:border-amber-500/70 dark:hover:bg-slate-800"
            >
              “{phrase}”
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};
