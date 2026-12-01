import type { Project, RoomType } from '../model/schema';
import { createProject } from '../model/factories';
import { migrateProject, ProjectFileError } from '../model/migrate';
import { strings } from '../i18n';
import { useProject } from './project';
import { useLibrary } from './library';
import { useUi } from './ui';
import { deleteProject, getLastProjectId, loadProject, saveProject, setLastProjectId } from './persistence';

/** Open a project in the editor and remember it as the last used. */
export async function openProject(p: Project): Promise<void> {
  // Embedded user models become available in the global library.
  useLibrary.getState().merge(p.models, false);
  useProject.getState().load(p);
  useUi.getState().setView('perspective');
  await saveProject(p);
  await setLastProjectId(p.id);
}

export async function newProject(type: RoomType): Promise<void> {
  const t = strings();
  await openProject(createProject(type, `${t.start.newProject} – ${type === 'indoor' ? t.start.indoor : t.start.outdoor}`));
}

export async function openStoredProject(id: string): Promise<void> {
  try {
    const p = await loadProject(id);
    if (p) await openProject(p);
  } catch (e) {
    console.error(e);
    useUi.getState().toast(strings().errors.loadFailed, 'error');
  }
}

export async function closeProject(): Promise<void> {
  const p = useProject.getState().project;
  if (p) await saveProject(p);
  await setLastProjectId(null);
  useProject.getState().close();
}

export async function restoreLastProject(): Promise<boolean> {
  try {
    const id = await getLastProjectId();
    if (!id) return false;
    const p = await loadProject(id);
    if (!p) return false;
    useLibrary.getState().merge(p.models, false);
    useProject.getState().load(p);
    return true;
  } catch {
    return false;
  }
}

export async function removeStoredProject(id: string): Promise<void> {
  await deleteProject(id);
}

export function parseProjectText(text: string): Project {
  return migrateProject(JSON.parse(text));
}

export async function importProjectFile(file: File): Promise<void> {
  const t = strings();
  try {
    const p = parseProjectText(await file.text());
    await openProject(p);
    useUi.getState().toast(t.misc.imported);
  } catch (e) {
    console.error(e);
    const msg = e instanceof ProjectFileError && e.message === 'newer-version' ? t.errors.newerVersion : t.errors.importFailed;
    useUi.getState().toast(msg, 'error');
  }
}

export function projectFileName(p: Project, ext: string): string {
  const base = (p.name || 'prosjekt')
    .normalize('NFKD')
    .replace(/[æÆ]/g, 'ae')
    .replace(/[øØ]/g, 'o')
    .replace(/[åÅ]/g, 'a')
    .replace(/[^\w-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  return `${base || 'prosjekt'}.${ext}`;
}
