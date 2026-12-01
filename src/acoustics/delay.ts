import type { SpeakerRole, Vec3 } from '../model/schema';
import { distance } from '../geometry/vec';
import { propagationMs } from './core';
import { levelAt, type Source } from './sources';

export interface ArrivalRow {
  objectId: string;
  name: string;
  role: SpeakerRole;
  distance: number;
  /** Pure propagation time, ms. */
  propagationMs: number;
  /** Propagation + processing delay already set, ms. */
  arrivalMs: number;
  level: number;
  currentDelayMs: number;
  /** Suggested total processing delay (fill/delay/sub), null for main or when no reference. */
  suggestedDelayMs: number | null;
}

/**
 * Arrival times at a listening position, one row per speaker object. For arrays
 * the module with the highest level at the position represents the array.
 * Suggested delay aligns non-main sources to the first main arrival plus an
 * optional precedence offset.
 */
export function arrivalTable(sources: readonly Source[], p: Vec3, c: number, haasOffsetMs = 0): ArrivalRow[] {
  const byObject = new Map<string, { s: Source; level: number }>();
  for (const s of sources) {
    const level = levelAt(s, p);
    const cur = byObject.get(s.objectId);
    if (!cur || level > cur.level) byObject.set(s.objectId, { s, level });
  }
  const rows: ArrivalRow[] = [];
  for (const { s, level } of byObject.values()) {
    const d = distance(s.origin, p);
    const prop = propagationMs(d, c);
    rows.push({
      objectId: s.objectId,
      name: s.objectName,
      role: s.role,
      distance: d,
      propagationMs: prop,
      arrivalMs: prop + s.delayMs,
      level,
      currentDelayMs: s.delayMs,
      suggestedDelayMs: null,
    });
  }
  const mains = rows.filter((r) => r.role === 'main');
  const ref = mains.length ? Math.min(...mains.map((r) => r.arrivalMs)) : null;
  if (ref !== null) {
    for (const r of rows) {
      if (r.role === 'main' || r.role === 'monitor') continue;
      r.suggestedDelayMs = Math.max(0, ref - r.propagationMs + haasOffsetMs);
    }
  }
  rows.sort((a, b) => a.arrivalMs - b.arrivalMs);
  return rows;
}
