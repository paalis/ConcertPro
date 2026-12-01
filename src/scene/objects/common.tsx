import { Edges } from '@react-three/drei';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { EdgesGeometry, type BufferGeometry, type LineSegments, type Mesh } from 'three';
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
  // Fat lines only for the highlighted state; plain 1px edges are much cheaper with many objects.
  if (selected || hovered) return <Edges threshold={20} color={selected ? C.selected : C.hover} lineWidth={selected ? 2 : 1} />;
  return <CheapEdges color={color} />;
}

const edgesCache = new WeakMap<BufferGeometry, EdgesGeometry>();
function CheapEdges({ color }: { color: string }) {
  const ref = useRef<LineSegments>(null);
  useLayoutEffect(() => {
    const seg = ref.current;
    const parent = seg?.parent as Mesh | undefined;
    if (!seg || !parent?.geometry) return;
    let e = edgesCache.get(parent.geometry);
    if (!e) {
      e = new EdgesGeometry(parent.geometry, 20);
      edgesCache.set(parent.geometry, e);
    }
    seg.geometry = e;
  });
  return (
    <lineSegments ref={ref} raycast={() => null}>
      <lineBasicMaterial color={color} />
    </lineSegments>
  );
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
