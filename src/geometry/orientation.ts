import type { Rotation, Vec3 } from '../model/schema';
import { DEG } from './vec';

// Rotation convention: R = Ry(yaw) · Rx(−tilt) · Rz(roll)  (three.js Euler order 'YXZ'
// with x = −tilt). Positive yaw turns +Z towards +X, positive tilt aims upward.

function rx(v: Vec3, a: number): Vec3 {
  const c = Math.cos(a), s = Math.sin(a);
  return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c];
}
function ry(v: Vec3, a: number): Vec3 {
  const c = Math.cos(a), s = Math.sin(a);
  return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
}
function rz(v: Vec3, a: number): Vec3 {
  const c = Math.cos(a), s = Math.sin(a);
  return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]];
}

/** Local (x right, y up, z forward) → world direction. */
export function localToWorld(rot: Rotation, v: Vec3): Vec3 {
  return ry(rx(rz(v, rot.roll * DEG), -rot.tilt * DEG), rot.yaw * DEG);
}

/** World direction → local frame of an object with rotation `rot`. */
export function worldToLocal(rot: Rotation, v: Vec3): Vec3 {
  return rz(rx(ry(v, -rot.yaw * DEG), rot.tilt * DEG), -rot.roll * DEG);
}

/** Unit on-axis vector. */
export function aimVector(rot: Rotation): Vec3 {
  const y = rot.yaw * DEG, t = rot.tilt * DEG;
  return [Math.cos(t) * Math.sin(y), Math.sin(t), Math.cos(t) * Math.cos(y)];
}

/** three.js Euler parameters for a rotation. */
export function toEuler(rot: Rotation): [number, number, number, 'YXZ'] {
  return [-rot.tilt * DEG, rot.yaw * DEG, rot.roll * DEG, 'YXZ'];
}

/** Inverse of toEuler (Euler in YXZ order, radians). */
export function fromEuler(x: number, y: number, z: number): Rotation {
  return { yaw: y / DEG, tilt: -x / DEG, roll: z / DEG };
}

/** Yaw/tilt that aims from `from` at `to`. */
export function aimAt(from: Vec3, to: Vec3): { yaw: number; tilt: number } {
  const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2];
  return { yaw: Math.atan2(dx, dz) / DEG, tilt: Math.atan2(dy, Math.hypot(dx, dz)) / DEG };
}
