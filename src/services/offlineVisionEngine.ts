import type {
  DetectedObstacle,
  DistanceBand,
  LaneOccupancy,
  PowerMode,
  SceneAnalysis,
  SpatialZone,
  VerbosityMode,
} from '../types/vision';

const SAMPLE_W = 160;
const SAMPLE_H = 120;

// Approximate real-world heights (meters) for monocular distance estimation
const CLASS_HEIGHT_METERS: Record<string, number> = {
  person: 1.7,
  bicycle: 1.1,
  car: 1.5,
  motorcycle: 1.15,
  bus: 3.0,
  truck: 2.6,
  'traffic light': 0.85,
  'fire hydrant': 0.75,
  'stop sign': 0.75,
  bench: 0.85,
  dog: 0.55,
  cat: 0.3,
  chair: 0.9,
  couch: 0.85,
  'potted plant': 0.8,
  'dining table': 0.75,
  suitcase: 0.7,
  backpack: 0.5,
  umbrella: 1.0,
  bottle: 0.25,
};

const PRIORITY_CLASSES = new Set(Object.keys(CLASS_HEIGHT_METERS));

interface CocoPrediction {
  bbox: [number, number, number, number];
  class: string;
  score: number;
}

interface CocoModel {
  detect: (
    img: HTMLVideoElement | HTMLCanvasElement | HTMLImageElement,
    maxNumBoxes?: number,
    minScore?: number,
  ) => Promise<CocoPrediction[]>;
}

export type ModelStatus = 'idle' | 'loading' | 'ready' | 'offline_spatial_only';

class OfflineVisionEngine {
  private sampleCanvas: HTMLCanvasElement | null = null;
  private sampleCtx: CanvasRenderingContext2D | null = null;
  private zoomCanvas: HTMLCanvasElement | null = null;
  private zoomCtx: CanvasRenderingContext2D | null = null;
  private prevLuma: Float32Array | null = null;
  private prevObstacleHeights = new Map<string, number>();

  private model: CocoModel | null = null;
  private modelStatus: ModelStatus = 'idle';
  private modelListeners = new Set<(status: ModelStatus) => void>();
  private frameCounter = 0;

  public subscribeModelStatus(cb: (status: ModelStatus) => void): () => void {
    this.modelListeners.add(cb);
    cb(this.modelStatus);
    return () => {
      this.modelListeners.delete(cb);
    };
  }

  private setModelStatus(status: ModelStatus) {
    this.modelStatus = status;
    this.modelListeners.forEach((cb) => cb(status));
  }

  public getModelStatus(): ModelStatus {
    return this.modelStatus;
  }

  public async warmupModel(): Promise<void> {
    if (this.model || this.modelStatus === 'loading') return;
    this.setModelStatus('loading');
    try {
      const tf = await import('@tensorflow/tfjs');
      await tf.ready();
      const cocoSsd = await import('@tensorflow-models/coco-ssd');
      this.model = await cocoSsd.load({base: 'lite_mobilenet_v2'});
      this.setModelStatus('ready');
    } catch {
      // Offline before initial model cache or WebGL unavailable:
      // gracefully run pure-JS spatial/looming obstacle detection with zero errors.
      this.setModelStatus('offline_spatial_only');
    }
  }

  private ensureCanvases() {
    if (!this.sampleCanvas && typeof document !== 'undefined') {
      this.sampleCanvas = document.createElement('canvas');
      this.sampleCanvas.width = SAMPLE_W;
      this.sampleCanvas.height = SAMPLE_H;
      this.sampleCtx = this.sampleCanvas.getContext('2d', {willReadFrequently: true});
    }
    if (!this.zoomCanvas && typeof document !== 'undefined') {
      this.zoomCanvas = document.createElement('canvas');
      this.zoomCanvas.width = 256;
      this.zoomCanvas.height = 192;
      this.zoomCtx = this.zoomCanvas.getContext('2d', {willReadFrequently: false});
    }
  }

  private zoneFromCenterX(cxNorm: number): {zone: SpatialZone; clockPosition: string} {
    if (cxNorm < 0.34) {
      return {zone: 'left', clockPosition: cxNorm < 0.17 ? '10 o’clock' : '11 o’clock'};
    }
    if (cxNorm > 0.66) {
      return {zone: 'right', clockPosition: cxNorm > 0.83 ? '2 o’clock' : '1 o’clock'};
    }
    return {zone: 'center', clockPosition: '12 o’clock'};
  }

