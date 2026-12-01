import { useEffect } from 'react';
import { strings } from '../i18n';
import { useProject } from '../store/project';
import { useUi } from '../store/ui';

function isTyping(e: KeyboardEvent): boolean {
  const el = e.target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

export function useShortcuts(): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e)) return;
      const ui = useUi.getState();
      if (ui.modelEditor || ui.exportDialog) return;
      const st = useProject.getState();
      if (!st.project) return;
      const mod = e.ctrlKey || e.metaKey;
      const sel = st.selection;
      const key = e.key.toLowerCase();

      if (mod && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) st.redo();
        else st.undo();
        return;
      }
      if (mod && key === 'y') {
        e.preventDefault();
        st.redo();
        return;
      }
      if (mod && key === 'a') {
        e.preventDefault();
        st.selectAll();
        return;
      }
      if (mod && key === 'd') {
        e.preventDefault();
        if (sel.length) st.duplicate(sel);
        return;
      }
      if (mod && key === 'g') {
        e.preventDefault();
        if (e.shiftKey) st.ungroup(sel);
        else st.group(sel, strings().props.newGroupName);
        return;
      }
      if (mod) return;

      switch (e.key) {
        case 'Delete':
        case 'Backspace':
          if (sel.length) {
            e.preventDefault();
            st.removeObjects(sel);
          }
          return;
        case 'Escape':
          st.clearSelection();
          return;
        case '1':
          ui.setView('perspective');
          return;
        case '2':
          ui.setView('top');
          return;
        case '3':
          ui.setView('side');
          return;
        case '4':
          ui.setView('front');
          return;
        case '?':
          ui.setShortcutsOpen(true);
          return;
        case 'ArrowLeft':
        case 'ArrowRight':
        case 'ArrowUp':
        case 'ArrowDown': {
          if (!sel.length) return;
          e.preventDefault();
          const step = e.shiftKey ? 1 : 0.1;
          const top = ui.view === 'top' || ui.view === 'perspective';
          const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
          const dv = e.key === 'ArrowUp' ? step : e.key === 'ArrowDown' ? -step : 0;
          st.edit((d) => {
            for (const o of d.objects) {
              if (!sel.includes(o.id) || o.locked) continue;
              if (ui.view === 'side') {
                o.position[2] = +(o.position[2] + dx).toFixed(4);
                o.position[1] = Math.max(0, +(o.position[1] + dv).toFixed(4));
              } else if (top) {
                o.position[0] = +(o.position[0] + dx).toFixed(4);
                o.position[2] = +(o.position[2] - dv).toFixed(4);
              } else {
                o.position[0] = +(o.position[0] + dx).toFixed(4);
                o.position[1] = Math.max(0, +(o.position[1] + dv).toFixed(4));
              }
            }
          });
          return;
        }
      }
      switch (key) {
        case 'w':
          if (ui.mode === 'simple') ui.setHandles(true);
          ui.setTransformMode('translate');
          return;
        case 'e':
          if (ui.mode === 'simple') ui.setHandles(true);
          ui.setTransformMode('rotate');
          return;
        case 'f':
          ui.requestFrame();
          return;
        case 's':
          st.updateSettings({ snapEnabled: !st.project.settings.snapEnabled });
          return;
        case 'h':
          if (sel.length) {
            const anyVisible = st.project.objects.some((o) => sel.includes(o.id) && o.visible);
            st.updateObjects(sel, (d) => void (d.visible = !anyVisible));
          }
          return;
        case 'm':
          if (sel.length) st.mirror(sel, !e.shiftKey);
          return;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
