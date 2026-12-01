import { create } from 'zustand';
import { produce, type Draft } from 'immer';
import type { Project, Room, SceneObject, Settings, SpeakerModel } from '../model/schema';
import { newId } from '../model/ids';
import { mirrorObject } from '../geometry/mirror';
import { pushPast, redo as redoH, undo as undoH, type History } from './history';

type Recipe = (draft: Draft<Project>) => void;

export interface ProjectState {
  project: Project | null;
  history: History<Project>;
  /** Snapshot taken at beginTransient; while set, edits do not create history entries. */
  transientBase: Project | null;
  selection: string[];
  /** Viewer access to a shared project: all edits are ignored. */
  readOnly: boolean;

  load(p: Project): void;
  setReadOnly(v: boolean): void;
  /** Replace the project with a newer remote version (keeps selection where possible). */
  replaceFromRemote(p: Project, readOnly: boolean): void;
  close(): void;
  edit(recipe: Recipe): void;
  undo(): void;
  redo(): void;
  beginTransient(): void;
  endTransient(): void;

  select(ids: string[], mode?: 'replace' | 'toggle' | 'add'): void;
  selectAll(): void;
  clearSelection(): void;

  addObjects(objs: SceneObject[], select?: boolean): void;
  updateObject(id: string, recipe: (o: Draft<SceneObject>) => void): void;
  updateObjects(ids: readonly string[], recipe: (o: Draft<SceneObject>) => void): void;
  removeObjects(ids: readonly string[]): void;
  duplicate(ids: readonly string[], offset?: [number, number, number]): void;
  mirror(ids: readonly string[], copy: boolean): void;
  group(ids: readonly string[], name: string): void;
  ungroup(ids: readonly string[]): void;
  setRoom(room: Room): void;
  updateSettings(patch: Partial<Settings>): void;
  /** Ensure a (user) model is embedded in the project (no-op for built-ins). */
  embedModel(model: SpeakerModel): void;
}

const touch = (d: Draft<Project>) => {
  d.updatedAt = new Date().toISOString();
};

