import { create } from 'zustand';
import type { ZoneResult } from '../acoustics/zones';

interface ResultsState {
  zones: Record<string, ZoneResult>;
  computing: boolean;
  lastMs: number;
  /** Bumped whenever new results arrive. */
  version: number;
  setResults(results: ZoneResult[], ms: number): void;
  setComputing(v: boolean): void;
  clear(): void;
}

export const useResults = create<ResultsState>()((set, get) => ({
  zones: {},
  computing: false,
  lastMs: 0,
  version: 0,
  setResults: (results, ms) => set({ zones: Object.fromEntries(results.map((r) => [r.zoneId, r])), computing: false, lastMs: ms, version: get().version + 1 }),
  setComputing: (computing) => set({ computing }),
  clear: () => set({ zones: {}, computing: false, version: get().version + 1 }),
}));

/** Colour range: fixed from settings, or auto from all zone results (whole dB). */
export function heatmapRange(zones: Record<string, ZoneResult>, setting: { auto: boolean; min: number; max: number }): { min: number; max: number } {
  if (!setting.auto) return { min: setting.min, max: Math.max(setting.min + 1, setting.max) };
  let min = Infinity, max = -Infinity;
  for (const z of Object.values(zones)) {
    if (!z.stats) continue;
    min = Math.min(min, z.stats.min);
    max = Math.max(max, z.stats.max);
  }
  if (!Number.isFinite(min)) return { min: setting.min, max: setting.max };
  const lo = Math.floor(min), hi = Math.ceil(max);
  return { min: lo, max: Math.max(lo + 1, hi) };
}
