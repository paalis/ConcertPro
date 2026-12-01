import { BoxGeometry, BufferAttribute, BufferGeometry } from 'three';

const cabinetCache = new Map<string, BufferGeometry>();

/** Cabinet geometry centred on the origin, front face towards +Z. Trapezoid narrows towards the back. */
export function cabinetGeometry(w: number, h: number, d: number, shape: 'box' | 'trapezoid'): BufferGeometry {
  const key = `${w}|${h}|${d}|${shape}`;
  let g = cabinetCache.get(key);
  if (g) return g;
  g = new BoxGeometry(w, h, d);
  if (shape === 'trapezoid') {
    const pos = g.getAttribute('position') as BufferAttribute;
    for (let i = 0; i < pos.count; i++) if (pos.getZ(i) < 0) pos.setX(i, pos.getX(i) * 0.55);
    pos.needsUpdate = true;
    g.computeVertexNormals();
  }
  cabinetCache.set(key, g);
  return g;
}

/**
 * Flat fan (circular sector) from the origin, centred on +Z.
 * plane 'h' lies in XZ (horizontal coverage), 'v' in YZ (vertical coverage).
 */
export function fanGeometry(angleDeg: number, radius: number, plane: 'h' | 'v', segments = 32): BufferGeometry {
  const a = (Math.min(angleDeg, 359) * Math.PI) / 180;
  const verts: number[] = [0, 0, 0];
  for (let i = 0; i <= segments; i++) {
    const t = -a / 2 + (a * i) / segments;
    const s = Math.sin(t) * radius, c = Math.cos(t) * radius;
    if (plane === 'h') verts.push(s, 0, c);
    else verts.push(0, s, c);
  }
  const idx: number[] = [];
  for (let i = 1; i <= segments; i++) idx.push(0, i, i + 1);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(verts), 3));
  g.setIndex(idx);
  return g;
}

/** Outline points (edge, arc, edge) for a fan. */
export function fanOutline(angleDeg: number, radius: number, plane: 'h' | 'v', segments = 32): Array<[number, number, number]> {
  const a = (Math.min(angleDeg, 359) * Math.PI) / 180;
  const pts: Array<[number, number, number]> = [[0, 0, 0]];
  for (let i = 0; i <= segments; i++) {
    const t = -a / 2 + (a * i) / segments;
    const s = Math.sin(t) * radius, c = Math.cos(t) * radius;
    pts.push(plane === 'h' ? [s, 0, c] : [0, s, c]);
  }
  pts.push([0, 0, 0]);
  return pts;
}
