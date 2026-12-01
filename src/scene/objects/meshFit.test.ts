import { describe, expect, it } from 'vitest';
import { Box3, BoxGeometry, Group, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { fitToBox } from './meshFit';

describe('fitToBox', () => {
  const src = new Group();
  // 2 (x) × 4 (y) × 6 (z) mesh, off-centre, e.g. a file in other units
  const mesh = new Mesh(new BoxGeometry(2, 4, 6), new MeshBasicMaterial());
  mesh.position.set(10, 5, -3);
  src.add(mesh);

  it('scales and centres the mesh into the model box', () => {
    const fitted = fitToBox(src, 0.4, 0.6, 0.5, 0);
    fitted.updateMatrixWorld(true);
    const b = new Box3().setFromObject(fitted);
    const s = b.getSize(new Vector3());
    const c = b.getCenter(new Vector3());
    expect(s.x).toBeCloseTo(0.4, 6);
    expect(s.y).toBeCloseTo(0.6, 6);
    expect(s.z).toBeCloseTo(0.5, 6);
    expect(c.length()).toBeCloseTo(0, 6);
  });
  it('applies the rotation before fitting and leaves the source untouched', () => {
    const fitted = fitToBox(src, 0.4, 0.6, 0.5, 90);
    fitted.updateMatrixWorld(true);
    const s = new Box3().setFromObject(fitted).getSize(new Vector3());
    expect(s.x).toBeCloseTo(0.4, 6);
    expect(s.z).toBeCloseTo(0.5, 6);
    expect(src.children[0]!.position.x).toBe(10);
    expect((fitted.children[0]!.children[0] as Mesh).geometry).toBe(mesh.geometry);
  });
});
