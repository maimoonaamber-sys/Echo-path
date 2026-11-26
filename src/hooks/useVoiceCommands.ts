import {useCallback, useEffect, useRef, useState} from 'react';
import type {AccessibilitySettings} from '../types/vision';

export interface VoiceCommandActions {
  onStartCamera: () => void;
  onStopCamera: () => void;
  onDescribeNow: () => void;
  onUpdateSettings: (
    updater: (prev: AccessibilitySettings) => AccessibilitySettings,
    announcement: string,
  ) => void;
  onAnnounceHelp: () => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: {error: string}) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function useVoiceCommands(
  enabled: boolean,
  actions: VoiceCommandActions,
) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [lastTranscript, setLastTranscript] = useState('');
  const [lastActionFeedback, setLastActionFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const actionsRef = useRef(actions);
  actionsRef.current = actions;

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const SpeechRec =
      (window as unknown as {SpeechRecognition?: new () => SpeechRecognitionLike})
        .SpeechRecognition ||
      (window as unknown as {webkitSpeechRecognition?: new () => SpeechRecognitionLike})
        .webkitSpeechRecognition;
    setSupported(Boolean(SpeechRec));
  }, []);

  const executeCommandText = useCallback((rawText: string): boolean => {
    const cmd = rawText.toLowerCase().trim();
    if (!cmd) return false;
    setLastTranscript(rawText.trim());

    const act = actionsRef.current;

    if (/\b(start|resume|open)\b.*\b(camera|vision|scan|scanning)\b/.test(cmd) || cmd === 'start') {
      act.onStartCamera();
      setLastActionFeedback('Camera vision started');
      return true;
    }

    if (/\b(stop|pause|halt)\b.*\b(camera|vision|scan|scanning)?\b/.test(cmd)) {
      act.onStopCamera();
      setLastActionFeedback('Camera vision paused');
      return true;
    }

    if (/\b(describe|what is ahead|what's ahead|surroundings|scan now|check ahead)\b/.test(cmd)) {
      act.onDescribeNow();
      setLastActionFeedback('Reading current surroundings');
      return true;
    }

    if (/\b(pocket mode on|pocket shield on|enable pocket|lock screen|dim screen)\b/.test(cmd)) {
      act.onUpdateSettings(
        (prev) => ({...prev, pocketShieldActive: true, powerMode: 'eco_pocket'}),
        'Pocket shield enabled with Eco power mode.',
      );
      setLastActionFeedback('Pocket shield enabled');
      return true;
    }

    if (/\b(pocket mode off|pocket shield off|disable pocket|wake screen|unlock screen)\b/.test(cmd)) {
      act.onUpdateSettings(
        (prev) => ({...prev, pocketShieldActive: false}),
        'Pocket shield turned off.',
      );
      setLastActionFeedback('Pocket shield off');
      return true;
    }

    if (/\b(low battery|eco mode|power saver|battery saver)\b/.test(cmd)) {
      act.onUpdateSettings(
        (prev) => ({...prev, powerMode: 'eco_pocket'}),
        'Low battery Eco Pocket mode activated.',
      );
      setLastActionFeedback('Eco Pocket power mode active');
      return true;
    }

    if (/\b(balanced mode|normal mode|standard power)\b/.test(cmd)) {
      act.onUpdateSettings(
        (prev) => ({...prev, powerMode: 'balanced'}),
        'Balanced walk mode activated.',
      );
      setLastActionFeedback('Balanced mode active');
      return true;
    }

    if (/\b(high precision|full precision|fast scan)\b/.test(cmd)) {
      act.onUpdateSettings(
        (prev) => ({...prev, powerMode: 'high_precision'}),
        'High precision vision mode activated.',
      );
      setLastActionFeedback('High precision mode active');
      return true;
    }

    if (/\b(speak faster|faster speech|speed up|talk faster)\b/.test(cmd)) {
      act.onUpdateSettings(
        (prev) => ({...prev, speechRate: Math.min(1.6, +(prev.speechRate + 0.15).toFixed(2))}),
        'Speech rate increased.',
      );
      setLastActionFeedback('Speech rate increased');
      return true;
    }

    if (/\b(speak slower|slower speech|slow down|talk slower)\b/.test(cmd)) {
      act.onUpdateSettings(
        (prev) => ({...prev, speechRate: Math.max(0.7, +(prev.speechRate - 0.15).toFixed(2))}),
        'Speech rate decreased.',
      );
      setLastActionFeedback('Speech rate decreased');
      return true;
    }

    if (/\b(louder|volume up|increase volume)\b/.test(cmd)) {
      act.onUpdateSettings(
        (prev) => ({...prev, audioMuted: false, speechVolume: Math.min(1, +(prev.speechVolume + 0.15).toFixed(2))}),
        'Volume increased.',
      );
      setLastActionFeedback('Audio volume increased');
      return true;
    }

    if (/\b(quieter|softer|volume down|decrease volume)\b/.test(cmd)) {
      act.onUpdateSettings(
        (prev) => ({...prev, speechVolume: Math.max(0.2, +(prev.speechVolume - 0.15).toFixed(2))}),
        'Volume decreased.',
      );
      setLastActionFeedback('Audio volume decreased');
      return true;
    }

    if (/\b(mute|silence|quiet)\b/.test(cmd) && !/unmute/.test(cmd)) {
      act.onUpdateSettings(
        (prev) => ({...prev, audioMuted: true}),
        '',
      );
      setLastActionFeedback('Audio muted');
      return true;
    }

    if (/\b(unmute|sound on|audio on)\b/.test(cmd)) {
      act.onUpdateSettings(
        (prev) => ({...prev, audioMuted: false}),
        'Audio guidance unmuted.',
      );
      setLastActionFeedback('Audio unmuted');
      return true;
    }

    if (/\b(chimes on|spatial chimes on|sonar on)\b/.test(cmd)) {
      act.onUpdateSettings(
        (prev) => ({...prev, spatialChimes: true}),
        'Spatial stereo chimes enabled.',
      );
      setLastActionFeedback('Spatial chimes enabled');
      return true;
    }

    if (/\b(chimes off|spatial chimes off|sonar off)\b/.test(cmd)) {
      act.onUpdateSettings(
        (prev) => ({...prev, spatialChimes: false}),
        'Spatial stereo chimes disabled.',
      );
      setLastActionFeedback('Spatial chimes disabled');
      return true;
    }

    if (/\b(minimal alerts|minimal verbosity|warnings only)\b/.test(cmd)) {
      act.onUpdateSettings(
        (prev) => ({...prev, verbosity: 'minimal'}),
        'Minimal hazard alerts enabled.',
      );
      setLastActionFeedback('Verbosity: Minimal');
      return true;
    }

    if (/\b(detailed alerts|detailed mode|full description)\b/.test(cmd)) {
      act.onUpdateSettings(
        (prev) => ({...prev, verbosity: 'detailed'}),
        'Detailed surroundings descriptions enabled.',
      );
      setLastActionFeedback('Verbosity: Detailed');
      return true;
    }

    if (/\b(balanced alerts|standard alerts)\b/.test(cmd)) {
      act.onUpdateSettings(
        (prev) => ({...prev, verbosity: 'balanced'}),
        'Balanced alert verbosity enabled.',
      );
      setLastActionFeedback('Verbosity: Balanced');
      return true;
    }

    if (/\b(high contrast|daylight mode|light mode)\b/.test(cmd)) {
      act.onUpdateSettings(
        (prev) => ({...prev, theme: 'daylight'}),
        'High-contrast daylight theme activated.',
      );
      setLastActionFeedback('Daylight high-contrast theme active');
      return true;
    }

    if (/\b(dark mode|obsidian|night mode)\b/.test(cmd)) {
      act.onUpdateSettings(
        (prev) => ({...prev, theme: 'obsidian'}),
        'OLED Obsidian dark theme activated.',
      );
      setLastActionFeedback('OLED Obsidian dark theme active');
      return true;
    }

    if (/\b(long range on|horizon zoom on|far vision on)\b/.test(cmd)) {
      act.onUpdateSettings(
        (prev) => ({...prev, longRangeBoost: true}),
        'Long-range horizon zoom enabled.',
      );
      setLastActionFeedback('Long-range horizon boost on');
      return true;
    }

    if (/\b(long range off|horizon zoom off|far vision off)\b/.test(cmd)) {
      act.onUpdateSettings(
        (prev) => ({...prev, longRangeBoost: false}),
        'Long-range horizon zoom disabled.',
      );
      setLastActionFeedback('Long-range horizon boost off');
      return true;
    }

    if (/\b(haptics on|vibration on)\b/.test(cmd)) {
      act.onUpdateSettings(
        (prev) => ({...prev, hapticsEnabled: true}),
        'Pocket haptic alerts enabled.',
      );
      setLastActionFeedback('Haptic alerts enabled');
      return true;
    }

    if (/\b(haptics off|vibration off)\b/.test(cmd)) {
      act.onUpdateSettings(
        (prev) => ({...prev, hapticsEnabled: false}),
        'Pocket haptic alerts disabled.',
      );
      setLastActionFeedback('Haptic alerts disabled');
      return true;
    }

    if (/\b(help|commands|what can i say)\b/.test(cmd)) {
      act.onAnnounceHelp();
      setLastActionFeedback('Speaking available voice commands');
      return true;
    }

    setLastActionFeedback(`Heard "${rawText.trim()}" — say "Help" for commands`);
    return false;
  }, []);

  useEffect(() => {
    if (!enabled || !supported) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
      setListening(false);
      return;
    }

    const SpeechRec =
      (window as unknown as {SpeechRecognition?: new () => SpeechRecognitionLike})
        .SpeechRecognition ||
      (window as unknown as {webkitSpeechRecognition?: new () => SpeechRecognitionLike})
        .webkitSpeechRecognition;

    if (!SpeechRec) return;

    const rec = new SpeechRec();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = 'en-US';

    rec.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          const transcript = event.results[i][0].transcript;
          executeCommandText(transcript);
        }
      }
    };

    rec.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setErrorMsg('Microphone permission denied. Use quick voice buttons or keyboard shortcuts.');
        setListening(false);
      }
    };

    rec.onend = () => {
      if (enabledRef.current) {
        try {
          rec.start();
        } catch {
          setListening(false);
        }
      } else {
        setListening(false);
      }
    };

    try {
      rec.start();
      recognitionRef.current = rec;
      setListening(true);
      setErrorMsg(null);
    } catch {
      setListening(false);
    }

    return () => {
      try {
        rec.onend = null;
        rec.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
      setListening(false);
    };
  }, [enabled, supported, executeCommandText]);

  return {
    supported,
    listening,
    lastTranscript,
    lastActionFeedback,
    errorMsg,
    executeCommandText,
  };
}
