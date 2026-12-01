import { beforeEach, describe, expect, it } from 'vitest';
import { createProject } from '../model/factories';
import type { Project } from '../model/schema';
import { MemoryBackend, MemoryCloud } from './memoryBackend';
import { SyncEngine, type MetaStore, type SyncMeta, type SyncState } from './engine';
import { roleFor, toSharingLists } from './sharing';

class Client {
  backend: MemoryBackend;
  metas = new Map<string, SyncMeta>();
  local = new Map<string, Project>();
  open: Project | null = null;
  readOnly = false;
  state: SyncState | null = null;
  engine: SyncEngine;
  constructor(cloud: MemoryCloud, email: string) {
    this.backend = new MemoryBackend(cloud);
    this.backend.signInAs({ uid: `uid-${email}`, email });
    const store: MetaStore = {
      get: async (id) => structuredClone(this.metas.get(id) ?? null),
      set: async (m) => void this.metas.set(m.projectId, structuredClone(m)),
      del: async (id) => void this.metas.delete(id),
    };
    this.engine = new SyncEngine(
      this.backend,
      store,
      {
        current: () => this.open,
        saveLocal: async (p) => void this.local.set(p.id, p),
        applyRemote: (p, ro) => {
          this.open = p;
          this.readOnly = ro;
        },
        setReadOnly: (ro) => void (this.readOnly = ro),
      },
      (s) => (this.state = s),
    );
    this.engine.setUser(this.backend.user);
  }
  edit(name: string) {
    this.open = { ...this.open!, name, updatedAt: new Date().toISOString() };
    return this.engine.localChanged();
  }
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('sharing helpers', () => {
  it('roles and sharing lists', () => {
    const meta = { ownerId: 'u1', editors: ['a@x.no'], viewers: ['b@x.no'] };
    expect(roleFor(meta, { uid: 'u1', email: 'o@x.no' })).toBe('owner');
    expect(roleFor(meta, { uid: 'u2', email: 'A@X.no' })).toBe('editor');
    expect(roleFor(meta, { uid: 'u3', email: 'b@x.no' })).toBe('viewer');
    expect(roleFor(meta, { uid: 'u4', email: 'c@x.no' })).toBeNull();
    expect(
      toSharingLists(
        [
          { email: ' A@x.no', role: 'viewer' },
          { email: 'a@x.no', role: 'editor' },
          { email: 'owner@x.no', role: 'editor' },
          { email: 'ugyldig', role: 'viewer' },
          { email: 'b@x.no', role: 'viewer' },
        ],
        'Owner@x.no',
      ),
    ).toEqual({ editors: ['a@x.no'], viewers: ['b@x.no'] });
  });
});

describe('sync engine', () => {
  let cloud: MemoryCloud;
  let owner: Client;
  beforeEach(async () => {
    cloud = new MemoryCloud();
    owner = new Client(cloud, 'owner@petors.no');
    owner.open = createProject('outdoor', 'Festival');
    await owner.engine.upload();
  });

  it('uploads and pushes local edits with increasing revisions', async () => {
    expect(cloud.docs.get(owner.open!.id)!.rev).toBe(1);
    expect(owner.state!.role).toBe('owner');
    await owner.edit('Festival 2');
    const doc = cloud.docs.get(owner.open!.id)!;
    expect(doc.rev).toBe(2);
    expect(JSON.parse(doc.json).name).toBe('Festival 2');
    expect(owner.state!.status).toBe('synced');
  });

  it('shares with an editor who receives live updates and can edit', async () => {
    const id = owner.open!.id;
    await owner.engine.share([{ email: 'Tekniker@petors.no', role: 'editor' }]);
    const ed = new Client(cloud, 'tekniker@petors.no');
    const list = await ed.backend.listProjects(ed.backend.user!);
    expect(list.map((p) => p.id)).toEqual([id]);
    ed.open = await ed.engine.download(id);
    await ed.engine.attach(id);
    expect(ed.state!.role).toBe('editor');
    expect(ed.readOnly).toBe(false);

    await owner.edit('Fra eier');
    await flush();
    expect(ed.open!.name).toBe('Fra eier');

    await ed.edit('Fra tekniker');
    await flush();
    expect(cloud.docs.get(id)!.rev).toBe(3);
    expect(owner.open!.name).toBe('Fra tekniker');
  });

  it('viewers are read-only and cannot push', async () => {
    const id = owner.open!.id;
    await owner.engine.share([{ email: 'kunde@firma.no', role: 'viewer' }]);
    const v = new Client(cloud, 'kunde@firma.no');
    v.open = await v.engine.download(id);
    await v.engine.attach(id);
    expect(v.readOnly).toBe(true);
    await v.edit('Hack');
    expect(cloud.docs.get(id)!.rev).toBe(1);
  });

  it('users without access cannot read', async () => {
    const other = new Client(cloud, 'fremmed@x.no');
    await expect(other.engine.download(owner.open!.id)).rejects.toThrow();
    expect(await other.backend.listProjects(other.backend.user!)).toEqual([]);
  });

  it('detects conflicts from offline edits and resolves them', async () => {
    const id = owner.open!.id;
    await owner.engine.share([{ email: 'ed@x.no', role: 'editor' }]);
    const ed = new Client(cloud, 'ed@x.no');
    ed.open = await ed.engine.download(id);
    // editor goes "offline": local edit without reaching the cloud
    ed.metas.set(id, { ...ed.metas.get(id)!, dirty: true });
    ed.open = { ...ed.open, name: 'Offline-endring' };
    await owner.edit('Online-endring');
    await ed.engine.attach(id);
    expect(ed.state!.status).toBe('conflict');
    expect(ed.state!.conflict!.remote.name).toBe('Online-endring');

    const copy = await ed.engine.resolve('copy');
    expect(copy!.name).toBe('Offline-endring (2)');
    expect(cloud.docs.get(copy!.id)!.ownerId).toBe('uid-ed@x.no');
    expect(ed.open!.name).toBe('Online-endring');
    expect(ed.state!.status).toBe('synced');
  });

  it('keep mine overwrites the remote version', async () => {
    const id = owner.open!.id;
    await owner.engine.share([{ email: 'ed@x.no', role: 'editor' }]);
    const ed = new Client(cloud, 'ed@x.no');
    ed.open = await ed.engine.download(id);
    ed.metas.set(id, { ...ed.metas.get(id)!, dirty: true });
    ed.open = { ...ed.open, name: 'Min' };
    await owner.edit('Deres');
    await ed.engine.attach(id);
    await ed.engine.resolve('mine');
    expect(JSON.parse(cloud.docs.get(id)!.json).name).toBe('Min');
  });

  it('losing access or deletion unlinks the local copy', async () => {
    const id = owner.open!.id;
    await owner.engine.share([{ email: 'ed@x.no', role: 'editor' }]);
    const ed = new Client(cloud, 'ed@x.no');
    ed.open = await ed.engine.download(id);
    await ed.engine.attach(id);
    await owner.engine.share([]);
    await flush();
    expect(ed.state!.status).toBe('lost');
    expect(ed.metas.has(id)).toBe(false);
    expect(ed.open).not.toBeNull();
  });

  it('owner can remove the cloud copy', async () => {
    const id = owner.open!.id;
    await owner.engine.unlink();
    expect(cloud.docs.has(id)).toBe(false);
    expect(owner.metas.has(id)).toBe(false);
  });
});
