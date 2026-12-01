import { describe, expect, it } from 'vitest';
import { ATTENUATION_FLOOR, directivityGain, distanceLoss, planeAttenuation, powerSum, propagationMs, speedOfSound } from './core';

describe('distance law', () => {
  it('loses 6.02 dB per doubling of distance', () => {
    expect(distanceLoss(2) - distanceLoss(1)).toBeCloseTo(-6.0206, 3);
    expect(distanceLoss(20) - distanceLoss(10)).toBeCloseTo(-6.0206, 3);
  });
  it('loses 20 dB from 1 m to 10 m', () => {
    expect(distanceLoss(10)).toBeCloseTo(-20, 6);
  });
  it('clamps inside 1 m', () => {
    expect(distanceLoss(0.2)).toBe(-0);
  });
});

describe('power sum', () => {
  it('two equal sources give +3.01 dB', () => {
    expect(powerSum([100, 100])).toBeCloseTo(103.0103, 3);
  });
  it('ten equal sources give +10 dB', () => {
    expect(powerSum(Array(10).fill(90))).toBeCloseTo(100, 6);
  });
  it('a source 10 dB lower adds 0.41 dB', () => {
    expect(powerSum([100, 90])).toBeCloseTo(100.4139, 3);
  });
  it('empty sum is -Infinity', () => {
    expect(powerSum([])).toBe(-Infinity);
  });
});

describe('speed of sound and delay', () => {
  it('c(20 °C) ≈ 343.42 m/s', () => {
    expect(speedOfSound(20)).toBeCloseTo(343.42, 2);
    expect(speedOfSound(0)).toBeCloseTo(331.3, 6);
  });
  it('34.3 m at 343 m/s is 100 ms', () => {
    expect(propagationMs(34.3, 343)).toBeCloseTo(100, 9);
  });
});

describe('off-axis attenuation', () => {
  it('is -6 dB at half coverage angle', () => {
    expect(planeAttenuation(45, 90)).toBeCloseTo(-6, 9);
    expect(planeAttenuation(-20, 40)).toBeCloseTo(-6, 9);
    expect(planeAttenuation(0, 90)).toBe(-0);
  });
  it('wide: on axis 0 dB, horizontal half angle -6 dB', () => {
    const spec = { directivity: 'wide' as const, coverageH: 90, coverageV: 40 };
    expect(directivityGain(spec, [0, 0, 1])).toBeCloseTo(0, 9);
    const h = [Math.sin(Math.PI / 4), 0, Math.cos(Math.PI / 4)] as [number, number, number];
    expect(directivityGain(spec, h)).toBeCloseTo(-6, 6);
    const v = [0, Math.sin((20 * Math.PI) / 180), Math.cos((20 * Math.PI) / 180)] as [number, number, number];
    expect(directivityGain(spec, v)).toBeCloseTo(-6, 6);
  });
  it('wide: grows monotonically outside coverage and is floored', () => {
    const spec = { directivity: 'wide' as const, coverageH: 90, coverageV: 90 };
    let prev = 0;
    for (let a = 0; a <= 180; a += 5) {
      const r = (a * Math.PI) / 180;
      const g = directivityGain(spec, [Math.sin(r), 0, Math.cos(r)]);
      expect(g).toBeLessThanOrEqual(prev + 1e-9);
      expect(g).toBeGreaterThanOrEqual(ATTENUATION_FLOOR);
      prev = g;
    }
    expect(directivityGain(spec, [0, 0, -1])).toBe(ATTENUATION_FLOOR);
  });
  it('omni is 0 dB everywhere', () => {
    const spec = { directivity: 'omni' as const, coverageH: 360, coverageV: 360 };
    expect(directivityGain(spec, [0, 0, -1])).toBe(0);
  });
  it('cardioid: -6.02 dB at 90°, floor at the rear', () => {
    const spec = { directivity: 'cardioid' as const, coverageH: 360, coverageV: 360 };
    expect(directivityGain(spec, [0, 0, 1])).toBeCloseTo(0, 9);
    expect(directivityGain(spec, [1, 0, 0])).toBeCloseTo(-6.0206, 3);
    expect(directivityGain(spec, [0, 0, -1])).toBe(ATTENUATION_FLOOR);
  });
});
