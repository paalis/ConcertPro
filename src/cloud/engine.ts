import type { Project } from '../model/schema';
import { migrateProject } from '../model/migrate';
import { newId } from '../model/ids';
import { canEdit, roleFor, toSharingLists, type ShareEntry } from './sharing';
import { MAX_JSON_BYTES, type CloudBackend, type CloudProjectDoc, type CloudRole, type CloudUser } from './types';

/** Local bookkeeping for a project that is linked to the cloud (kept outside the project file). */
export interface SyncMeta {
  projectId: string;
  /** Last cloud revision this device has seen / written. */
  rev: number;
  role: CloudRole;
  /** Local edits not yet in the cloud. */
  dirty: boolean;
}

export interface MetaStore {
  get(id: string): Promise<SyncMeta | null>;
  set(m: SyncMeta): Promise<void>;
  del(id: string): Promise<void>;
}

/** How the engine talks to the editor. */
export interface SyncHost {
  current(): Project | null;
  /** Persist a project locally (IndexedDB). */
  saveLocal(p: Project): Promise<void>;
  /** Replace the open project with a remote version. */
  applyRemote(p: Project, readOnly: boolean): void;
  setReadOnly(readOnly: boolean): void;
}

export type SyncStatus = 'local' | 'synced' | 'pending' | 'syncing' | 'offline' | 'conflict' | 'error' | 'lost';

export interface Conflict {
  local: Project;
  remote: Project;
  remoteRev: number;
  updatedBy: string;
}

export interface SyncState {
  status: SyncStatus;
  role: CloudRole | null;
  ownerEmail: string;
  editors: string[];
  viewers: string[];
  conflict: Conflict | null;
  error: string | null;
}

export const INITIAL_SYNC_STATE: SyncState = { status: 'local', role: null, ownerEmail: '', editors: [], viewers: [], conflict: null, error: null };

export class SyncError extends Error {}

function isOffline(e: unknown): boolean {
  const code = (e as { code?: string } | null)?.code ?? '';
  return code === 'unavailable' || code.includes('network') || (typeof navigator !== 'undefined' && navigator.onLine === false);
}

export function parseRemote(doc: CloudProjectDoc): Project {
  return migrateProject(JSON.parse(doc.json));
}

export class SyncEngine {
  user: CloudUser | null = null;
  private meta: SyncMeta | null = null;
  private state: SyncState = { ...INITIAL_SYNC_STATE };
  private unwatch: (() => void) | null = null;
  private pushing = false;
  private pushAgain = false;
  private editSeq = 0;
  private stashed: CloudProjectDoc | null | undefined = undefined;

  constructor(
    private backend: CloudBackend,
    private metas: MetaStore,
    private host: SyncHost,
    private emit: (s: SyncState) => void,
  ) {}

  private set(patch: Partial<SyncState>) {
    this.state = { ...this.state, ...patch };
    this.emit(this.state);
  }
  getState(): SyncState {
    return this.state;
  }
  getMeta(): SyncMeta | null {
    return this.meta;
  }

  setUser(u: CloudUser | null) {
    this.user = u;
  }

  /** Called when a project is opened in the editor. */
  async attach(projectId: string): Promise<void> {
    this.detach();
    const meta = await this.metas.get(projectId);
    this.meta = meta;
    if (!meta) {
      this.set({ ...INITIAL_SYNC_STATE });
      this.host.setReadOnly(false);
      return;
    }
    this.set({ ...INITIAL_SYNC_STATE, role: meta.role, status: meta.dirty ? 'pending' : 'synced' });
    this.host.setReadOnly(meta.role === 'viewer');
    if (!this.user) return;
    try {
      const doc = await this.backend.getProject(projectId);
      if (this.meta?.projectId !== projectId) return;
      await this.handleRemote(doc);
      if (this.meta && this.meta.dirty && this.state.status !== 'conflict') await this.push();
    } catch (e) {
      this.fail(e);
    }
    if (this.meta?.projectId === projectId) {
      this.unwatch = this.backend.watchProject(projectId, (d) => {
        if (this.pushing) this.stashed = d;
        else void this.handleRemote(d);
      });
    }
  }

  detach() {
    this.unwatch?.();
    this.unwatch = null;
    this.meta = null;
    this.stashed = undefined;
    this.set({ ...INITIAL_SYNC_STATE });
  }

  private fail(e: unknown) {
    if (isOffline(e)) this.set({ status: 'offline' });
    else this.set({ status: 'error', error: e instanceof Error ? e.message : String(e) });
  }

  private async handleRemote(doc: CloudProjectDoc | null): Promise<void> {
    const meta = this.meta;
    if (!meta) return;
    if (!doc) {
      await this.metas.del(meta.projectId);
      this.meta = null;
      this.unwatch?.();
      this.unwatch = null;
      this.host.setReadOnly(false);
      this.set({ ...INITIAL_SYNC_STATE, status: 'lost' });
      return;
    }
    const role = roleFor(doc, this.user) ?? meta.role;
    if (role !== meta.role) {
      meta.role = role;
      await this.metas.set(meta);
      this.host.setReadOnly(role === 'viewer');
    }
    this.set({ role, ownerEmail: doc.ownerEmail, editors: doc.editors, viewers: doc.viewers });
    if (doc.rev <= meta.rev) {
      if (this.state.status === 'offline' || this.state.status === 'error') this.set({ status: meta.dirty ? 'pending' : 'synced', error: null });
      return;
    }
    const remote = parseRemote(doc);
    if (!meta.dirty || role === 'viewer') {
      meta.rev = doc.rev;
      meta.dirty = false;
      await this.metas.set(meta);
      await this.host.saveLocal(remote);
      this.host.applyRemote(remote, role === 'viewer');
      this.set({ status: 'synced', conflict: null, error: null });
    } else {
      const local = this.host.current();
      if (local) this.set({ status: 'conflict', conflict: { local, remote, remoteRev: doc.rev, updatedBy: doc.updatedBy } });
    }
  }

