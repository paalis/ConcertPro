import { useCallback, useState } from 'react';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import { Plane, Raycaster, Vector2, Vector3 } from 'three';
import type { Vec3 } from '../model/schema';
import { clean } from '../geometry/vec';
import { expandToGroups, useProject } from '../store/project';
import { useUi } from '../store/ui';
import { gizmoState } from './registry';

/** Objects are dragged directly (without gizmo arrows) in simple mode unless handles are shown. */
function directDragEnabled(): boolean {
  const ui = useUi.getState();
  return ui.mode === 'simple' && !ui.handles && !useProject.getState().readOnly;
}

/** Click/hover behaviour shared by all scene objects. */
export function useSelectable(id: string) {
  const [hovered, setHovered] = useState(false);
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const controls = useThree((s) => s.controls) as { enabled: boolean } | null;
  const invalidate = useThree((s) => s.invalidate);

  // Drag on a horizontal plane through the grabbed point; moves the whole selection.
  const onPointerDown = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      if (e.button !== 0 || !directDragEnabled()) return;
      const st = useProject.getState();
      const objects = st.project?.objects ?? [];
      const self = objects.find((o) => o.id === id);
      if (!self || self.locked) return;
      e.stopPropagation();
      if (!st.selection.includes(id)) st.select(e.nativeEvent.altKey ? [id] : expandToGroups([id], objects));
      const selected = useProject.getState().selection;
      const start = new Map<string, Vec3>(objects.filter((o) => selected.includes(o.id) && !o.locked).map((o) => [o.id, [...o.position] as Vec3]));
      const plane = new Plane(new Vector3(0, 1, 0), -e.point.y);
      const origin = e.point.clone();
      const ray = new Raycaster();
      const ndc = new Vector2();
      const hit = new Vector3();
      const sx = e.nativeEvent.clientX, sy = e.nativeEvent.clientY;
      let moving = false;
      if (controls) controls.enabled = false;
      gizmoState.dragging = true;

      const move = (ev: PointerEvent) => {
        if (!moving && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return;
        if (!moving) {
          moving = true;
          useProject.getState().beginTransient();
        }
        const r = gl.domElement.getBoundingClientRect();
        ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        if (!ray.ray.intersectPlane(plane, hit)) return;
        const settings = useProject.getState().project?.settings;
        const step = settings?.snapEnabled ? settings.snapTranslate : 0;
        const snap = (v: number) => (step > 0 ? Math.round(v / step) * step : v);
        const dx = snap(hit.x - origin.x), dz = snap(hit.z - origin.z);
        useProject.getState().edit((d) => {
          for (const o of d.objects) {
            const p = start.get(o.id);
            if (p) o.position = [clean(p[0] + dx), p[1], clean(p[2] + dz)];
          }
        });
        invalidate();
      };
      const up = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        if (moving) useProject.getState().endTransient();
        if (controls) controls.enabled = true;
        gizmoState.lastActive = performance.now();
        setTimeout(() => (gizmoState.dragging = false), 0);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    },
    [id, camera, gl, controls, invalidate],
  );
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
    document.body.style.cursor = directDragEnabled() ? 'grab' : 'pointer';
  }, []);
  const onPointerOut = useCallback(() => {
    setHovered(false);
    document.body.style.cursor = '';
  }, []);
  return { hovered, handlers: { onClick, onPointerDown, onPointerOver, onPointerOut } };
}
