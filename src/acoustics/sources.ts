import type { Rotation, SceneObject, SourceFilter, SpeakerModel, SpeakerRole, Vec3 } from '../model/schema';
import { layoutArray } from '../geometry/arrayLayout';
import { localToWorld, worldToLocal } from '../geometry/orientation';
import { add, sub, length } from '../geometry/vec';
import { directivityGain, distanceLoss, MIN_DISTANCE, type DirectivitySpec } from './core';

/** A single point source ready for evaluation (serialisable, worker-safe). */
export interface Source extends DirectivitySpec {
  /** Unique per source (object id, or object id + module index). */
  id: string;
  objectId: string;
  name: string;
  objectName: string;
  origin: Vec3;
  rotation: Rotation;
  /** SPL at 1 m on axis incl. instance gain. */
  level1m: number;
  delayMs: number;
  role: SpeakerRole;
}

export type ModelResolver = (id: string) => SpeakerModel | undefined;

export function passesFilter(role: SpeakerRole, filter: SourceFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'sub') return role === 'sub';
  return role !== 'sub';
}

/** Build point sources from scene objects. Hidden, muted or unresolved objects are skipped. */
export function buildSources(objects: readonly SceneObject[], resolve: ModelResolver, filter: SourceFilter = 'all'): Source[] {
  const out: Source[] = [];
  for (const o of objects) {
    if (o.kind !== 'speaker' && o.kind !== 'array') continue;
    if (!o.visible || o.muted || !passesFilter(o.role, filter)) continue;
    const m = resolve(o.modelId);
    if (!m) continue;
    const spec = { directivity: m.directivity, coverageH: m.coverageH, coverageV: m.coverageV };
    if (o.kind === 'speaker') {
      out.push({
        ...spec,
        id: o.id,
        objectId: o.id,
        name: o.name,
        objectName: o.name,
        origin: add(o.position, localToWorld(o.rotation, [0, 0, m.depth / 2])),
        rotation: m.axisTilt ? { ...o.rotation, tilt: o.rotation.tilt + m.axisTilt } : o.rotation,
        level1m: m.spl1m + o.gain,
        delayMs: o.delayMs,
        role: o.role,
      });
    } else {
      for (const p of layoutArray(o, m)) {
        out.push({
          ...spec,
          id: `${o.id}#${p.index}`,
          objectId: o.id,
          name: `${o.name} ${p.index + 1}`,
          objectName: o.name,
          origin: p.acousticOrigin,
          rotation: p.rotation,
          level1m: m.spl1m + o.gain,
          delayMs: o.delayMs,
          role: o.role,
        });
      }
    }
  }
  return out;
}

/** Level (dB SPL) of one source at a world point. */
export function levelAt(s: Source, p: Vec3): number {
  const v = sub(p, s.origin);
  const d = length(v);
  if (d < 1e-9) return s.level1m;
  const dir = directivityGain(s, worldToLocal(s.rotation, v));
  return s.level1m + dir + distanceLoss(Math.max(d, MIN_DISTANCE));
}

/** Incoherent total level of all sources at a world point. */
export function totalLevelAt(sources: readonly Source[], p: Vec3): number {
  let sum = 0;
  for (const s of sources) sum += 10 ** (levelAt(s, p) / 10);
  return sum > 0 ? 10 * Math.log10(sum) : -Infinity;
}
