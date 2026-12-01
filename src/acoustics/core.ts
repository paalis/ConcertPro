/**
 * Core acoustic estimate formulas. See docs/ACOUSTICS.md.
 * Pure functions – no project/model knowledge here.
 */
import type { Directivity, Vec3 } from '../model/schema';
import { RAD } from '../geometry/vec';

export const MIN_DISTANCE = 1;
export const ATTENUATION_FLOOR = -30;
export const DEFAULT_TEMPERATURE = 20;

/** Speed of sound in air, m/s. c = 331.3 + 0.606·T */
export function speedOfSound(temperatureC: number = DEFAULT_TEMPERATURE): number {
  return 331.3 + 0.606 * temperatureC;
}

/** Propagation time in ms for distance d (m) at speed c (m/s). */
export function propagationMs(d: number, c: number): number {
  return (d / c) * 1000;
}

/** Inverse-square distance loss in dB relative to 1 m (≤ 0). Clamped at MIN_DISTANCE. */
export function distanceLoss(d: number): number {
  return -20 * Math.log10(Math.max(d, MIN_DISTANCE));
}

/** Quadratic off-axis law for one plane: −6 dB at θ = C/2. */
export function planeAttenuation(angleDeg: number, coverageDeg: number): number {
  const half = coverageDeg / 2;
  if (half <= 0) return ATTENUATION_FLOOR;
  const r = angleDeg / half;
  return -6 * r * r;
}

/** Horizontal / vertical angles (deg) of a local direction (x right, y up, z forward). */
export function localAngles(local: Vec3): { h: number; v: number } {
  const [x, y, z] = local;
  return { h: Math.atan2(x, z) * RAD, v: Math.atan2(y, Math.hypot(x, z)) * RAD };
}

export interface DirectivitySpec {
  directivity: Directivity;
  coverageH: number;
  coverageV: number;
}

/** Directivity attenuation (dB, ≤ 0) for a local direction vector. */
export function directivityGain(spec: DirectivitySpec, local: Vec3): number {
  switch (spec.directivity) {
    case 'omni':
      return 0;
    case 'cardioid': {
      const len = Math.hypot(local[0], local[1], local[2]);
      if (len === 0) return 0;
      const cos = local[2] / len;
      const g = (1 + cos) / 2;
      return g <= 0 ? ATTENUATION_FLOOR : Math.max(20 * Math.log10(g), ATTENUATION_FLOOR);
    }
    case 'wide': {
      if (spec.coverageH >= 360 && spec.coverageV >= 360) return 0;
      const { h, v } = localAngles(local);
      const a =
        (spec.coverageH >= 360 ? 0 : planeAttenuation(h, spec.coverageH)) +
        (spec.coverageV >= 360 ? 0 : planeAttenuation(v, spec.coverageV));
      return Math.max(a, ATTENUATION_FLOOR);
    }
  }
}

/** Incoherent (power) sum of levels in dB. Returns -Infinity for an empty list. */
export function powerSum(levels: readonly number[]): number {
  let s = 0;
  for (const l of levels) s += 10 ** (l / 10);
  return s > 0 ? 10 * Math.log10(s) : -Infinity;
}
