import type { ArrayObject, Rotation, SpeakerModel, Vec3 } from '../model/schema';
import { localToWorld } from './orientation';
import { add, DEG } from './vec';

export interface ModulePlacement {
  index: number;
  /** World-space centre of the module box. */
  center: Vec3;
  /** World rotation of the module (yaw from array, tilt per module). */
  rotation: Rotation;
  /** Acoustic origin: centre of the front face. */
  acousticOrigin: Vec3;
}

/**
 * Lay out a line array. Modules hinge at the front edge (splay opens at the back).
 *
 * flown:  `position` is the front-top pivot of the top module (rig/trim point).
 *         Module 0 is the top module and has tilt = rotation.tilt. Each next module
 *         below is tilted `splay[i]` further down.
 * ground: `position` is the front-bottom edge of the bottom module (on the floor or
 *         on top of the subs). Module 0 is the bottom module with tilt = rotation.tilt,
 *         each module above is tilted `splay[i]` further up.
 */
export function layoutArray(array: Pick<ArrayObject, 'position' | 'rotation' | 'count' | 'splays' | 'mode'>, model: Pick<SpeakerModel, 'height' | 'depth'>): ModulePlacement[] {
  const h = model.height;
  const dp = model.depth;
  const flown = array.mode === 'flown';
  const yawOnly: Rotation = { yaw: array.rotation.yaw, tilt: 0, roll: 0 };
  const out: ModulePlacement[] = [];
  let pivot: [number, number, number] = [0, 0, 0];
  let angle = array.rotation.tilt;
  for (let i = 0; i < array.count; i++) {
    const a = angle * DEG;
    const f: Vec3 = [0, Math.sin(a), Math.cos(a)];
    const u: Vec3 = [0, Math.cos(a), -Math.sin(a)];
    const sign = flown ? -1 : 1; // along u: down for flown, up for ground
    const local: Vec3 = [
      0,
      pivot[1] + sign * (h / 2) * u[1] - (dp / 2) * f[1],
      pivot[2] + sign * (h / 2) * u[2] - (dp / 2) * f[2],
    ];
    const ac: Vec3 = [0, pivot[1] + sign * (h / 2) * u[1], pivot[2] + sign * (h / 2) * u[2]];
    out.push({
      index: i,
      center: add(array.position, localToWorld(yawOnly, local)),
      rotation: { yaw: array.rotation.yaw, tilt: angle, roll: 0 },
      acousticOrigin: add(array.position, localToWorld(yawOnly, ac)),
    });
    pivot = [0, pivot[1] + sign * h * u[1], pivot[2] + sign * h * u[2]];
    const splay = array.splays[i] ?? 0;
    angle = flown ? angle - splay : angle + splay;
  }
  return out;
}

/** Normalise the splay list to count-1 entries (pads with last value or 0). */
export function normaliseSplays(splays: readonly number[], count: number): number[] {
  const n = Math.max(0, count - 1);
  const out = splays.slice(0, n);
  const fill = out.length > 0 ? (out[out.length - 1] ?? 0) : 0;
  while (out.length < n) out.push(fill);
  return out;
}
