import { Box3, Mesh, Vector3, type Object3D } from 'three';
import { DEG } from '../../geometry/vec';

/**
 * Clone the glTF scene and fit it into the model's box (width × height × depth),
 * centred on the origin, front towards +Z. Geometry and materials are shared.
 */
export function fitToBox(source: Object3D, w: number, h: number, d: number, rotationY: number): Object3D {
  const inner = source.clone(true);
  inner.rotation.y = rotationY * DEG;
  inner.updateMatrixWorld(true);
  const box = new Box3().setFromObject(inner);
  const size = box.getSize(new Vector3());
  const center = box.getCenter(new Vector3());
  inner.position.sub(center);
  const outer = new (source.constructor as new () => Object3D)();
  outer.add(inner);
  outer.scale.set(w / Math.max(size.x, 1e-6), h / Math.max(size.y, 1e-6), d / Math.max(size.z, 1e-6));
  outer.traverse((o) => {
    if (o instanceof Mesh) o.castShadow = true;
  });
  return outer;
}

