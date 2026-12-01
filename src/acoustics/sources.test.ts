import { describe, expect, it } from 'vitest';
import { createArray, createObject, createSpeaker } from '../model/factories';
import { getBuiltinModel } from '../model/library';
import { arrivalTable } from './delay';
import { speedOfSound } from './core';
import { buildSources, levelAt, totalLevelAt } from './sources';
import { computeZone, zoneGrid, zoneStats } from './zones';

const top = getBuiltinModel('gen-top-12')!;
const sub = getBuiltinModel('gen-sub-18')!;
const la = getBuiltinModel('gen-la-10')!;
const resolve = (id: string) => getBuiltinModel(id);

describe('sources', () => {
  it('speaker source origin is the front face and level follows distance law', () => {
    const s = createSpeaker(top, 'L', [0, 2, 0]);
    const [src] = buildSources([s], resolve);
    expect(src!.origin[2]).toBeCloseTo(top.depth / 2, 9);
    const p1 = levelAt(src!, [0, 2, top.depth / 2 + 10]);
    const p2 = levelAt(src!, [0, 2, top.depth / 2 + 20]);
    expect(p1).toBeCloseTo(top.spl1m - 20, 6);
    expect(p1 - p2).toBeCloseTo(6.0206, 3);
  });
  it('two identical co-located speakers sum +3.01 dB', () => {
    const a = createSpeaker(top, 'A', [0, 2, 0]);
    const b = { ...createSpeaker(top, 'B', [0, 2, 0]) };
    const one = totalLevelAt(buildSources([a], resolve), [0, 2, 10]);
    const two = totalLevelAt(buildSources([a, b], resolve), [0, 2, 10]);
    expect(two - one).toBeCloseTo(3.0103, 3);
  });
  it('filters by role and skips muted/hidden', () => {
    const t = createSpeaker(top, 'T');
    const s = createSpeaker(sub, 'S');
    const m = { ...createSpeaker(top, 'M'), muted: true };
    const h = { ...createSpeaker(top, 'H'), visible: false };
    expect(buildSources([t, s, m, h], resolve, 'all')).toHaveLength(2);
    expect(buildSources([t, s], resolve, 'sub').map((x) => x.name)).toEqual(['S']);
    expect(buildSources([t, s], resolve, 'fullrange').map((x) => x.name)).toEqual(['T']);
  });
  it('arrays produce one source per module', () => {
    const arr = createArray(la, 'L', [0, 8, 0], 6);
    expect(buildSources([arr], resolve)).toHaveLength(6);
  });
});

describe('zones', () => {
  it('grid covers the rectangle at listener height', () => {
    const z = { ...createObject('audience', 'Z', [0, 0, 10]), width: 4, depth: 2, listenerHeight: 1.6 };
    const g = zoneGrid(z, 0.5);
    expect(g.nx).toBe(8);
    expect(g.nz).toBe(4);
    expect(g.points[0]).toEqual([-1.75, 1.6, 9.25]);
  });
  it('stats', () => {
    const s = zoneStats([90, 100, 110], 100)!;
    expect(s.min).toBe(90);
    expect(s.max).toBe(110);
    expect(s.mean).toBe(100);
    expect(s.spread).toBe(10);
    expect(s.deviation).toBe(0);
    expect(s.withinTarget).toBeCloseTo(1 / 3, 9);
  });
  it('computeZone gives finite values with sources and null stats without', () => {
    const z = createObject('audience', 'Z', [0, 0, 15]);
    const src = buildSources([createSpeaker(top, 'T', [0, 3, 0])], resolve);
    const r = computeZone(z, src, 1);
    expect(r.values.length).toBe(r.nx * r.nz);
    expect(r.stats).not.toBeNull();
    expect(computeZone(z, [], 1).stats).toBeNull();
  });
});

describe('delay table', () => {
  it('suggests delay aligning a delay speaker to the main arrival', () => {
    const c = 343;
    const main = createSpeaker(top, 'Main', [0, 3, 0]);
    const delay = { ...createSpeaker(getBuiltinModel('gen-delay-12')!, 'Delay', [0, 3, 34.3 - top.depth / 2]) };
    const p: [number, number, number] = [0, 3, 34.3 * 2 + top.depth / 2];
    const rows = arrivalTable(buildSources([main, delay], resolve), p, c);
    const m = rows.find((r) => r.name === 'Main')!;
    const d = rows.find((r) => r.name === 'Delay')!;
    expect(m.suggestedDelayMs).toBeNull();
    expect(m.propagationMs).toBeCloseTo(200, 1);
    expect(d.suggestedDelayMs).toBeCloseTo(m.arrivalMs - d.propagationMs, 6);
    expect(d.suggestedDelayMs!).toBeGreaterThan(90);
  });
  it('adds the Haas offset and never goes negative', () => {
    const main = createSpeaker(top, 'Main', [0, 3, 20]);
    const fill = createSpeaker(getBuiltinModel('gen-ff-5')!, 'FF', [0, 1, 0]);
    const rows = arrivalTable(buildSources([main, fill], resolve), [0, 1.6, 22], speedOfSound(20), 10);
    const ff = rows.find((r) => r.name === 'FF')!;
    expect(ff.suggestedDelayMs).toBeGreaterThanOrEqual(0);
  });
});

describe('axis tilt (wedge monitors)', () => {
  it('aims the source by object tilt + model axisTilt', () => {
    const wedge = { ...getBuiltinModel('gen-mon-12')!, id: 'w', axisTilt: 40 };
    const s = createSpeaker(wedge, 'W', [0, 0.2, 0]);
    const [src] = buildSources([s], (id) => (id === 'w' ? wedge : undefined));
    expect(src!.rotation.tilt).toBe(40);
  });
});
