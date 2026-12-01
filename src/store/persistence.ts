import { createStore, del, get, set, type UseStore } from 'idb-keyval';
import type { Project, SpeakerModel } from '../model/schema';
import { SpeakerModelSchema } from '../model/schema';
import { migrateProject } from '../model/migrate';
import type { MetaStore, SyncMeta } from '../cloud/engine';

export interface ProjectIndexEntry {
  id: string;
  name: string;
  location: string;
  updatedAt: string;
  roomType: Project['room']['type'];
}

let store: UseStore | undefined;
function db(): UseStore {
  store ??= createStore('concertpro', 'kv');
  return store;
}

const K_INDEX = 'cp:index';
const K_LAST = 'cp:last';
const K_LIBRARY = 'cp:library';
const kProject = (id: string) => `cp:project:${id}`;
const kSync = (id: string) => `cp:sync:${id}`;

/** Cloud sync bookkeeping per project (outside the project file). */
export const syncMetaStore: MetaStore = {
  get: async (id) => (await get<SyncMeta>(kSync(id), db())) ?? null,
  set: async (m) => set(kSync(m.projectId), m, db()),
  del: async (id) => del(kSync(id), db()),
};

export async function listProjects(): Promise<ProjectIndexEntry[]> {
  const idx = (await get<ProjectIndexEntry[]>(K_INDEX, db())) ?? [];
  return [...idx].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveProject(p: Project): Promise<void> {
  await set(kProject(p.id), p, db());
  const idx = (await get<ProjectIndexEntry[]>(K_INDEX, db())) ?? [];
  const entry: ProjectIndexEntry = { id: p.id, name: p.name, location: p.location, updatedAt: p.updatedAt, roomType: p.room.type };
  const i = idx.findIndex((e) => e.id === p.id);
  if (i >= 0) idx[i] = entry;
  else idx.push(entry);
  await set(K_INDEX, idx, db());
}

export async function loadProject(id: string): Promise<Project | null> {
  const raw = await get<unknown>(kProject(id), db());
  return raw ? migrateProject(raw) : null;
}

export async function deleteProject(id: string): Promise<void> {
  await del(kProject(id), db());
  await del(kSync(id), db());
  const idx = (await get<ProjectIndexEntry[]>(K_INDEX, db())) ?? [];
  await set(K_INDEX, idx.filter((e) => e.id !== id), db());
  if ((await getLastProjectId()) === id) await setLastProjectId(null);
}

export async function getLastProjectId(): Promise<string | null> {
  return (await get<string | null>(K_LAST, db())) ?? null;
}

export async function setLastProjectId(id: string | null): Promise<void> {
  if (id) await set(K_LAST, id, db());
  else await del(K_LAST, db());
}

export async function loadUserLibrary(): Promise<SpeakerModel[]> {
  const raw = (await get<unknown[]>(K_LIBRARY, db())) ?? [];
  const out: SpeakerModel[] = [];
  for (const r of raw) {
    const p = SpeakerModelSchema.safeParse(r);
    if (p.success) out.push(p.data);
  }
  return out;
}

export async function saveUserLibrary(models: SpeakerModel[]): Promise<void> {
  await set(K_LIBRARY, models, db());
}

// ---------- binary assets (user-uploaded 3D models) ----------

const kAsset = (id: string) => `cp:asset:${id}`;

async function sha256Hex(buf: ArrayBuffer): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Store a file locally; returns a content-addressed id (same file → same id). */
export async function putAsset(blob: Blob): Promise<string> {
  const id = await sha256Hex(await blob.arrayBuffer());
  await set(kAsset(id), blob, db());
  return id;
}

export async function getAsset(id: string): Promise<Blob | null> {
  return (await get<Blob>(kAsset(id), db())) ?? null;
}
