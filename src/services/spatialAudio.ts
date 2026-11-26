import type {AccessibilitySettings, DistanceBand, SpatialZone} from '../types/vision';

class SpatialAudioEngine {
  private audioCtx: AudioContext | null = null;
  private lastSpokenByKey = new Map<string, number>();
  private lastUrgentAt = 0;
  private lastChimeAt = 0;
  private isSpeakingCallback: ((speaking: boolean) => void) | null = null;

  public setSpeakingListener(cb: (speaking: boolean) => void) {
    this.isSpeakingCallback = cb;
  }

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
      if (AudioCtx) {
        this.audioCtx = new AudioCtx();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  public unlockAudio() {
    this.ensureAudioContext();
  }

  public stopSpeech() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.isSpeakingCallback?.(false);
  }

  public speak(
    text: string,
    settings: AccessibilitySettings,
    options: {priority?: 'urgent' | 'normal' | 'setting'; dedupeKey?: string; cooldownMs?: number} = {},
  ): boolean {
    if (settings.audioMuted || !text.trim()) return false;

    const now = Date.now();
    const priority = options.priority ?? 'normal';
    const cooldownMs = options.cooldownMs ?? (priority === 'urgent' ? 2200 : 4500);

    if (options.dedupeKey) {
      const last = this.lastSpokenByKey.get(options.dedupeKey) ?? 0;
      if (now - last < cooldownMs) {
        return false;
      }
      this.lastSpokenByKey.set(options.dedupeKey, now);
    }

    if (priority === 'urgent') {
      if (now - this.lastUrgentAt < 1400 && !options.dedupeKey) return false;
      this.lastUrgentAt = now;
    }

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return true;
    }

    const synth = window.speechSynthesis;
    if (priority === 'urgent' || priority === 'setting') {
      synth.cancel();
    } else if (synth.speaking) {
      // Avoid queuing stale ambient announcements in low-latency navigation
      return false;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = Math.min(1.8, Math.max(0.6, settings.speechRate));
    utterance.pitch = Math.min(1.5, Math.max(0.7, settings.speechPitch));
    utterance.volume = Math.min(1, Math.max(0, settings.speechVolume));

    utterance.onstart = () => this.isSpeakingCallback?.(true);
    utterance.onend = () => this.isSpeakingCallback?.(false);
    utterance.onerror = () => this.isSpeakingCallback?.(false);

    try {
      synth.speak(utterance);
    } catch {
      this.isSpeakingCallback?.(false);
    }
    return true;
  }

  /**
   * Emits a gentle directional stereo sonar earcon via Web Audio API.
   * Left = -0.82 pan, Center = 0 pan, Right = +0.82 pan.
   */
  public playSpatialChime(
    zone: SpatialZone,
    distanceBand: DistanceBand,
    settings: AccessibilitySettings,
  ) {
    if (settings.audioMuted || !settings.spatialChimes) return;
    const nowMs = Date.now();
    const minGap = distanceBand === 'immediate' ? 550 : distanceBand === 'nearby' ? 1100 : 1800;
    if (nowMs - this.lastChimeAt < minGap) return;
    this.lastChimeAt = nowMs;

    const ctx = this.ensureAudioContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const panValue = zone === 'left' ? -0.82 : zone === 'right' ? 0.82 : 0;

    const baseFreq =
      distanceBand === 'immediate' ? 680 : distanceBand === 'nearby' ? 460 : 310;
    const pulseCount = distanceBand === 'immediate' ? 2 : 1;

    for (let i = 0; i < pulseCount; i++) {
      const start = t + i * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const panner =
        typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;

      osc.type = distanceBand === 'immediate' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(baseFreq + i * 90, start);

      const peakGain = Math.min(0.22, settings.speechVolume * 0.18);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(peakGain, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);

      osc.connect(gain);
      if (panner) {
        panner.pan.setValueAtTime(panValue, start);
        gain.connect(panner);
        panner.connect(ctx.destination);
      } else {
        gain.connect(ctx.destination);
      }

      osc.start(start);
      osc.stop(start + 0.17);
    }
  }

  public playCommandAck(settings: AccessibilitySettings, accepted = true) {
    if (settings.audioMuted) return;
    const ctx = this.ensureAudioContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const freqs = accepted ? [523.25, 659.25] : [330, 261.6];

    freqs.forEach((f, idx) => {
      const start = t + idx * 0.08;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.12 * settings.speechVolume, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.13);
    });
  }

  public triggerHaptic(pattern: 'immediate' | 'nearby' | 'obstructed' | 'ack', enabled: boolean) {
    if (!enabled || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
      return;
    }
    try {
      if (pattern === 'immediate') navigator.vibrate([85, 50, 85]);
      else if (pattern === 'nearby') navigator.vibrate(40);
      else if (pattern === 'obstructed') navigator.vibrate([120, 80, 120]);
      else navigator.vibrate(22);
    } catch {
      // Ignore environments blocking vibration
    }
  }
}

export const spatialAudio = new SpatialAudioEngine();