  private bandFromDistance(meters: number): DistanceBand {
    if (meters <= 1.6) return 'immediate';
    if (meters <= 4.0) return 'nearby';
    return 'long_range';
  }

  private estimateDistanceMeters(label: string, normHeight: number, normBottomY: number): number {
    const refHeight = CLASS_HEIGHT_METERS[label] ?? 1.4;
    // Standard mobile ~62 deg vertical FOV approximation: d ~ refHeight / (normHeight * 1.15)
    const rawMeters = refHeight / Math.max(0.06, normHeight * 1.12);
    // Ground-plane weighting: objects touching lower frame are closer
    const groundFactor = normBottomY > 0.82 ? 0.78 : normBottomY < 0.55 ? 1.18 : 1.0;
    const clamped = Math.min(15, Math.max(0.6, rawMeters * groundFactor));
    return Math.round(clamped * 10) / 10;
  }

  public async analyzeFrame(
    source: HTMLVideoElement | HTMLCanvasElement,
    options: {
      powerMode: PowerMode;
      verbosity: VerbosityMode;
      longRangeBoost: boolean;
    },
  ): Promise<SceneAnalysis> {
    const t0 = performance.now();
    this.ensureCanvases();
    this.frameCounter++;

    const srcWidth =
      source instanceof HTMLVideoElement ? source.videoWidth : source.width;
    const srcHeight =
      source instanceof HTMLVideoElement ? source.videoHeight : source.height;

    if (!this.sampleCtx || !this.sampleCanvas || srcWidth === 0 || srcHeight === 0) {
      return {
        obstacles: [],
        ambientBrightness: 0.5,
        isPocketObstructed: false,
        laneLoad: {left: 0, center: 0, right: 0},
        summaryText: 'Waiting for camera frames.',
        urgentWarning: null,
        timestamp: Date.now(),
        inferenceMs: 0,
        neuralUsed: false,
      };
    }

    // 1. Downscale to tiny 160x120 buffer for low-battery pixel & motion inspection
    this.sampleCtx.drawImage(source, 0, 0, SAMPLE_W, SAMPLE_H);
    const imgData = this.sampleCtx.getImageData(0, 0, SAMPLE_W, SAMPLE_H).data;

    const currentLuma = new Float32Array(SAMPLE_W * SAMPLE_H);
    let totalLuma = 0;

    const zoneMotion = {left: 0, center: 0, right: 0};
    const zoneEdges = {left: 0, center: 0, right: 0};
    const zoneHorizonMotion = {left: 0, center: 0, right: 0};
    const zoneCounts = {left: 0, center: 0, right: 0};

    for (let y = 0; y < SAMPLE_H; y++) {
      const isHorizonBand = y >= SAMPLE_H * 0.2 && y <= SAMPLE_H * 0.65;
      for (let x = 0; x < SAMPLE_W; x++) {
        const idx = y * SAMPLE_W + x;
        const p = idx * 4;
        const luma = (0.299 * imgData[p] + 0.587 * imgData[p + 1] + 0.114 * imgData[p + 2]) / 255;
        currentLuma[idx] = luma;
        totalLuma += luma;

        const zone: SpatialZone = x < SAMPLE_W * 0.33 ? 'left' : x > SAMPLE_W * 0.67 ? 'right' : 'center';
        zoneCounts[zone]++;

        if (x > 0 && y > 12 && y < SAMPLE_H - 8) {
          const edge = Math.abs(luma - currentLuma[idx - 1]);
          if (edge > 0.14) zoneEdges[zone] += edge;
        }

        if (this.prevLuma && y > 10) {
          const diff = Math.abs(luma - this.prevLuma[idx]);
          if (diff > 0.085) {
            zoneMotion[zone] += diff;
            if (isHorizonBand) zoneHorizonMotion[zone] += diff;
          }
        }
      }
    }

    this.prevLuma = currentLuma;
    const ambientBrightness = totalLuma / (SAMPLE_W * SAMPLE_H);
    const isPocketObstructed = ambientBrightness < 0.042;

    if (isPocketObstructed) {
      return {
        obstacles: [],
        ambientBrightness,
        isPocketObstructed: true,
        laneLoad: {left: 0, center: 0, right: 0},
        summaryText: 'Camera lens appears covered inside pocket.',
        urgentWarning: 'Camera lens covered. Adjust pocket opening.',
        timestamp: Date.now(),
        inferenceMs: Math.round(performance.now() - t0),
        neuralUsed: false,
      };
    }

    const normMotion = {
      left: Math.min(1, (zoneMotion.left / Math.max(1, zoneCounts.left)) * 6.5),
      center: Math.min(1, (zoneMotion.center / Math.max(1, zoneCounts.center)) * 6.5),
      right: Math.min(1, (zoneMotion.right / Math.max(1, zoneCounts.right)) * 6.5),
    };

    const normEdge = {
      left: Math.min(1, (zoneEdges.left / Math.max(1, zoneCounts.left)) * 4.2),
      center: Math.min(1, (zoneEdges.center / Math.max(1, zoneCounts.center)) * 4.2),
      right: Math.min(1, (zoneEdges.right / Math.max(1, zoneCounts.right)) * 4.2),
    };

    const maxMotion = Math.max(normMotion.left, normMotion.center, normMotion.right);

    // 2. Motion-gated neural inference to preserve battery in Eco Pocket mode
    let shouldRunNeural = false;
    if (this.model) {
      if (options.powerMode === 'high_precision') {
        shouldRunNeural = true;
      } else if (options.powerMode === 'balanced') {
        shouldRunNeural = maxMotion > 0.14 || this.frameCounter % 2 === 0;
      } else {
        // eco_pocket: only fire neural net when motion occurs or every 4th heartbeat sample
        shouldRunNeural = maxMotion > 0.18 || this.frameCounter % 4 === 1;
      }
    }

    const obstacles: DetectedObstacle[] = [];
    let neuralUsed = false;

    if (shouldRunNeural && this.model) {
      neuralUsed = true;
      try {
        const predictions = await this.model.detect(source, 8, 0.42);
        for (let i = 0; i < predictions.length; i++) {
          const pred = predictions[i];
          if (!PRIORITY_CLASSES.has(pred.class) && pred.score < 0.56) continue;

          const [bx, by, bw, bh] = pred.bbox;
          const xNorm = Math.max(0, bx / srcWidth);
          const yNorm = Math.max(0, by / srcHeight);
          const wNorm = Math.min(1 - xNorm, bw / srcWidth);
          const hNorm = Math.min(1 - yNorm, bh / srcHeight);

          const cxNorm = xNorm + wNorm / 2;
          const {zone, clockPosition} = this.zoneFromCenterX(cxNorm);
          const distanceMeters = this.estimateDistanceMeters(
            pred.class,
            hNorm,
            yNorm + hNorm,
          );
          const distanceBand = this.bandFromDistance(distanceMeters);

          const trackKey = `${pred.class}:${zone}`;
          const prevH = this.prevObstacleHeights.get(trackKey) ?? hNorm;
          const approaching = hNorm - prevH > 0.028 || normMotion[zone] > 0.34;
          this.prevObstacleHeights.set(trackKey, hNorm);

          obstacles.push({
            id: `${pred.class}-${zone}-${i}`,
            label: pred.class,
            confidence: pred.score,
            zone,
            clockPosition,
            distanceMeters,
            distanceBand,
            bbox: [xNorm, yNorm, wNorm, hNorm],
            source: 'neural',
            approaching,
          });
        }

        // Long-Range Horizon Crop: inspect zoomed center horizon strip for far pedestrians/vehicles
        if (options.longRangeBoost && this.zoomCtx && this.zoomCanvas && this.frameCounter % 2 === 0) {
          const cropW = srcWidth * 0.48;
          const cropH = srcHeight * 0.48;
          const cropX = (srcWidth - cropW) / 2;
          const cropY = srcHeight * 0.16;
          this.zoomCtx.drawImage(source, cropX, cropY, cropW, cropH, 0, 0, 256, 192);
          const farPreds = await this.model.detect(this.zoomCanvas, 4, 0.48);
          for (let i = 0; i < farPreds.length; i++) {
            const fp = farPreds[i];
            if (!['person', 'car', 'bicycle', 'bus', 'truck', 'motorcycle'].includes(fp.class)) {
              continue;
            }
            const [bx, by, bw, bh] = fp.bbox;
            const fullX = (cropX + (bx / 256) * cropW) / srcWidth;
            const fullY = (cropY + (by / 192) * cropH) / srcHeight;
            const fullW = ((bw / 256) * cropW) / srcWidth;
            const fullH = ((bh / 192) * cropH) / srcHeight;

            // Skip if already detected in full frame
            const duplicate = obstacles.some(
              (o) =>
                o.label === fp.class &&
                Math.abs(o.bbox[0] + o.bbox[2] / 2 - (fullX + fullW / 2)) < 0.14,
            );
            if (duplicate) continue;

            const {zone, clockPosition} = this.zoneFromCenterX(fullX + fullW / 2);
            const distanceMeters = Math.max(
              4.2,
              this.estimateDistanceMeters(fp.class, fullH, fullY + fullH),
            );
            obstacles.push({
              id: `far-${fp.class}-${zone}-${i}`,
              label: fp.class,
              confidence: fp.score,
              zone,
              clockPosition,
              distanceMeters,
              distanceBand: 'long_range',
              bbox: [fullX, fullY, fullW, fullH],
              source: 'neural',
              approaching: normMotion[zone] > 0.2,
            });
          }
        }
      } catch {
        // Ignore transient tensor disposal errors
      }
    }

    // 3. Fallback / augmentation from fast pixel motion & edge looming (works 100% offline with zero weights)
    const zones: SpatialZone[] = ['center', 'left', 'right'];
    for (const z of zones) {
      const hasZoneObject = obstacles.some((o) => o.zone === z);
      if (!hasZoneObject && (normMotion[z] > 0.34 || normEdge[z] > 0.56)) {
        const isHorizonOnly = zoneHorizonMotion[z] > zoneMotion[z] * 0.55;
        const dist = normMotion[z] > 0.52 ? 1.4 : isHorizonOnly ? 5.2 : 2.8;
        const xStart = z === 'left' ? 0.06 : z === 'center' ? 0.36 : 0.68;
        obstacles.push({
          id: `spatial-${z}`,
          label: normMotion[z] > 0.34 ? 'moving obstacle' : 'structural barrier',
          confidence: Math.min(0.92, Math.max(normMotion[z], normEdge[z])),
          zone: z,
          clockPosition: z === 'left' ? '10 o’clock' : z === 'right' ? '2 o’clock' : '12 o’clock',
          distanceMeters: dist,
          distanceBand: this.bandFromDistance(dist),
          bbox: [xStart, isHorizonOnly ? 0.26 : 0.34, 0.26, isHorizonOnly ? 0.34 : 0.48],
          source: 'spatial_motion',
          approaching: normMotion[z] > 0.38,
        });
      }
    }

    // Sort closest / highest risk first
    obstacles.sort((a, b) => {
      const centerBiasA = a.zone === 'center' ? -0.6 : 0;
      const centerBiasB = b.zone === 'center' ? -0.6 : 0;
      return a.distanceMeters + centerBiasA - (b.distanceMeters + centerBiasB);
    });

    const laneLoad: LaneOccupancy = {
      left: Math.min(1, Math.max(normMotion.left, normEdge.left * 0.7)),
      center: Math.min(1, Math.max(normMotion.center, normEdge.center * 0.7)),
      right: Math.min(1, Math.max(normMotion.right, normEdge.right * 0.7)),
    };
    for (const obs of obstacles) {
      const weight = obs.distanceBand === 'immediate' ? 0.95 : obs.distanceBand === 'nearby' ? 0.65 : 0.38;
      laneLoad[obs.zone] = Math.max(laneLoad[obs.zone], weight);
    }

    const {summaryText, urgentWarning} = this.buildAudioSummary(obstacles, options.verbosity);

    return {
      obstacles,
      ambientBrightness,
      isPocketObstructed: false,
      laneLoad,
      summaryText,
      urgentWarning,
      timestamp: Date.now(),
      inferenceMs: Math.round(performance.now() - t0),
      neuralUsed,
    };
  }

