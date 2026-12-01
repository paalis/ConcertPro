import { describe, expect, it } from 'vitest';
import { heatmapRange } from './results';

const z = (min: number, max: number) => ({ zoneId: 'z', nx: 1, nz: 1, values: new Float32Array(1), stats: { min, max, mean: 0, spread: 0, deviation: 0, withinTarget: 0 } });

describe('heatmapRange', () => {
  it('auto range spans all zones in whole dB', () => {
    expect(heatmapRange({ a: z(90.4, 101.2), b: z(95, 104.1) }, { auto: true, min: 0, max: 1 })).toEqual({ min: 90, max: 105 });
  });
  it('falls back to settings without results and honours fixed ranges', () => {
    expect(heatmapRange({}, { auto: true, min: 80, max: 110 })).toEqual({ min: 80, max: 110 });
    expect(heatmapRange({ a: z(1, 2) }, { auto: false, min: 85, max: 105 })).toEqual({ min: 85, max: 105 });
  });
});
