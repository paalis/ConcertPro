import type { SceneObject } from '../model/schema';

const SWAP: Record<string, string> = {
  L: 'R',
  R: 'L',
  Venstre: 'Høyre',
  Høyre: 'Venstre',
  venstre: 'høyre',
  høyre: 'venstre',
  VENSTRE: 'HØYRE',
  HØYRE: 'VENSTRE',
};
const TOKEN = /(?<![\p{L}\p{N}])(L|R|Venstre|Høyre|venstre|høyre|VENSTRE|HØYRE)(?![\p{L}])/gu;

/** Swap left/right tokens in a name (L↔R, venstre↔høyre) in a single pass. */
export function mirrorName(name: string): string {
  return name.replace(TOKEN, (m) => SWAP[m] ?? m);
}

/** Mirror an object around the centre line (x = 0). Returns a new object with the same id. */
export function mirrorObject<T extends SceneObject>(o: T): T {
  return {
    ...o,
    name: mirrorName(o.name),
    position: [o.position[0] === 0 ? 0 : -o.position[0], o.position[1], o.position[2]],
    rotation: { ...o.rotation, yaw: o.rotation.yaw === 0 ? 0 : -o.rotation.yaw, roll: o.rotation.roll === 0 ? 0 : -o.rotation.roll },
  };
}
