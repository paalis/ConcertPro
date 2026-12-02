import { Box3, Vector3 } from 'three';
import type { Project, SceneObject } from '../model/schema';
import { layoutArray } from '../geometry/arrayLayout';
import { resolveModelNow } from '../store/library';

/** Approximate world-space extent of one object. */
export function objectBounds(o: SceneObject): Box3 {
  const [x, y, z] = o.position;
  const p = new Vector3(x, y, z);
  const box = new Box3(p.clone(), p.clone());
  const r = (rx: number, ry: number, rz: number, cy = 0) =>
    box.union(new Box3(new Vector3(x - rx, y + cy - ry, z - rz), new Vector3(x + rx, y + cy + ry, z + rz)));
  switch (o.kind) {
    case 'speaker': {
      const m = resolveModelNow(o.modelId);
      const s = m ? Math.max(m.width, m.height, m.depth) / 2 : 0.3;
      return r(s, s, s);
    }
    case 'array': {
      const m = resolveModelNow(o.modelId);
      if (!m) return r(0.5, 0.5, 0.5);
      for (const mod of layoutArray(o, m)) {
        const [cx, cy, cz] = mod.center;
        const s = Math.max(m.width, m.depth) / 2;
        box.union(new Box3(new Vector3(cx - s, cy - m.height, cz - s), new Vector3(cx + s, cy + m.height, cz + s)));
      }
      return box;
    }
    case 'platform':
    case 'foh':
    case 'audience': {
      const h = o.kind === 'audience' ? o.listenerHeight : o.height;
      const s = Math.hypot(o.width, o.depth) / 2;
      return r(s, h / 2, s, h / 2);
    }
    case 'truss':
      return r(o.length / 2, o.section, o.length / 2);
    case 'stand':
      return r(0.6, o.height / 2, 0.6, o.height / 2);
    case 'listener':
      return r(0.3, o.earHeight / 2, 0.3, o.earHeight / 2);
    default:
      return r(0.4, 0.4, 0.4);
  }
}

/** Kinds only used for acoustics (hidden in simple mode). */
export const ACOUSTIC_ONLY_KINDS = new Set(['audience', 'listener']);

/**
 * Bounds used to frame the camera: indoor room, or content outdoors.
 * `equipmentOnly` (simple mode) ignores audience zones/listeners and frames the rig tightly.
 */
export function sceneBounds(p: Project, equipmentOnly = false): Box3 {
  const box = new Box3();
  for (const o of p.objects) if (o.visible && !(equipmentOnly && ACOUSTIC_ONLY_KINDS.has(o.kind))) box.union(objectBounds(o));
  if (equipmentOnly && !box.isEmpty()) {
    const c = box.getCenter(new Vector3());
    return box.union(new Box3(c.clone().sub(new Vector3(4, 1.5, 4)), c.clone().add(new Vector3(4, 1.5, 4))));
  }
  if (p.room.type === 'indoor') {
    const { width, depth, height, behindStage } = p.room;
    box.union(new Box3(new Vector3(-width / 2, 0, -behindStage), new Vector3(width / 2, height, depth - behindStage)));
  } else {
    box.union(new Box3(new Vector3(-15, 0, -8), new Vector3(15, 4, 22)));
  }
  return box;
}