  private buildAudioSummary(
    obstacles: DetectedObstacle[],
    verbosity: VerbosityMode,
  ): {summaryText: string; urgentWarning: string | null} {
    if (obstacles.length === 0) {
      return {
        summaryText: 'Path clear ahead across left, center, and right lanes.',
        urgentWarning: null,
      };
    }

    const primary = obstacles[0];
    const dirPhrase =
      primary.zone === 'center'
        ? 'directly ahead'
        : primary.zone === 'left'
          ? `on your left at ${primary.clockPosition}`
          : `on your right at ${primary.clockPosition}`;

    const distPhrase =
      primary.distanceBand === 'immediate'
        ? `close, ${primary.distanceMeters.toFixed(1)} meters`
        : primary.distanceBand === 'nearby'
          ? `about ${Math.round(primary.distanceMeters)} meters away`
          : `long range, ${Math.round(primary.distanceMeters)} meters ahead`;

    const urgentWarning =
      primary.distanceBand === 'immediate' || (primary.approaching && primary.zone === 'center')
        ? `Caution: ${primary.label} ${primary.approaching ? 'approaching ' : ''}${dirPhrase}, ${primary.distanceMeters.toFixed(1)} meters.`
        : null;

    if (verbosity === 'minimal') {
      return {
        summaryText: urgentWarning ?? `${primary.label} ${dirPhrase}, ${distPhrase}.`,
        urgentWarning,
      };
    }

    if (verbosity === 'balanced') {
      const secondary = obstacles[1];
      const extra = secondary
        ? ` Also ${secondary.label} ${secondary.zone === 'center' ? 'ahead' : `to the ${secondary.zone}`}.`
        : '';
      return {
        summaryText: `${primary.label} ${primary.approaching ? 'moving ' : ''}${dirPhrase}, ${distPhrase}.${extra}`,
        urgentWarning,
      };
    }

    // detailed
    const parts = obstacles.slice(0, 3).map((o) => {
      const z = o.zone === 'center' ? '12 o’clock' : o.clockPosition;
      return `${o.label} at ${z}, ${o.distanceMeters.toFixed(1)} meters${o.approaching ? ' approaching' : ''}`;
    });
    return {
      summaryText: `${parts.join('; ')}.`,
      urgentWarning,
    };
  }
}

