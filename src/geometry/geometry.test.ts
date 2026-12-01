import { describe, expect, it } from 'vitest';
import { aimAt, aimVector, fromEuler, localToWorld, toEuler, worldToLocal } from './orientation';
import { layoutArray, normaliseSplays } from './arrayLayout';
import { mirrorName, mirrorObject } from './mirror';
import { createSpeaker } from '../model/factories';
import { getBuiltinModel } from '../model/library';
import { Euler, Vector3 } from 'three';

describe('orientation', () => {
  it('positive yaw turns +Z towards +X, positive tilt aims up', () => {
    const a = aimVector({ yaw: 90, tilt: 0, roll: 0 });
    expect(a[0]).toBeCloseTo(1, 9);
    expect(a[2]).toBeCloseTo(0, 9);
    const b = aimVector({ yaw: 0, tilt: 30, roll: 0 });
    expect(b[1]).toBeCloseTo(0.5, 9);
  });
  it('localToWorld/worldToLocal are inverse and match aimVector', () => {
    const rot = { yaw: 23, tilt: -11, roll: 7 };
    const w = localToWorld(rot, [0.3, -0.2, 1.1]);
    const l = worldToLocal(rot, w);
    expect(l[0]).toBeCloseTo(0.3, 9);
    expect(l[1]).toBeCloseTo(-0.2, 9);
    expect(l[2]).toBeCloseTo(1.1, 9);
    const f = localToWorld(rot, [0, 0, 1]);
    const a = aimVector(rot);
    f.forEach((v, i) => expect(v).toBeCloseTo(a[i]!, 9));
  });
  it('matches three.js Euler convention', () => {
    const rot = { yaw: 35, tilt: -12, roll: 4 };
    const [x, y, z, order] = toEuler(rot);
    const v = new Vector3(0.2, 0.5, 1).applyEuler(new Euler(x, y, z, order));
    const w = localToWorld(rot, [0.2, 0.5, 1]);
    expect(v.x).toBeCloseTo(w[0], 9);
    expect(v.y).toBeCloseTo(w[1], 9);
    expect(v.z).toBeCloseTo(w[2], 9);
    const back = fromEuler(x, y, z);
    expect(back.yaw).toBeCloseTo(35, 9);
    expect(back.tilt).toBeCloseTo(-12, 9);
  });
  it('aimAt', () => {
    const r = aimAt([0, 5, 0], [10, 5, 10]);
    expect(r.yaw).toBeCloseTo(45, 9);
    expect(r.tilt).toBeCloseTo(0, 9);
  });
});

describe('line array layout', () => {
  const model = { height: 0.25, depth: 0.5 };
  it('straight flown array hangs straight down from the pivot', () => {
    const p = layoutArray({ position: [0, 10, 0], rotation: { yaw: 0, tilt: 0, roll: 0 }, count: 4, splays: [0, 0, 0], mode: 'flown' }, model);
    expect(p).toHaveLength(4);
    expect(p[0]!.center[1]).toBeCloseTo(10 - 0.125, 9);
    expect(p[3]!.center[1]).toBeCloseTo(10 - 0.875, 9);
    expect(p[0]!.center[2]).toBeCloseTo(-0.25, 9);
    expect(p[0]!.acousticOrigin[2]).toBeCloseTo(0, 9);
  });
  it('flown splays accumulate downwards', () => {
    const p = layoutArray({ position: [0, 10, 0], rotation: { yaw: 0, tilt: 2, roll: 0 }, count: 4, splays: [1, 2, 3], mode: 'flown' }, model);
    expect(p.map((m) => m.rotation.tilt)).toEqual([2, 1, -1, -4]);
  });
  it('ground stack splays accumulate upwards', () => {
    const p = layoutArray({ position: [0, 0, 0], rotation: { yaw: 0, tilt: -5, roll: 0 }, count: 3, splays: [2, 3], mode: 'ground' }, model);
    expect(p.map((m) => m.rotation.tilt)).toEqual([-5, -3, 0]);
    expect(p[0]!.center[1]).toBeGreaterThan(0);
    expect(p[2]!.center[1]).toBeGreaterThan(p[1]!.center[1]);
  });
  it('yaw rotates the whole array around the pivot', () => {
    const p = layoutArray({ position: [5, 10, 0], rotation: { yaw: 90, tilt: 0, roll: 0 }, count: 1, splays: [], mode: 'flown' }, model);
    expect(p[0]!.center[0]).toBeCloseTo(5 - 0.25, 9);
    expect(p[0]!.center[2]).toBeCloseTo(0, 9);
  });
  it('normaliseSplays pads and trims', () => {
    expect(normaliseSplays([1, 2], 5)).toEqual([1, 2, 2, 2]);
    expect(normaliseSplays([1, 2, 3], 2)).toEqual([1]);
    expect(normaliseSplays([], 3)).toEqual([0, 0]);
  });
});

describe('mirror', () => {
  it('swaps L/R tokens', () => {
    expect(mirrorName('Hoved L')).toBe('Hoved R');
    expect(mirrorName('Sub R2')).toBe('Sub L2');
    expect(mirrorName('Front-fill venstre')).toBe('Front-fill høyre');
    expect(mirrorName('Lip fill')).toBe('Lip fill');
  });
  it('mirrors position and yaw around x = 0', () => {
    const s = { ...createSpeaker(getBuiltinModel('gen-top-12')!, 'Topp L', [-6, 2, 1]), rotation: { yaw: 15, tilt: -3, roll: 0 } };
    const m = mirrorObject(s);
    expect(m.position).toEqual([6, 2, 1]);
    expect(m.rotation.yaw).toBe(-15);
    expect(m.rotation.tilt).toBe(-3);
    expect(m.name).toBe('Topp R');
  });
});
