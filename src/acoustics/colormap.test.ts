import { describe, expect, it } from 'vitest';
import { viridis, zoneToRgba } from './colormap';

describe('viridis', () => {
  it('has the expected end points and clamps', () => {
    expect(viridis(0)).toEqual([0x44, 0x01, 0x54]);
    expect(viridis(1)).toEqual([0xfd, 0xe7, 0x25]);
    expect(viridis(-5)).toEqual(viridis(0));
    expect(viridis(7)).toEqual(viridis(1));
  });
  it('is monotonic in lightness (green channel rises)', () => {
    let prev = -1;
    for (let t = 0; t <= 1; t += 0.05) {
      const g = viridis(t)[1];
      expect(g).toBeGreaterThanOrEqual(prev);
      prev = g;
    }
  });
  it('flips rows and marks non-finite cells transparent', () => {
    const rgba = zoneToRgba([0, 1, NaN, 1], 2, 2, 0, 1);
    // row 0 of the input lands in the last texture row
    expect(Array.from(rgba.slice(8, 12))).toEqual([0x44, 0x01, 0x54, 235]);
    expect(rgba[3]).toBe(0);
  });
});
