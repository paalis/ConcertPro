import { useCallback, useState } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import { expandToGroups, useProject } from '../store/project';
import { gizmoState } from './registry';

/** Click/hover behaviour shared by all scene objects. */
export function useSelectable(id: string) {
  const [hovered, setHovered] = useState(false);
  const onClick = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      if (e.delta > 6 || gizmoState.dragging) return;
      const st = useProject.getState();
      const objects = st.project?.objects ?? [];
      const ids = e.nativeEvent.altKey ? [id] : expandToGroups([id], objects);
      st.select(ids, e.nativeEvent.shiftKey || e.nativeEvent.metaKey || e.nativeEvent.ctrlKey ? 'toggle' : 'replace');
    },
    [id],
  );
  const onPointerOver = useCallback((e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered(true);
    document.body.style.cursor = 'pointer';
  }, []);
  const onPointerOut = useCallback(() => {
    setHovered(false);
    document.body.style.cursor = '';
  }, []);
  return { hovered, handlers: { onClick, onPointerOver, onPointerOut } };
}
