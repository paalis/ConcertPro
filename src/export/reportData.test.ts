import { describe, expect, it } from 'vitest';
import { createExampleProject } from '../model/example';
import { getBuiltinModel } from '../model/library';
import { arrayRows, equipmentList, listenerDelays, pdfSafe, zoneSummaries } from './reportData';

describe('report data', () => {
  const p = createExampleProject();
  it('equipment list counts array modules and sums weight', () => {
    const eq = equipmentList(p, getBuiltinModel);
    const la = eq.rows.find((r) => r.modelId === 'gen-la-10')!;
    expect(la.qty).toBe(16);
    expect(la.totalWeight).toBe(16 * 32);
    expect(eq.totalQty).toBe(16 + 4 + 4);
    expect(eq.totalWeight).toBe(16 * 32 + 4 * 60 + 4 * 6);
  });
  it('array rows include bottom trim below the rig point', () => {
    const rows = arrayRows(p, getBuiltinModel);
    expect(rows).toHaveLength(2);
    expect(rows[0]!.bottom).toBeLessThan(rows[0]!.position[1]);
  });
  it('zone summaries and listener delays are computed', () => {
    const z = zoneSummaries(p, getBuiltinModel);
    expect(z[0]!.stats!.mean).toBeGreaterThan(90);
    const d = listenerDelays(p, getBuiltinModel);
    expect(d).toHaveLength(2);
    expect(d[0]!.name).toBe('Lytter front');
    expect(d[0]!.rows.some((r) => r.suggestedDelayMs !== null)).toBe(true);
  });
  it('pdfSafe keeps Norwegian letters and maps typography', () => {
    expect(pdfSafe('Høyre – æøå −3 → 5…')).toBe('Høyre - æøå -3 -> 5...');
    expect(pdfSafe('± ° ×')).toBe('± ° ×');
  });
});
