import { useEffect } from 'react';
import { create } from 'zustand';
import { strings } from '../i18n';
import { firebaseConfig } from '../cloud/config';
import { INITIAL_SYNC_STATE, SyncEngine, SyncError, type SyncState } from '../cloud/engine';
import { isValidEmail, normaliseEmail, type ShareEntry } from '../cloud/sharing';
import type { CloudBackend, CloudProjectMeta, CloudUser } from '../cloud/types';
import { useProject } from './project';
import { saveProject, syncMetaStore } from './persistence';
import { openProject } from './session';
import { useUi } from './ui';

const EMAIL_KEY = 'cp:emailForSignIn';

type LoginDialog = { mode: 'email' } | { mode: 'sent'; email: string } | { mode: 'confirm' } | null;

interface CloudState {
  /** Firebase config present. */
  available: boolean;
  /** Auth state known. */
  ready: boolean;
  user: CloudUser | null;
  sync: SyncState;
  projects: CloudProjectMeta[] | null;
  login: LoginDialog;
  shareOpen: boolean;
  setLogin(l: LoginDialog): void;
  setShareOpen(v: boolean): void;
}

export const useCloud = create<CloudState>()((set) => ({
  available: firebaseConfig() !== null,
  ready: false,
  user: null,
  sync: INITIAL_SYNC_STATE,
  projects: null,
  login: null,
  shareOpen: false,
  setLogin: (login) => set({ login }),
  setShareOpen: (shareOpen) => set({ shareOpen }),
}));

let backendPromise: Promise<CloudBackend | null> | null = null;
let engine: SyncEngine | null = null;
let applyingRemote = false;

function getBackend(): Promise<CloudBackend | null> {
  const cfg = firebaseConfig();
  if (!cfg) return Promise.resolve(null);
  backendPromise ??= import('../cloud/firebaseBackend').then((m) => m.createFirebaseBackend(cfg));
  return backendPromise;
}

function getEngine(backend: CloudBackend): SyncEngine {
  engine ??= new SyncEngine(
    backend,
    syncMetaStore,
    {
      current: () => useProject.getState().project,
      saveLocal: (p) => saveProject(p),
      applyRemote: (p, readOnly) => {
        applyingRemote = true;
        useProject.getState().replaceFromRemote(p, readOnly);
        applyingRemote = false;
      },
      setReadOnly: (v) => useProject.getState().setReadOnly(v),
    },
    (s) => {
      const prev = useCloud.getState().sync;
      useCloud.setState({ sync: s });
      if (s.status === 'lost' && prev.status !== 'lost') useUi.getState().toast(strings().cloud.lost, 'error');
      if (s.status === 'error' && s.error === 'too-large' && prev.error !== 'too-large') useUi.getState().toast(strings().cloud.tooLarge, 'error');
    },
  );
  return engine;
}

function errorText(e: unknown): string {
  const t = strings().cloud;
  if (e instanceof SyncError) {
    if (e.message === 'too-large') return t.tooLarge;
    if (e.message === 'not-found') return t.notFound;
    if (e.message === 'no-access') return t.noAccess;
  }
  if ((e as { code?: string })?.code === 'permission-denied') return t.noAccess;
  return e instanceof Error ? e.message : String(e);
}

function cleanUrl(keepProject: boolean) {
  const url = new URL(window.location.href);
  const p = url.searchParams.get('p');
  url.search = '';
  if (keepProject && p) url.searchParams.set('p', p);
  window.history.replaceState(null, '', url.toString());
}

// ---------- actions ----------

export async function sendLoginLink(email: string): Promise<void> {
  const t = strings().cloud;
  if (!isValidEmail(email)) throw new Error(t.invalidEmail);
  const backend = await getBackend();
  if (!backend) return;
  const url = new URL(window.location.origin);
  const p = new URL(window.location.href).searchParams.get('p');
  if (p) url.searchParams.set('p', p);
  url.searchParams.set('login', '1');
  await backend.sendSignInLink(normaliseEmail(email), url.toString());
  try {
    localStorage.setItem(EMAIL_KEY, normaliseEmail(email));
  } catch {
    /* private mode: the user confirms the address after clicking the link */
  }
  useCloud.getState().setLogin({ mode: 'sent', email: normaliseEmail(email) });
}

export async function confirmLogin(email: string): Promise<void> {
  const backend = await getBackend();
  if (!backend) return;
  try {
    await backend.completeSignIn(email, window.location.href);
    try {
      localStorage.removeItem(EMAIL_KEY);
    } catch {
      /* ignore */
    }
    cleanUrl(true);
    useCloud.getState().setLogin(null);
    useUi.getState().toast(strings().cloud.signedIn);
    await openDeepLink();
  } catch (e) {
    console.error(e);
    useUi.getState().toast(strings().cloud.signInFailed, 'error');
  }
}

