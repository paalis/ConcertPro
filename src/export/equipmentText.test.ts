import { describe, expect, it } from 'vitest';
import { createExampleProject } from '../model/example';
import { getBuiltinModel } from '../model/library';
import { equipmentText } from './equipmentText';

describe('equipmentText', () => {
  it('lists quantities per model, totals, arrays and other items', () => {
    const txt = equipmentText(createExampleProject(), getBuiltinModel);
    expect(txt).toContain('16 × Generisk line array-modul 2×10"');
    expect(txt).toContain('4 × Generisk sub 18"');
    expect(txt).toContain('Totalt: 24 høyttalere, 776,0 kg');
    expect(txt).toContain('- Hoved L: 8 × Generisk line array-modul 2×10" (Hengt)');
    expect(txt).toContain('- 2 × Hengepunkt');
    expect(txt).not.toContain('Lytteposisjon');
  });
});
