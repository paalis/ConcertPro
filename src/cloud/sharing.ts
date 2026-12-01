import type { CloudProjectMeta, CloudRole, CloudUser } from './types';

export function normaliseEmail(e: string): string {
  return e.trim().toLowerCase();
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export function isValidEmail(e: string): boolean {
  return EMAIL_RE.test(normaliseEmail(e));
}

/** The signed-in user's role on a project, or null without access. Mirrors firestore.rules. */
export function roleFor(meta: Pick<CloudProjectMeta, 'ownerId' | 'editors' | 'viewers'>, user: CloudUser | null): CloudRole | null {
  if (!user) return null;
  if (meta.ownerId === user.uid) return 'owner';
  const email = normaliseEmail(user.email);
  if (meta.editors.includes(email)) return 'editor';
  if (meta.viewers.includes(email)) return 'viewer';
  return null;
}

export const canEdit = (r: CloudRole | null) => r === 'owner' || r === 'editor';

export interface ShareEntry {
  email: string;
  role: 'editor' | 'viewer';
}

/** Turn a share list into the stored editors/viewers arrays (deduplicated, owner excluded, editor wins). */
export function toSharingLists(entries: readonly ShareEntry[], ownerEmail: string): { editors: string[]; viewers: string[] } {
  const owner = normaliseEmail(ownerEmail);
  const roles = new Map<string, 'editor' | 'viewer'>();
  for (const e of entries) {
    const email = normaliseEmail(e.email);
    if (!isValidEmail(email) || email === owner) continue;
    if (roles.get(email) === 'editor') continue;
    roles.set(email, e.role);
  }
  const editors = [...roles].filter(([, r]) => r === 'editor').map(([e]) => e).sort();
  const viewers = [...roles].filter(([, r]) => r === 'viewer').map(([e]) => e).sort();
  return { editors, viewers };
}

export function fromSharingLists(meta: Pick<CloudProjectMeta, 'editors' | 'viewers'>): ShareEntry[] {
  return [...meta.editors.map((email) => ({ email, role: 'editor' as const })), ...meta.viewers.map((email) => ({ email, role: 'viewer' as const }))];
}

export function shareLink(origin: string, projectId: string): string {
  return `${origin.replace(/\/$/, '')}/?p=${encodeURIComponent(projectId)}`;
}
