import { useEffect, useState } from 'react';
import { useProject } from './store/project';
import { useLibrary } from './store/library';
import { useAutosave } from './store/autosave';
import { restoreLastProject } from './store/session';
import { Editor } from './ui/Editor';
import { StartScreen } from './ui/StartScreen';
import { Toasts } from './ui/Overlays';
import { useCloudBootstrap } from './store/cloud';
import { LoginDialog } from './ui/cloud/CloudDialogs';

export function App() {
  const hasProject = useProject((s) => s.project !== null);
  const [ready, setReady] = useState(false);
  useAutosave();
  useCloudBootstrap();

  useEffect(() => {
    void (async () => {
      await useLibrary.getState().init();
      await restoreLastProject();
      setReady(true);
    })();
  }, []);

  if (!ready) return null;
  return (
    <>
      {hasProject ? <Editor /> : <StartScreen />}
      <LoginDialog />
      <Toasts />
    </>
  );
}
