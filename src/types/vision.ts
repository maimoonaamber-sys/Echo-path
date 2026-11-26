export type PowerMode = 'eco_pocket' | 'balanced' | 'high_precision';
export type VerbosityMode = 'minimal' | 'balanced' | 'detailed';
export type ThemeMode = 'obsidian' | 'daylight';
export type SpatialZone = 'left' | 'center' | 'right';
export type DistanceBand = 'immediate' | 'nearby' | 'long_range';

export interface DetectedObstacle {
  id: string;
  label: string;
  confidence: number;
  zone: SpatialZone;
  clockPosition: string;
  distanceMeters: number;
  distanceBand: DistanceBand;
  /** Normalized 0..1 [x, y, width, height] */
  bbox: [number, number, number, number];
  source: 'neural' | 'spatial_motion';
  approaching: boolean;
}

export interface LaneOccupancy {
  left: number; // 0..1 hazard density
  center: number;
  right: number;
}

export interface SceneAnalysis {
  obstacles: DetectedObstacle[];
  ambientBrightness: number; // 0..1
  isPocketObstructed: boolean;
  laneLoad: LaneOccupancy;
  summaryText: string;
  urgentWarning: string | null;
  timestamp: number;
  inferenceMs: number;
  neuralUsed: boolean;
}

export interface AccessibilitySettings {
  powerMode: PowerMode;
  verbosity: VerbosityMode;
  speechRate: number; // 0.7 .. 1.6
  speechPitch: number; // 0.8 .. 1.3
  speechVolume: number; // 0.2 .. 1.0
  spatialChimes: boolean;
  hapticsEnabled: boolean;
  longRangeBoost: boolean;
  pocketShieldActive: boolean;
  theme: ThemeMode;
  voiceControlActive: boolean;
  audioMuted: boolean;
  reducedMotion: boolean;
}

export interface AudioEventLogItem {
  id: string;
  text: string;
  priority: 'urgent' | 'normal' | 'setting';
  timestamp: number;
  zone?: SpatialZone;
}
