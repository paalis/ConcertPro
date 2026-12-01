import { describe, expect, it } from 'vitest';
import { createProject } from './factories';
import { migrateProject, ProjectFileError } from './migrate';
import { BUILTIN_MODELS } from './library';
import { SCHEMA_VERSION, SpeakerModelSchema } from './schema';

describe('project schema', () => {
  it('new project round-trips through JSON + migrate', () => {
    const p = createProject('indoor', 'Test');
    const back = migrateProject(JSON.parse(JSON.stringify(p)));
    expect(back).toEqual(p);
  });
  it('migrates a v0 file without schemaVersion', () => {
    const v0 = { id: 'p1', name: 'Gammel', room: { kind: 'indoor', width: 20, depth: 30, height: 10 }, objects: [] };
    const p = migrateProject(v0);
    expect(p.schemaVersion).toBe(SCHEMA_VERSION);
    expect(p.room.type).toBe('indoor');
    expect(p.settings.heatmapResolution).toBe(0.5);
    expect(p.environment.temperatureC).toBe(20);
  });
  it('rejects garbage and newer versions', () => {
    expect(() => migrateProject(null)).toThrow(ProjectFileError);
    expect(() => migrateProject([])).toThrow(ProjectFileError);
    expect(() => migrateProject({ schemaVersion: 999 })).toThrow(/newer-version/);
    expect(() => migrateProject({ schemaVersion: 1, id: 'x' })).toThrow(ProjectFileError);
  });
  it('built-in models are valid and generic', () => {
    for (const m of BUILTIN_MODELS) {
      expect(SpeakerModelSchema.parse(m)).toEqual(m);
      expect(m.manufacturer).toBe('');
      expect(m.builtin).toBe(true);
    }
  });
});
