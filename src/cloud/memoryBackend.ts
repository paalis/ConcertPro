import { normaliseEmail, roleFor } from './sharing';
import type { CloudBackend, CloudProjectDoc, CloudProjectMeta, CloudUser, SavePayload, SaveResult } from './types';

/**
 * In-memory backend that enforces the same access rules as firestore.rules.
 * Several "clients" can share one `MemoryCloud` to simulate other users.
 */
export class MemoryCloud {
  docs = new Map<string, CloudProjectDoc>();
  watchers = new Map<string, Set<{ user: () => CloudUser | null; cb: (d: CloudProjectDoc | null) => void }>>();
  notify(id: string) {
    const d = this.docs.get(id) ?? null;
    for (const w of this.watchers.get(id) ?? []) {
      const u = w.user();
      w.cb(d && roleFor(d, u) ? structuredClone(d) : null);
    }
  }
}

export class MemoryBackend implements CloudBackend {
  user: CloudUser | null = null;
  private authCbs = new Set<(u: CloudUser | null) => void>();
  sentLinks: Array<{ email: string; url: string }> = [];
  constructor(public cloud = new MemoryCloud()) {}

  signInAs(u: CloudUser | null) {
    this.user = u ? { uid: u.uid, email: normaliseEmail(u.email) } : null;
    for (const cb of this.authCbs) cb(this.user);
  }
  onAuthChange(cb: (user: CloudUser | null) => void) {
    this.authCbs.add(cb);
    cb(this.user);
    return () => void this.authCbs.delete(cb);
  }
  async sendSignInLink(email: string, returnUrl: string) {
    this.sentLinks.push({ email, url: `${returnUrl}&oobCode=test` });
  }
  isSignInLink(url: string) {
    return url.includes('oobCode=');
  }
  async completeSignIn(email: string) {
    const u = { uid: `uid-${normaliseEmail(email)}`, email: normaliseEmail(email) };
    this.signInAs(u);
    return u;
  }
  async signOut() {
    this.signInAs(null);
  }

  private need(): CloudUser {
    if (!this.user) throw new Error('permission-denied');
    return this.user;
  }
  async listProjects(user: CloudUser): Promise<CloudProjectMeta[]> {
    return [...this.cloud.docs.values()].filter((d) => roleFor(d, user)).map(({ json: _json, ...meta }) => structuredClone(meta));
  }
  async getProject(id: string) {
    const d = this.cloud.docs.get(id);
    if (!d) return null;
    if (!roleFor(d, this.need())) throw new Error('permission-denied');
    return structuredClone(d);
  }
  async createProject(doc: Omit<CloudProjectDoc, 'rev'>) {
    const u = this.need();
    if (doc.ownerId !== u.uid || this.cloud.docs.has(doc.id)) throw new Error('permission-denied');
    this.cloud.docs.set(doc.id, { ...structuredClone(doc), rev: 1 });
    this.cloud.notify(doc.id);
    return 1;
  }
  async saveProject(id: string, baseRev: number, payload: SavePayload): Promise<SaveResult> {
    const u = this.need();
    const d = this.cloud.docs.get(id);
    if (!d) return { ok: false, remote: null };
    const role = roleFor(d, u);
    if (role !== 'owner' && role !== 'editor') throw new Error('permission-denied');
    if (d.rev !== baseRev) return { ok: false, remote: structuredClone(d) };
    const next = { ...d, ...payload, rev: d.rev + 1 };
    this.cloud.docs.set(id, next);
    this.cloud.notify(id);
    return { ok: true, rev: next.rev };
  }
  async setSharing(id: string, editors: string[], viewers: string[]) {
    const d = this.cloud.docs.get(id);
    if (!d || roleFor(d, this.need()) !== 'owner') throw new Error('permission-denied');
    this.cloud.docs.set(id, { ...d, editors, viewers });
    this.cloud.notify(id);
  }
  async deleteProject(id: string) {
    const d = this.cloud.docs.get(id);
    if (!d || roleFor(d, this.need()) !== 'owner') throw new Error('permission-denied');
    this.cloud.docs.delete(id);
    this.cloud.notify(id);
  }
  watchProject(id: string, cb: (d: CloudProjectDoc | null) => void) {
    const set = this.cloud.watchers.get(id) ?? new Set();
    const w = { user: () => this.user, cb };
    set.add(w);
    this.cloud.watchers.set(id, set);
    return () => void set.delete(w);
  }
}
