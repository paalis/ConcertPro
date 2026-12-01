import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ModelLibraryFileSchema } from './schema';
import { BUILTIN_MODELS } from './library';

describe('Petors model file (public/models/petors-anleggsregister.json)', () => {
  const file = ModelLibraryFileSchema.parse(JSON.parse(readFileSync('public/models/petors-anleggsregister.json', 'utf8')));
  it('contains valid user models with unique ids and a source note', () => {
    expect(file.models).toHaveLength(7);
    const ids = new Set(file.models.map((m) => m.id));
    expect(ids.size).toBe(file.models.length);
    for (const m of file.models) {
      expect(m.builtin).toBe(false);
      expect(m.manufacturer).not.toBe('');
      expect(m.notes).toMatch(/Kilde:/);
      expect(BUILTIN_MODELS.some((b) => b.id === m.id)).toBe(false);
    }
  });
});