  /** Called (debounced) after local edits of the open project. */
  async localChanged(): Promise<void> {
    const meta = this.meta;
    if (!meta || !canEdit(meta.role)) return;
    this.editSeq++;
    if (!meta.dirty) {
      meta.dirty = true;
      await this.metas.set(meta);
    }
    if (this.state.status !== 'conflict') this.set({ status: 'pending' });
    await this.push();
  }

  /** Push the open project if there are unsynced edits. */
  async push(): Promise<void> {
    const meta = this.meta;
    const p = this.host.current();
    if (!meta || !p || !this.user || !canEdit(meta.role) || !meta.dirty || this.state.status === 'conflict') return;
    if (this.pushing) {
      this.pushAgain = true;
      return;
    }
    const json = JSON.stringify(p);
    if (json.length > MAX_JSON_BYTES) {
      this.set({ status: 'error', error: 'too-large' });
      return;
    }
    this.pushing = true;
    const seq = this.editSeq;
    this.set({ status: 'syncing' });
    try {
      const r = await this.backend.saveProject(meta.projectId, meta.rev, { json, name: p.name, location: p.location, updatedAt: p.updatedAt, updatedBy: this.user.email });
      if (r.ok) {
        meta.rev = r.rev;
        meta.dirty = this.editSeq !== seq;
        await this.metas.set(meta);
        this.set({ status: meta.dirty ? 'pending' : 'synced', error: null });
      } else {
        this.pushing = false;
        this.stashed = undefined;
        await this.handleRemote(r.remote);
        return;
      }
    } catch (e) {
      this.fail(e);
    } finally {
      this.pushing = false;
    }
    if (this.stashed !== undefined) {
      const d = this.stashed;
      this.stashed = undefined;
      await this.handleRemote(d);
    }
    if (this.pushAgain || this.meta?.dirty) {
      this.pushAgain = false;
      if (this.meta?.dirty && this.state.status === 'pending') await this.push();
    }
  }

  /** Upload the open project to the cloud; the current user becomes owner. */
  async upload(): Promise<void> {
    const p = this.host.current();
    if (!p || !this.user) throw new SyncError('not-signed-in');
    const json = JSON.stringify(p);
    if (json.length > MAX_JSON_BYTES) throw new SyncError('too-large');
    const rev = await this.backend.createProject({
      id: p.id,
      name: p.name,
      location: p.location,
      updatedAt: p.updatedAt,
      updatedBy: this.user.email,
      ownerId: this.user.uid,
      ownerEmail: this.user.email,
      editors: [],
      viewers: [],
      json,
    });
    await this.metas.set({ projectId: p.id, rev, role: 'owner', dirty: false });
    await this.attach(p.id);
  }

  /** Fetch a cloud project, store it locally and return it (caller opens it). */
  async download(id: string): Promise<Project> {
    if (!this.user) throw new SyncError('not-signed-in');
    const doc = await this.backend.getProject(id);
    if (!doc) throw new SyncError('not-found');
    const role = roleFor(doc, this.user);
    if (!role) throw new SyncError('no-access');
    const existing = await this.metas.get(id);
    const p = parseRemote(doc);
    if (existing?.dirty && existing.rev !== doc.rev) {
      // Local unsynced edits: keep the local copy, attach() will raise a conflict.
      return p;
    }
    await this.host.saveLocal(p);
    await this.metas.set({ projectId: id, rev: doc.rev, role, dirty: false });
    return p;
  }

  async resolve(choice: 'mine' | 'theirs' | 'copy'): Promise<Project | null> {
    const meta = this.meta;
    const c = this.state.conflict;
    if (!meta || !c || !this.user) return null;
    let copy: Project | null = null;
    if (choice === 'mine') {
      meta.rev = c.remoteRev;
      meta.dirty = true;
      await this.metas.set(meta);
      this.set({ status: 'pending', conflict: null });
      await this.push();
      return null;
    }
    if (choice === 'copy') {
      copy = { ...structuredClone(c.local), id: newId('p'), name: `${c.local.name} (2)` };
      await this.host.saveLocal(copy);
      const json = JSON.stringify(copy);
      const rev = await this.backend.createProject({ id: copy.id, name: copy.name, location: copy.location, updatedAt: copy.updatedAt, updatedBy: this.user.email, ownerId: this.user.uid, ownerEmail: this.user.email, editors: [], viewers: [], json });
      await this.metas.set({ projectId: copy.id, rev, role: 'owner', dirty: false });
    }
    meta.rev = c.remoteRev;
    meta.dirty = false;
    await this.metas.set(meta);
    await this.host.saveLocal(c.remote);
    this.host.applyRemote(c.remote, meta.role === 'viewer');
    this.set({ status: 'synced', conflict: null });
    return copy;
  }

  async share(entries: readonly ShareEntry[]): Promise<void> {
    const meta = this.meta;
    if (!meta || meta.role !== 'owner') throw new SyncError('not-owner');
    const { editors, viewers } = toSharingLists(entries, this.state.ownerEmail || this.user?.email || '');
    await this.backend.setSharing(meta.projectId, editors, viewers);
    this.set({ editors, viewers });
  }

  /** Owner: delete the cloud copy (local copy stays). Others: just unlink locally. */
  async unlink(): Promise<void> {
    const meta = this.meta;
    if (!meta) return;
    if (meta.role === 'owner') await this.backend.deleteProject(meta.projectId);
    await this.metas.del(meta.projectId);
    this.detach();
    this.host.setReadOnly(false);
  }
}