export const useProject = create<ProjectState>()((set, get) => ({
  project: null,
  history: { past: [], future: [] },
  transientBase: null,
  selection: [],
  readOnly: false,

  setReadOnly(v) {
    if (get().readOnly !== v) set({ readOnly: v });
  },
  replaceFromRemote(p, readOnly) {
    set({ project: p, history: { past: [], future: [] }, transientBase: null, readOnly, selection: pruneSelection(get().selection, p) });
  },

  load(p) {
    set({ project: p, history: { past: [], future: [] }, transientBase: null, selection: [], readOnly: false });
  },
  close() {
    set({ project: null, history: { past: [], future: [] }, transientBase: null, selection: [], readOnly: false });
  },

  edit(recipe) {
    const { project, history, transientBase, readOnly } = get();
    if (!project || readOnly) return;
    const next = produce(project, (d) => {
      recipe(d);
      touch(d);
    });
    if (next === project) return;
    if (transientBase) set({ project: next });
    else set({ project: next, history: pushPast(history, project) });
  },

  undo() {
    const { project, history } = get();
    if (!project || get().readOnly) return;
    const r = undoH(history, project);
    if (!r) return;
    set({ project: r.value, history: r.history, selection: pruneSelection(get().selection, r.value) });
  },
  redo() {
    const { project, history } = get();
    if (!project || get().readOnly) return;
    const r = redoH(history, project);
    if (!r) return;
    set({ project: r.value, history: r.history, selection: pruneSelection(get().selection, r.value) });
  },

  beginTransient() {
    const { project, transientBase } = get();
    if (!project || transientBase) return;
    set({ transientBase: project });
  },
  endTransient() {
    const { project, transientBase, history } = get();
    if (!transientBase) return;
    if (project && project !== transientBase) set({ transientBase: null, history: pushPast(history, transientBase) });
    else set({ transientBase: null });
  },

  select(ids, mode = 'replace') {
    const cur = get().selection;
    if (mode === 'replace') set({ selection: [...new Set(ids)] });
    else if (mode === 'add') set({ selection: [...new Set([...cur, ...ids])] });
    else {
      const s = new Set(cur);
      const allIn = ids.every((id) => s.has(id));
      for (const id of ids) {
        if (allIn) s.delete(id);
        else s.add(id);
      }
      set({ selection: [...s] });
    }
  },
  selectAll() {
    const p = get().project;
    if (p) set({ selection: p.objects.filter((o) => o.visible).map((o) => o.id) });
  },
  clearSelection() {
    if (get().selection.length) set({ selection: [] });
  },

  addObjects(objs, select = true) {
    get().edit((d) => {
      d.objects.push(...(objs as Draft<SceneObject>[]));
    });
    if (select) set({ selection: objs.map((o) => o.id) });
  },
  updateObject(id, recipe) {
    get().edit((d) => {
      const o = d.objects.find((x) => x.id === id);
      if (o) recipe(o);
    });
  },
  updateObjects(ids, recipe) {
    const s = new Set(ids);
    get().edit((d) => {
      for (const o of d.objects) if (s.has(o.id)) recipe(o);
    });
  },
  removeObjects(ids) {
    const s = new Set(ids);
    get().edit((d) => {
      d.objects = d.objects.filter((o) => !s.has(o.id) || o.locked);
      if (d.selectedListenerId && s.has(d.selectedListenerId)) d.selectedListenerId = null;
    });
    set({ selection: get().selection.filter((id) => get().project?.objects.some((o) => o.id === id)) });
  },
  duplicate(ids, offset = [1, 0, 0]) {
    const p = get().project;
    if (!p) return;
    const groupMap = new Map<string, string>();
    const copies = p.objects
      .filter((o) => ids.includes(o.id))
      .map((o) => {
        let groupId = o.groupId;
        if (groupId) {
          if (!groupMap.has(groupId)) groupMap.set(groupId, newId('g'));
          groupId = groupMap.get(groupId)!;
        }
        return {
          ...structuredClone(o),
          id: newId(),
          groupId,
          locked: false,
          position: [o.position[0] + offset[0], o.position[1] + offset[1], o.position[2] + offset[2]],
        } as SceneObject;
      });
    get().edit((d) => {
      for (const [oldId, nid] of groupMap) {
        const g = d.groups.find((x) => x.id === oldId);
        d.groups.push({ id: nid, name: g ? `${g.name} (2)` : nid });
      }
      d.objects.push(...(copies as Draft<SceneObject>[]));
    });
    set({ selection: copies.map((c) => c.id) });
  },
  mirror(ids, copy) {
    const p = get().project;
    if (!p) return;
    const targets = p.objects.filter((o) => ids.includes(o.id) && (copy || !o.locked));
    if (copy) {
      const copies = targets.map((o) => ({ ...mirrorObject(structuredClone(o)), id: newId(), locked: false, groupId: null }));
      get().edit((d) => {
        d.objects.push(...(copies as Draft<SceneObject>[]));
      });
      set({ selection: copies.map((c) => c.id) });
    } else {
      const byId = new Map(targets.map((o) => [o.id, mirrorObject(o)]));
      get().edit((d) => {
        d.objects = d.objects.map((o) => (byId.get(o.id) as Draft<SceneObject>) ?? o);
      });
    }
  },
  group(ids, name) {
    if (ids.length < 2) return;
    const gid = newId('g');
    get().edit((d) => {
      d.groups.push({ id: gid, name });
      for (const o of d.objects) if (ids.includes(o.id)) o.groupId = gid;
    });
  },
  ungroup(ids) {
    get().edit((d) => {
      const gids = new Set(d.objects.filter((o) => ids.includes(o.id) && o.groupId).map((o) => o.groupId!));
      for (const o of d.objects) if (o.groupId && gids.has(o.groupId)) o.groupId = null;
      d.groups = d.groups.filter((g) => !gids.has(g.id));
    });
  },
  setRoom(room) {
    get().edit((d) => {
      d.room = room;
    });
  },
  updateSettings(patch) {
    get().edit((d) => {
      Object.assign(d.settings, patch);
    });
  },
  embedModel(model) {
    if (model.builtin) return;
    const p = get().project;
    if (!p) return;
    const existing = p.models.find((m) => m.id === model.id);
    if (existing && JSON.stringify(existing) === JSON.stringify(model)) return;
    get().edit((d) => {
      const i = d.models.findIndex((m) => m.id === model.id);
      if (i >= 0) d.models[i] = model;
      else d.models.push(model);
    });
  },
}));

function pruneSelection(sel: string[], p: Project): string[] {
  const ids = new Set(p.objects.map((o) => o.id));
  return sel.filter((id) => ids.has(id));
}

/** Expand a selection to whole groups (clicking one member selects the group). */
export function expandToGroups(ids: readonly string[], objects: readonly SceneObject[]): string[] {
  const gids = new Set(objects.filter((o) => ids.includes(o.id) && o.groupId).map((o) => o.groupId!));
  if (gids.size === 0) return [...ids];
  return [...new Set([...ids, ...objects.filter((o) => o.groupId && gids.has(o.groupId)).map((o) => o.id)])];
}