export async function logout(): Promise<void> {
  const backend = await getBackend();
  engine?.detach();
  await backend?.signOut();
  useProject.getState().setReadOnly(false);
}

export async function refreshCloudProjects(): Promise<void> {
  const backend = await getBackend();
  const user = useCloud.getState().user;
  if (!backend || !user) return useCloud.setState({ projects: null });
  try {
    const list = await backend.listProjects(user);
    list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    useCloud.setState({ projects: list });
  } catch (e) {
    console.error(e);
    useCloud.setState({ projects: [] });
  }
}

export async function openCloudProject(id: string): Promise<void> {
  const backend = await getBackend();
  if (!backend) return;
  if (!useCloud.getState().user) {
    useCloud.getState().setLogin({ mode: 'email' });
    return;
  }
  try {
    const p = await getEngine(backend).download(id);
    if (useProject.getState().project?.id === id) await getEngine(backend).attach(id);
    else await openProject(p);
  } catch (e) {
    console.error(e);
    useUi.getState().toast(errorText(e), 'error');
  }
}

export async function uploadCurrentProject(): Promise<void> {
  const backend = await getBackend();
  if (!backend) return;
  try {
    await getEngine(backend).upload();
    useUi.getState().toast(strings().cloud.uploaded);
  } catch (e) {
    console.error(e);
    useUi.getState().toast(errorText(e), 'error');
  }
}

export async function saveSharing(entries: ShareEntry[]): Promise<void> {
  if (!engine) return;
  try {
    await engine.share(entries);
    useUi.getState().toast(strings().cloud.sharingSaved);
  } catch (e) {
    console.error(e);
    useUi.getState().toast(errorText(e), 'error');
  }
}

export async function unlinkCurrentProject(): Promise<void> {
  if (!engine) return;
  try {
    const wasOwner = engine.getMeta()?.role === 'owner';
    await engine.unlink();
    if (wasOwner) useUi.getState().toast(strings().cloud.removed);
    void refreshCloudProjects();
  } catch (e) {
    console.error(e);
    useUi.getState().toast(errorText(e), 'error');
  }
}

export async function resolveConflict(choice: 'mine' | 'theirs' | 'copy'): Promise<void> {
  if (!engine) return;
  try {
    const copy = await engine.resolve(choice);
    if (copy) useUi.getState().toast(strings().cloud.copySaved(copy.name));
  } catch (e) {
    console.error(e);
    useUi.getState().toast(errorText(e), 'error');
  }
}

async function openDeepLink(): Promise<void> {
  const id = new URL(window.location.href).searchParams.get('p');
  if (!id || !useCloud.getState().user) return;
  cleanUrl(false);
  await openCloudProject(id);
}

// ---------- bootstrap ----------

/** Wires Firebase auth, the sync engine and the editor together. Mount once. */
export function useCloudBootstrap(): void {
  useEffect(() => {
    if (!useCloud.getState().available) return;
    let disposed = false;
    const cleanups: Array<() => void> = [];

    void getBackend().then(async (backend) => {
      if (!backend || disposed) return;
      const eng = getEngine(backend);

      cleanups.push(
        backend.onAuthChange((user) => {
          eng.setUser(user);
          useCloud.setState({ user, ready: true });
          const p = useProject.getState().project;
          if (user) {
            void refreshCloudProjects();
            if (p) void eng.attach(p.id);
            void openDeepLink();
          } else {
            useCloud.setState({ projects: null });
            eng.detach();
            useProject.getState().setReadOnly(false);
            if (new URL(window.location.href).searchParams.get('p')) useCloud.getState().setLogin({ mode: 'email' });
          }
        }),
      );

      // Returning from an e-mail sign-in link.
      if (backend.isSignInLink(window.location.href)) {
        let email: string | null = null;
        try {
          email = localStorage.getItem(EMAIL_KEY);
        } catch {
          email = null;
        }
        if (email) await confirmLogin(email);
        else useCloud.getState().setLogin({ mode: 'confirm' });
      }

      // Follow the open project.
      let timer: ReturnType<typeof setTimeout> | undefined;
      cleanups.push(
        useProject.subscribe((s, prev) => {
          const id = s.project?.id ?? null;
          const prevId = prev.project?.id ?? null;
          if (id !== prevId) {
            clearTimeout(timer);
            if (id) void eng.attach(id);
            else eng.detach();
            return;
          }
          const dragEnded = prev.transientBase !== null && s.transientBase === null;
          if (!s.project || (s.project === prev.project && !dragEnded) || applyingRemote || s.transientBase) return;
          clearTimeout(timer);
          timer = setTimeout(() => void eng.localChanged(), 1200);
        }),
      );
      const onOnline = () => void eng.push();
      window.addEventListener('online', onOnline);
      cleanups.push(() => window.removeEventListener('online', onOnline));
      cleanups.push(() => clearTimeout(timer));
    });

    return () => {
      disposed = true;
      for (const c of cleanups) c();
    };
  }, []);
}