export const offlineVisionEngine = new OfflineVisionEngine();

/**
 * Offline synthetic street scene renderer for indoor practice & testing without a physical camera.
 * Renders crisp architectural silhouettes and moving street elements that trigger real spatial & neural detection.
 */
export function renderDemoStreetFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  tick: number,
) {
  // Sky & horizon
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height * 0.48);
  skyGrad.addColorStop(0, '#1e293b');
  skyGrad.addColorStop(1, '#475569');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height * 0.48);

  // Sidewalk & ground plane
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, height * 0.48, width, height * 0.52);

  // Perspective walkway lines
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width * 0.42, height * 0.48);
  ctx.lineTo(width * 0.1, height);
  ctx.moveTo(width * 0.58, height * 0.48);
  ctx.lineTo(width * 0.9, height);
  ctx.stroke();

  // Left side stationary bollard / bench silhouette
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(width * 0.1, height * 0.55, width * 0.14, height * 0.24);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(width * 0.11, height * 0.57, width * 0.12, height * 0.04);

  // Moving pedestrian walking toward viewer in center/right lane
  const cycle = (tick * 0.02) % 1;
  const pedScale = 0.45 + cycle * 0.85;
  const pedX = width * (0.48 + Math.sin(tick * 0.04) * 0.12);
  const pedY = height * (0.42 + cycle * 0.15);
  const pedH = height * 0.28 * pedScale;
  const pedW = pedH * 0.34;

  // Head
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.arc(pedX, pedY - pedH * 0.42, pedW * 0.32, 0, Math.PI * 2);
  ctx.fill();
  // Torso & high-vis jacket
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(pedX - pedW * 0.45, pedY - pedH * 0.3, pedW * 0.9, pedH * 0.42);
  // Legs
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(pedX - pedW * 0.38, pedY + pedH * 0.12, pedW * 0.3, pedH * 0.35);
  ctx.fillRect(pedX + pedW * 0.08, pedY + pedH * 0.12, pedW * 0.3, pedH * 0.35);

  // Distant vehicle crossing horizon on right
  const carX = width * (0.72 + Math.cos(tick * 0.03) * 0.08);
  const carY = height * 0.44;
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(carX, carY, width * 0.16, height * 0.1);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(carX + width * 0.02, carY - height * 0.04, width * 0.11, height * 0.045);
}
