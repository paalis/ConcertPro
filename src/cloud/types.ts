/** Cloud sync + sharing contracts. Implemented by Firebase (prod) and an in-memory backend (tests). */

export type CloudRole = 'owner' | 'editor' | 'viewer';

export interface CloudUser {
  uid: string;
  /** Lower-cased, verified e-mail address. */
  email: string;
}

/** Metadata stored on the cloud project document (everything except the payload). */
export interface CloudProjectMeta {
  id: string;
  name: string;
  location: string;
  updatedAt: string;
  updatedBy: string;
  ownerId: string;
  ownerEmail: string;
  /** Lower-cased e-mail addresses with edit access. */
  editors: string[];
  /** Lower-cased e-mail addresses with read-only access. */
  viewers: string[];
  /** Monotonic revision, +1 per save. Used for optimistic concurrency. */
  rev: number;
}

export interface CloudProjectDoc extends CloudProjectMeta {
  /** The project file as JSON (same format as the .json export). */
  json: string;
}

export interface SavePayload {
  json: string;
  name: string;
  location: string;
  updatedAt: string;
  updatedBy: string;
}

export type SaveResult = { ok: true; rev: number } | { ok: false; remote: CloudProjectDoc | null };

export interface CloudBackend {
  onAuthChange(cb: (user: CloudUser | null) => void): () => void;
  sendSignInLink(email: string, returnUrl: string): Promise<void>;
  isSignInLink(url: string): boolean;
  completeSignIn(email: string, url: string): Promise<CloudUser>;
  signOut(): Promise<void>;

  /** Projects the user owns or that are shared with them. */
  listProjects(user: CloudUser): Promise<CloudProjectMeta[]>;
  getProject(id: string): Promise<CloudProjectDoc | null>;
  /** Create with rev 1. Fails if the id exists. */
  createProject(doc: Omit<CloudProjectDoc, 'rev'>): Promise<number>;
  /** Save if the remote revision still equals `baseRev`; otherwise return the remote doc. */
  saveProject(id: string, baseRev: number, payload: SavePayload): Promise<SaveResult>;
  /** Owner only. */
  setSharing(id: string, editors: string[], viewers: string[]): Promise<void>;
  /** Owner only. */
  deleteProject(id: string): Promise<void>;
  /** Live updates; called with null when the doc is deleted or access is lost. */
  watchProject(id: string, cb: (doc: CloudProjectDoc | null) => void): () => void;
}

/** 1 MiB Firestore document limit minus room for metadata. */
export const MAX_JSON_BYTES = 900_000;
