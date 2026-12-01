import { useEffect } from 'react';
import { useProject } from './project';
import { useUi } from './ui';
import { saveProject } from './persistence';

const DELAY = 600;

/** Debounced autosave of the open project to IndexedDB. Skips while a drag is in progress. */
export function useAutosave(): void {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const flush = async () => {
      const { project, transientBase } = useProject.getState();
      if (!project) return;
      if (transientBase) {
        timer = setTimeout(flush, DELAY);
        return;
      }
      useUi.getState().setSaveState('saving');
      try {
        await saveProject(project);
        useUi.getState().setSaveState('saved');
      } catch (e) {
        console.error(e);
        useUi.getState().setSaveState('error');
      }
    };
    const unsub = useProject.subscribe((s, prev) => {
      if (!s.project || s.project === prev.project) return;
      if (prev.project && s.project.id !== prev.project.id) return; // opening is saved by session
      clearTimeout(timer);
      timer = setTimeout(flush, DELAY);
    });
    const onHide = () => {
      if (document.visibilityState === 'hidden') {
        clearTimeout(timer);
        void flush();
      }
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      unsub();
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, []);
}
