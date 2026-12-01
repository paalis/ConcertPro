import { useCallback } from 'react';
import { create } from 'zustand';
import type { SpeakerModel } from '../model/schema';
import { BUILTIN_MODELS, resolveModel } from '../model/library';
import { loadUserLibrary, saveUserLibrary } from './persistence';
import { useProject } from './project';

interface LibraryState {
  userModels: SpeakerModel[];
  loaded: boolean;
  init(): Promise<void>;
  upsert(m: SpeakerModel): void;
  remove(id: string): void;
  /** Merge models (e.g. from an imported project or model file). Returns number added/updated. */
  merge(models: SpeakerModel[], overwrite: boolean): number;
}

export const useLibrary = create<LibraryState>()((set, get) => ({
  userModels: [],
  loaded: false,
  async init() {
    if (get().loaded) return;
    try {
      set({ userModels: await loadUserLibrary(), loaded: true });
    } catch {
      set({ loaded: true });
    }
  },
  upsert(m) {
    const model = { ...m, builtin: false };
    const list = get().userModels.slice();
    const i = list.findIndex((x) => x.id === model.id);
    if (i >= 0) list[i] = model;
    else list.push(model);
    set({ userModels: list });
    void saveUserLibrary(list);
    // Keep the copy embedded in the open project in sync.
    const p = useProject.getState().project;
    if (p?.models.some((x) => x.id === model.id)) useProject.getState().embedModel(model);
  },
  remove(id) {
    const list = get().userModels.filter((m) => m.id !== id);
    set({ userModels: list });
    void saveUserLibrary(list);
  },
  merge(models, overwrite) {
    const list = get().userModels.slice();
    let n = 0;
    for (const m of models) {
      if (m.builtin || BUILTIN_MODELS.some((b) => b.id === m.id)) continue;
      const i = list.findIndex((x) => x.id === m.id);
      if (i < 0) {
        list.push({ ...m, builtin: false });
        n++;
      } else if (overwrite) {
        list[i] = { ...m, builtin: false };
        n++;
      }
    }
    if (n) {
      set({ userModels: list });
      void saveUserLibrary(list);
    }
    return n;
  },
}));

/** Resolve a model id against built-ins, the open project and the user library. */
export function useResolveModel(): (id: string) => SpeakerModel | undefined {
  const projectModels = useProject((s) => s.project?.models);
  const userModels = useLibrary((s) => s.userModels);
  return useCallback((id: string) => resolveModel(id, projectModels ?? [], userModels), [projectModels, userModels]);
}

export function resolveModelNow(id: string): SpeakerModel | undefined {
  return resolveModel(id, useProject.getState().project?.models ?? [], useLibrary.getState().userModels);
}
