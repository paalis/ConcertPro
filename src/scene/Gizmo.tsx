import { useEffect, useRef, useState } from 'react';
import { TransformControls } from '@react-three/drei';
import type { Object3D } from 'three';
import type { ObjectKind, Rotation, Vec3 } from '../model/schema';
import { fromEuler } from '../geometry/orientation';
import { clean, DEG } from '../geometry/vec';
import { useProject } from '../store/project';
import { useUi } from '../store/ui';
import { gizmoState, objectRegistry } from './registry';

/** Which rotation axes the gizmo offers per object kind (local frame). */
function rotationAxes(kind: ObjectKind): { x: boolean; y: boolean; z: boolean } {
  switch (kind) {
    case 'speaker':
      return { x: true, y: true, z: false };
    default:
      return { x: false, y: true, z: false };
  }
}

/** Kinds whose rendered group only carries yaw (tilt is applied internally or not at all). */
const YAW_ONLY = new Set<ObjectKind>(['array', 'platform', 'foh', 'stagebox', 'rigpoint', 'stand', 'audience', 'listener']);

export function Gizmo() {
  const selection = useProject((s) => s.selection);
  const primary = useProject((s) => s.project?.objects.find((o) => o.id === s.selection[s.selection.length - 1]));
  const mode = useUi((s) => s.transformMode);
  const settings = useProject((s) => s.project?.settings);
  const readOnly = useProject((s) => s.readOnly);
  const hidden = useUi((s) => s.mode === 'simple' && !s.handles);
  const [target, setTarget] = useState<Object3D | null>(null);
  const start = useRef<Map<string, { position: Vec3; rotation: Rotation }>>(new Map());

  const primaryId = primary?.id;
  const primaryVisible = primary?.visible;
  useEffect(() => {
    // Registry is filled during commit; resolve on the next frame.
    const h = requestAnimationFrame(() => setTarget(primaryId ? (objectRegistry.get(primaryId) ?? null) : null));
    return () => cancelAnimationFrame(h);
  }, [primaryId, primaryVisible]);

  if (hidden || readOnly || !primary || !target || primary.locked || !primary.visible || !settings) return null;
  const axes = mode === 'rotate' ? rotationAxes(primary.kind) : { x: true, y: true, z: true };
  const snap = settings.snapEnabled;

  const onDown = () => {
    gizmoState.dragging = true;
    gizmoState.lastActive = performance.now();
    const st = useProject.getState();
    const objs = st.project?.objects ?? [];
    start.current = new Map(
      objs.filter((o) => st.selection.includes(o.id) && !o.locked).map((o) => [o.id, { position: [...o.position] as Vec3, rotation: { ...o.rotation } }]),
    );
    st.beginTransient();
  };
  const onUp = () => {
    gizmoState.lastActive = performance.now();
    setTimeout(() => (gizmoState.dragging = false), 0);
    useProject.getState().endTransient();
  };
  const onChange = () => {
    if (!gizmoState.dragging) return;
    const s0 = start.current.get(primary.id);
    if (!s0) return;
    const st = useProject.getState();
    if (mode === 'translate') {
      const d: Vec3 = [target.position.x - s0.position[0], target.position.y - s0.position[1], target.position.z - s0.position[2]];
      st.edit((draft) => {
        for (const o of draft.objects) {
          const s = start.current.get(o.id);
          if (!s) continue;
          o.position = [clean(s.position[0] + d[0]), clean(Math.max(0, s.position[1] + d[1])), clean(s.position[2] + d[2])];
        }
      });
    } else {
      const r = fromEuler(target.rotation.x, target.rotation.y, target.rotation.z);
      const dYaw = r.yaw - s0.rotation.yaw;
      const dTilt = YAW_ONLY.has(primary.kind) ? 0 : r.tilt - s0.rotation.tilt;
      st.edit((draft) => {
        for (const o of draft.objects) {
          const s = start.current.get(o.id);
          if (!s) continue;
          const yaw = normYaw(s.rotation.yaw + dYaw);
          const tilt = YAW_ONLY.has(o.kind) ? s.rotation.tilt : Math.max(-90, Math.min(90, s.rotation.tilt + dTilt));
          o.rotation = { yaw: clean(yaw, 3), tilt: clean(tilt, 3), roll: s.rotation.roll };
        }
      });
    }
  };

  return (
    <TransformControls
      object={target}
      mode={mode}
      space={mode === 'rotate' ? 'local' : 'world'}
      size={TOUCH ? 1.3 : 0.85}
      showX={axes.x}
      showY={axes.y}
      showZ={axes.z}
      translationSnap={snap && settings.snapTranslate > 0 ? settings.snapTranslate : null}
      rotationSnap={snap && settings.snapRotate > 0 ? settings.snapRotate * DEG : null}
      onMouseDown={onDown}
      onMouseUp={onUp}
      onObjectChange={onChange}
      key={`${primary.id}-${selection.length}`}
    />
  );
}

const TOUCH = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

function normYaw(y: number): number {
  let v = ((y + 180) % 360 + 360) % 360 - 180;
  if (v === -180) v = 180;
  return v;
}
