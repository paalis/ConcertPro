import { initializeApp } from 'firebase/app';
import {
  connectAuthEmulator,
  getAuth,
  isSignInWithEmailLink,
  onAuthStateChanged,
  sendSignInLinkToEmail,
  signInWithEmailLink,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  connectFirestoreEmulator,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  type DocumentData,
} from 'firebase/firestore';
import type { FirebaseEnvConfig } from './config';
import { normaliseEmail } from './sharing';
import type { CloudBackend, CloudProjectDoc, CloudProjectMeta, CloudUser, SavePayload, SaveResult } from './types';

const PROJECTS = 'projects';

function toUser(u: User | null): CloudUser | null {
  if (!u || !u.email || !u.emailVerified) return null;
  return { uid: u.uid, email: normaliseEmail(u.email) };
}

function toDoc(id: string, d: DocumentData): CloudProjectDoc {
  return {
    id,
    name: String(d.name ?? ''),
    location: String(d.location ?? ''),
    updatedAt: String(d.updatedAt ?? ''),
    updatedBy: String(d.updatedBy ?? ''),
    ownerId: String(d.ownerId ?? ''),
    ownerEmail: String(d.ownerEmail ?? ''),
    editors: Array.isArray(d.editors) ? d.editors.map(String) : [],
    viewers: Array.isArray(d.viewers) ? d.viewers.map(String) : [],
    rev: Number(d.rev ?? 0),
    json: String(d.json ?? ''),
  };
}

export function createFirebaseBackend(cfg: FirebaseEnvConfig): CloudBackend {
  const app = initializeApp({ apiKey: cfg.apiKey, authDomain: cfg.authDomain, projectId: cfg.projectId, appId: cfg.appId });
  const auth = getAuth(app);
  auth.languageCode = 'no';
  const db = getFirestore(app);
  if (cfg.emulator) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }

  return {
    onAuthChange: (cb) => onAuthStateChanged(auth, (u) => cb(toUser(u))),
    sendSignInLink: (email, returnUrl) => sendSignInLinkToEmail(auth, normaliseEmail(email), { url: returnUrl, handleCodeInApp: true }),
    isSignInLink: (url) => isSignInWithEmailLink(auth, url),
    async completeSignIn(email, url) {
      const cred = await signInWithEmailLink(auth, normaliseEmail(email), url);
      const u = toUser(cred.user);
      if (!u) throw new Error('unverified');
      return u;
    },
    signOut: () => signOut(auth),

    async listProjects(user) {
      const col = collection(db, PROJECTS);
      const queries = [query(col, where('ownerId', '==', user.uid)), query(col, where('editors', 'array-contains', user.email)), query(col, where('viewers', 'array-contains', user.email))];
      const snaps = await Promise.all(queries.map((q) => getDocs(q)));
      const byId = new Map<string, CloudProjectMeta>();
      for (const s of snaps)
        for (const d of s.docs) {
          const { json: _json, ...meta } = toDoc(d.id, d.data());
          byId.set(d.id, meta);
        }
      return [...byId.values()];
    },
    async getProject(id) {
      const s = await getDoc(doc(db, PROJECTS, id));
      return s.exists() ? toDoc(s.id, s.data()) : null;
    },
    async createProject(d) {
      await setDoc(doc(db, PROJECTS, d.id), { ...d, rev: 1 });
      return 1;
    },
    async saveProject(id, baseRev, payload: SavePayload): Promise<SaveResult> {
      const ref = doc(db, PROJECTS, id);
      return runTransaction(db, async (tx) => {
        const s = await tx.get(ref);
        if (!s.exists()) return { ok: false, remote: null };
        const cur = toDoc(s.id, s.data());
        if (cur.rev !== baseRev) return { ok: false, remote: cur };
        tx.update(ref, { ...payload, rev: baseRev + 1 });
        return { ok: true, rev: baseRev + 1 };
      });
    },
    async setSharing(id, editors, viewers) {
      await updateDoc(doc(db, PROJECTS, id), { editors, viewers });
    },
    async deleteProject(id) {
      await deleteDoc(doc(db, PROJECTS, id));
    },
    watchProject(id, cb) {
      return onSnapshot(
        doc(db, PROJECTS, id),
        (s) => {
          if (s.metadata.hasPendingWrites) return;
          cb(s.exists() ? toDoc(s.id, s.data()) : null);
        },
        (err) => {
          if (err.code === 'permission-denied') cb(null);
        },
      );
    },
  };
}
