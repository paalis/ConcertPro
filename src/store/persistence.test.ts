import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { createProject } from '../model/factories';
import { deleteProject, getLastProjectId, listProjects, loadProject, saveProject, setLastProjectId, loadUserLibrary, saveUserLibrary } from './persistence';
import { BUILTIN_MODELS } from '../model/library';

describe('persistence (IndexedDB)', () => {
  it('saves, lists, loads and deletes projects', async () => {
    const a = createProject('indoor', 'A');
    const b = { ...createProject('outdoor', 'B'), updatedAt: '2999-01-01T00:00:00.000Z' };
    await saveProject(a);
    await saveProject(b);
    await setLastProjectId(a.id);
    const list = await listProjects();
    expect(list.map((e) => e.name)).toEqual(['B', 'A']);
    expect(await loadProject(a.id)).toEqual(a);
    expect(await getLastProjectId()).toBe(a.id);
    await deleteProject(a.id);
    expect(await loadProject(a.id)).toBeNull();
    expect(await getLastProjectId()).toBeNull();
    expect((await listProjects()).map((e) => e.name)).toEqual(['B']);
  });
  it('stores the user model library', async () => {
    const m = { ...BUILTIN_MODELS[0]!, id: 'u1', name: 'Min topp', builtin: false };
    await saveUserLibrary([m]);
    expect(await loadUserLibrary()).toEqual([m]);
  });
});
