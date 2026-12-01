import type { KindOf, ObjectKind, Project, SpeakerModel, Vec3 } from '../model/schema';
import { buildSources, totalLevelAt, type ModelResolver } from '../acoustics/sources';
import { computeZone, type ZoneStats } from '../acoustics/zones';
import { arrivalTable, type ArrivalRow } from '../acoustics/delay';
import { speedOfSound } from '../acoustics/core';
import { layoutArray } from '../geometry/arrayLayout';

export interface EquipmentRow {
  model: SpeakerModel | null;
  modelId: string;
  qty: number;
  unitWeight: number;
  totalWeight: number;
}

/** Speaker count and weight per model (array modules counted individually). Hidden objects included, muted too. */
export function equipmentList(p: Project, resolve: ModelResolver): { rows: EquipmentRow[]; totalQty: number; totalWeight: number } {
  const map = new Map<string, EquipmentRow>();
  for (const o of p.objects) {
    if (o.kind !== 'speaker' && o.kind !== 'array') continue;
    const n = o.kind === 'array' ? o.count : 1;
    const m = resolve(o.modelId) ?? null;
    const row = map.get(o.modelId) ?? { model: m, modelId: o.modelId, qty: 0, unitWeight: m?.weightKg ?? 0, totalWeight: 0 };
    row.qty += n;
    row.totalWeight = row.qty * row.unitWeight;
    map.set(o.modelId, row);
  }
  const rows = [...map.values()].sort((a, b) => (a.model?.category ?? '').localeCompare(b.model?.category ?? '') || (a.model?.name ?? '').localeCompare(b.model?.name ?? ''));
  return { rows, totalQty: rows.reduce((s, r) => s + r.qty, 0), totalWeight: rows.reduce((s, r) => s + r.totalWeight, 0) };
}

export interface ArrayRow {
  name: string;
  model: string;
  count: number;
  mode: 'flown' | 'ground';
  position: Vec3;
  yaw: number;
  topTilt: number;
  splays: number[];
  bottom: number;
  weight: number;
}

export function arrayRows(p: Project, resolve: ModelResolver): ArrayRow[] {
  return p.objects
    .filter((o): o is KindOf<'array'> => o.kind === 'array')
    .map((o) => {
      const m = resolve(o.modelId);
      const mods = m ? layoutArray(o, m) : [];
      const bottom = m && mods.length ? Math.min(...mods.map((x) => x.center[1] - m.height / 2)) : o.position[1];
      return { name: o.name, model: m?.name ?? o.modelId, count: o.count, mode: o.mode, position: o.position, yaw: o.rotation.yaw, topTilt: o.rotation.tilt, splays: o.splays, bottom, weight: (m?.weightKg ?? 0) * o.count };
    });
}

export function otherItems(p: Project): Array<{ kind: ObjectKind; names: string[] }> {
  const kinds: ObjectKind[] = ['platform', 'truss', 'rigpoint', 'stand', 'foh', 'stagebox', 'audience', 'listener'];
  return kinds.map((k) => ({ kind: k, names: p.objects.filter((o) => o.kind === k).map((o) => o.name) })).filter((x) => x.names.length > 0);
}

export interface ZoneSummary {
  name: string;
  target: number;
  stats: ZoneStats | null;
}

export function zoneSummaries(p: Project, resolve: ModelResolver): ZoneSummary[] {
  const sources = buildSources(p.objects, resolve, p.settings.sourceFilter);
  return p.objects
    .filter((o): o is KindOf<'audience'> => o.kind === 'audience' && o.visible)
    .map((z) => ({ name: z.name, target: z.targetSpl, stats: computeZone(z, sources, p.settings.heatmapResolution).stats }));
}

export interface ListenerDelay {
  name: string;
  total: number;
  rows: ArrivalRow[];
}

export function listenerDelays(p: Project, resolve: ModelResolver): ListenerDelay[] {
  const all = buildSources(p.objects, resolve, 'all');
  const filtered = buildSources(p.objects, resolve, p.settings.sourceFilter);
  const c = speedOfSound(p.environment.temperatureC);
  return p.objects
    .filter((o): o is KindOf<'listener'> => o.kind === 'listener')
    .sort((a, b) => (a.id === p.selectedListenerId ? -1 : b.id === p.selectedListenerId ? 1 : 0))
    .map((l) => {
      const ear: Vec3 = [l.position[0], l.position[1] + l.earHeight, l.position[2]];
      return { name: l.name, total: totalLevelAt(filtered, ear), rows: arrivalTable(all, ear, c, p.settings.haasOffsetMs) };
    });
}

/** jsPDF's built-in fonts only cover WinAnsi; map common typographic characters. */
export function pdfSafe(s: string): string {
  return s
    .replace(/[\u2012\u2013\u2014\u2212]/g, '-')
    .replace(/\u2192/g, '->')
    .replace(/\u2026/g, '...')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2248/g, '~')
    .replace(/[\u0100-\uffff]/g, '?');
}
