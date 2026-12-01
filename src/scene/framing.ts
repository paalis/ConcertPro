import { Box3, Vector3 } from 'three';
import type { ViewMode } from '../store/ui';

export interface Framing {
  position: Vector3;
  target: Vector3;
  up: Vector3;
  /** Ortho: world units visible horizontally/vertically. */
  span?: { w: number; h: number };
}

/** Camera placement that frames `box` for a given view. */
export function frameBox(view: ViewMode, box: Box3, aspect: number, fov = 45): Framing {
  const c = box.getCenter(new Vector3());
  const s = box.getSize(new Vector3());
  const far = Math.max(s.x, s.y, s.z) * 2 + 100;
  switch (view) {
    case 'top':
      return { position: new Vector3(c.x, c.y + far, c.z), target: c, up: new Vector3(0, 0, -1), span: { w: s.x, h: s.z } };
    case 'side':
      return { position: new Vector3(c.x - far, c.y, c.z), target: c, up: new Vector3(0, 1, 0), span: { w: s.z, h: s.y } };
    case 'front':
      return { position: new Vector3(c.x, c.y, c.z + far), target: c, up: new Vector3(0, 1, 0), span: { w: s.x, h: s.y } };
    case 'perspective': {
      const r = s.length() / 2;
      const vfov = (fov * Math.PI) / 180;
      const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
      const dist = r / Math.sin(Math.min(vfov, hfov) / 2);
      const dir = new Vector3(0.62, 0.5, 1).normalize();
      return { position: c.clone().addScaledVector(dir, dist * 0.92), target: c, up: new Vector3(0, 1, 0) };
    }
  }
}

export function orthoZoom(span: { w: number; h: number }, width: number, height: number, margin = 0.88): number {
  return Math.min(width / Math.max(span.w, 1), height / Math.max(span.h, 1)) * margin;
}

