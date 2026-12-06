export interface Point2D {
  x: number;
  y: number;
}

export interface BirdPose {
  centerX: number;
  centerY: number;
  wingPhase: number;
  bodyHeave: number;
  pitchRad: number;
  scale: number;
}

export interface WingKinematics {
  shoulder: Point2D;
  elbow: Point2D;
  wrist: Point2D;
  tip: Point2D;
  trailingElbow: Point2D;
  trailingWrist: Point2D;
  featherRays: Array<{ start: Point2D; end: Point2D }>;
}

export interface TailFeather {
  rootLeft: Point2D;
  rootRight: Point2D;
  tip: Point2D;
}

export interface BinaryWakeGlyph {
  x: number;
  y: number;
  char: '0' | '1';
  alpha: number;
  size: number;
  tone: 'cyan' | 'white' | 'amber';
}

export interface GoldenHaloSpec {
  centerX: number;
  centerY: number;
  radius: number;
  intensity: number;
}

function hash2D(ix: number, iy: number): number {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Computes calm, slow-motion soaring & wingbeat pose matching the reference video:
 * bird positioned right-of-center spanning smoothly behind/beside hero headline.
 */
export function computeBirdPose(
  timeSec: number,
  width: number,
  height: number,
  prefersReducedMotion = false
): BirdPose {
  const isMobile = width < 768;
  const anchorX = width * (isMobile ? 0.64 : 0.49);
  const anchorY = height * (isMobile ? 0.17 : 0.42);
  const scale = isMobile
    ? Math.max(84, Math.min(width, height) * 0.24)
    : Math.max(165, Math.min(width * 0.19, height * 0.28));

  if (prefersReducedMotion) {
    return {
      centerX: anchorX,
      centerY: anchorY,
      wingPhase: -0.65,
      bodyHeave: 0,
      pitchRad: -0.06,
      scale,
    };
  }

  // Gentle hover drift and slow-motion wingbeat cycle matching reference recording
  const driftPeriod = 14;
  const driftTheta = (timeSec / driftPeriod) * Math.PI * 2;
  const driftX = Math.sin(driftTheta) * (width * (isMobile ? 0.025 : 0.022));
  const driftY = Math.cos(driftTheta * 2) * (height * 0.014);

  const wingPeriodSec = 4.2;
  const wingPhase = (timeSec / wingPeriodSec) * Math.PI * 2;
  const bodyHeave = -Math.sin(wingPhase - 0.3) * (scale * 0.045);

  return {
    centerX: anchorX + driftX,
    centerY: anchorY + driftY + bodyHeave,
    wingPhase,
    bodyHeave,
    pitchRad: -0.06 + Math.cos(wingPhase) * 0.03,
    scale,
  };
}

/**
 * Computes long, sleek swept-back swift/swallow wing silhouette & internal feather rays
 * matching the reference recording's proportions (facing left-up, sleek swept wings).
 */
export function computeWingKinematics(wingPhase: number, isFarWing: boolean): WingKinematics {
  const phase = isFarWing ? wingPhase + 0.35 : wingPhase;
  const wave = Math.sin(phase); // smooth slow wingbeat undulation
  const tipWave = Math.sin(phase - 0.55);

  if (isFarWing) {
    // Upper/far wing arching gracefully up above shoulder/nape
    const shoulder = { x: -0.22, y: -0.10 };
    const elbow = { x: -0.02, y: -0.44 + wave * 0.16 };
    const wrist = { x: 0.28, y: -0.72 + wave * 0.26 };
    const tip = { x: 0.72 - wave * 0.08, y: -0.92 + tipWave * 0.34 };
    const trailingElbow = { x: 0.18, y: -0.24 + wave * 0.12 };
    const trailingWrist = { x: 0.44, y: -0.46 + wave * 0.20 };

    const featherRays = Array.from({ length: 7 }, (_, i) => {
      const t = (i + 1) / 8;
      return {
        start: {
          x: shoulder.x + (wrist.x - shoulder.x) * t,
          y: shoulder.y + (wrist.y - shoulder.y) * t,
        },
        end: {
          x: trailingElbow.x + (tip.x - trailingElbow.x) * t,
          y: trailingElbow.y + (tip.y - trailingElbow.y) * t,
        },
      };
    });

    return { shoulder, elbow, wrist, tip, trailingElbow, trailingWrist, featherRays };
  }

  // Primary swept-back long wing extending far upper-right with smooth curved edge
  const shoulder = { x: -0.05, y: -0.03 };
  const elbow = { x: 0.26, y: -0.24 + wave * 0.18 };
  const wrist = { x: 0.72, y: -0.48 + wave * 0.32 };
  const tip = { x: 1.38 - wave * 0.08, y: -0.76 + tipWave * 0.42 };
  const trailingElbow = { x: 0.38, y: 0.06 + wave * 0.12 };
  const trailingWrist = { x: 0.84, y: -0.16 + wave * 0.24 };

  const featherRays = Array.from({ length: 9 }, (_, i) => {
    const t = (i + 1) / 10;
    return {
      start: {
        x: shoulder.x + (wrist.x - shoulder.x) * t,
        y: shoulder.y + (wrist.y - shoulder.y) * t,
      },
      end: {
        x: trailingElbow.x + (tip.x - trailingElbow.x) * t,
        y: trailingElbow.y + (tip.y - trailingElbow.y) * t,
      },
    };
  });

  return { shoulder, elbow, wrist, tip, trailingElbow, trailingWrist, featherRays };
}

/**
 * Long tapered swift/swallow tail extending diagonally down-right.
 */
export function computeTailFeathers(wingPhase: number): TailFeather[] {
  const flex = Math.sin(wingPhase - 0.8) * 0.04;
  return Array.from({ length: 5 }, (_, i) => {
    const spread = (i / 4) * 2 - 1;
    const isOuter = Math.abs(spread) > 0.7;
    return {
      rootLeft: { x: 0.44, y: 0.05 + spread * 0.035 },
      rootRight: { x: 0.56, y: 0.08 + spread * 0.05 },
      tip: {
        x: (isOuter ? 1.38 : 1.04) - Math.abs(spread) * 0.04,
        y: 0.24 + spread * 0.14 + flex,
      },
    };
  });
}

/**
 * Computes breathing amber-gold halftone dot halo position & intensity matching reference frames.
 */
export function computeGoldenHaloSpec(
  width: number,
  height: number,
  timeSec: number,
  prefersReducedMotion = false
): GoldenHaloSpec {
  const pulse = prefersReducedMotion ? 0.8 : 0.72 + 0.28 * Math.sin(timeSec * 1.15);
  return {
    centerX: width * (width < 768 ? 0.62 : 0.59),
    centerY: height * (width < 768 ? 0.22 : 0.40),
    radius: Math.min(width, height) * (0.16 + pulse * 0.045),
    intensity: 0.62 + pulse * 0.38,
  };
}

/**
 * Generates drifting 0/1 binary glyphs floating softly upward from the bird wings & across the sky.
 */
export function generateBinaryWakeGlyphs(
  width: number,
  height: number,
  birdPose: BirdPose,
  timeSec: number,
  prefersReducedMotion = false
): BinaryWakeGlyph[] {
  const glyphs: BinaryWakeGlyph[] = [];
  const t = prefersReducedMotion ? 0 : timeSec;

  // 1. Subtle sparse sky digits drifting across the navy background
  const skyCount = 44;
  for (let i = 0; i < skyCount; i++) {
    const sx = hash2D(i, 11);
    const sy = hash2D(i, 23);
    const yLoop = ((sy - t * (0.015 + sx * 0.012)) % 1 + 1) % 1;
    const flip = Math.floor(t * 0.9 + sx * 12) + i;
    glyphs.push({
      x: sx * width,
      y: yLoop * height,
      char: flip % 2 === 0 ? '0' : '1',
      alpha: 0.07 + hash2D(i, 37) * 0.14,
      size: 11 + (i % 5) * 2,
      tone: i % 5 === 0 ? 'cyan' : 'white',
    });
  }

  // 2. Luminous rising cyan & white 0/1 digits rising off the bird's wingtips & lower chest contour
  const trailCount = 48;
  for (let i = 0; i < trailCount; i++) {
    const seedA = hash2D(i, 101);
    const seedB = hash2D(i, 203);
    const age = (t * (0.18 + seedA * 0.16) + seedB) % 1;
    const baseSpanX = (seedA - 0.15) * birdPose.scale * 1.65;
    const baseSpanY = (seedB - 0.45) * birdPose.scale * 0.75;
    const x = birdPose.centerX + baseSpanX + Math.sin(age * 4 + seedA * 6) * 8;
    const y = birdPose.centerY + baseSpanY - age * birdPose.scale * 0.55;
    const fade = Math.sin(age * Math.PI);
    const flip = Math.floor(t * 2.2 + seedA * 10) + i;

    glyphs.push({
      x,
      y,
      char: flip % 2 === 0 ? '0' : '1',
      alpha: Math.max(0.05, fade * (seedB > 0.65 ? 0.68 : 0.42)),
      size: seedB > 0.72 ? 17 : seedA > 0.4 ? 13 : 10,
      tone: i % 3 === 0 ? 'cyan' : 'white',
    });
  }

  return glyphs;
}
