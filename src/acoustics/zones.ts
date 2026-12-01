import type { AudienceObject, Vec3 } from '../model/schema';
import { DEG } from '../geometry/vec';
import { totalLevelAt, type Source } from './sources';

export interface ZoneGrid {
  nx: number;
  nz: number;
  /** Cell centres in world space, row-major (iz * nx + ix). */
  points: Vec3[];
}

export type ZoneInput = Pick<AudienceObject, 'id' | 'position' | 'rotation' | 'width' | 'depth' | 'listenerHeight' | 'targetSpl'>;

/** Grid of cell centres inside a (yaw-rotated) audience rectangle, at listener height. */
export function zoneGrid(z: ZoneInput, res: number): ZoneGrid {
  const nx = Math.max(1, Math.round(z.width / res));
  const nz = Math.max(1, Math.round(z.depth / res));
  const cx = z.width / nx, cz = z.depth / nz;
  const y = z.position[1] + z.listenerHeight;
  const a = z.rotation.yaw * DEG;
  const c = Math.cos(a), s = Math.sin(a);
  const points: Vec3[] = new Array(nx * nz);
  for (let iz = 0; iz < nz; iz++) {
    const v = -z.depth / 2 + (iz + 0.5) * cz;
    for (let ix = 0; ix < nx; ix++) {
      const u = -z.width / 2 + (ix + 0.5) * cx;
      points[iz * nx + ix] = [z.position[0] + u * c + v * s, y, z.position[2] - u * s + v * c];
    }
  }
  return { nx, nz, points };
}

export interface ZoneStats {
  min: number;
  max: number;
  mean: number;
  /** ±(max − min)/2 */
  spread: number;
  /** mean − target */
  deviation: number;
  /** Share of cells within ±3 dB of target, 0..1 */
  withinTarget: number;
}

export function zoneStats(values: ArrayLike<number>, target: number): ZoneStats | null {
  let min = Infinity, max = -Infinity, sum = 0, n = 0, within = 0;
  for (let i = 0; i < values.length; i++) {
    const v = values[i]!;
    if (!Number.isFinite(v)) continue;
    if (v < min) min = v;
    if (v > max) max = v;
    sum += v;
    n++;
    if (Math.abs(v - target) <= 3) within++;
  }
  if (n === 0) return null;
  const mean = sum / n;
  return { min, max, mean, spread: (max - min) / 2, deviation: mean - target, withinTarget: within / n };
}

export interface ZoneResult {
  zoneId: string;
  nx: number;
  nz: number;
  values: Float32Array;
  stats: ZoneStats | null;
}

export function computeZone(z: ZoneInput, sources: readonly Source[], res: number): ZoneResult {
  const g = zoneGrid(z, res);
  const values = new Float32Array(g.points.length);
  for (let i = 0; i < g.points.length; i++) values[i] = totalLevelAt(sources, g.points[i]!);
  return { zoneId: z.id, nx: g.nx, nz: g.nz, values, stats: sources.length ? zoneStats(values, z.targetSpl) : null };
}
