import { Edges } from '@react-three/drei';
import type { ReactNode } from 'react';
import type { SceneObject } from '../../model/schema';
import { toEuler } from '../../geometry/orientation';
import { C } from '../colors';
import { objectRegistry } from '../registry';
import { useSelectable } from '../useSelectable';

export interface ObjProps<T extends SceneObject = SceneObject> {
  o: T;
  selected: boolean;
}

/** Outline for selected / hovered meshes. Place inside a <mesh>. */
export function Outline({ selected, hovered, color = C.cabinetEdge }: { selected: boolean; hovered: boolean; color?: string }) {
  return <Edges threshold={20} color={selected ? C.selected : hovered ? C.hover : color} lineWidth={selected ? 2 : 1} />;
}

/**
 * Root transform group of a scene object. Registers itself for the gizmo and wires selection.
 * `yawOnly` ignores tilt/roll (zones, stages, arrays apply tilt themselves).
 */
export function ObjectRoot({ o, yawOnly, children }: { o: SceneObject; yawOnly?: boolean; children: (hovered: boolean) => ReactNode }) {
  const { hovered, handlers } = useSelectable(o.id);
  const rot = yawOnly ? { yaw: o.rotation.yaw, tilt: 0, roll: 0 } : o.rotation;
  return (
    <group
      ref={(g) => {
        if (g) objectRegistry.set(o.id, g);
        else objectRegistry.delete(o.id);
      }}
      userData={{ objectId: o.id }}
      position={o.position}
      rotation={toEuler(rot)}
      {...handlers}
    >
      {children(hovered)}
    </group>
  );
}
