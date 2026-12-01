import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { Camera, OrthographicCamera, PerspectiveCamera, Vector2, Vector3, type Object3D } from 'three';
import { useProject } from '../store/project';
import { sceneBounds } from './bounds';
import { frameBox } from './framing';
import { captureApi, type CaptureOptions, type CaptureResult } from './captureApi';

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

function makeCamera(o: CaptureOptions, current: Camera, screen: { width: number; height: number }): Camera {
  const aspect = o.width / o.height;
  if (o.view === 'current') {
    const cam = current.clone();
    if (cam instanceof PerspectiveCamera) {
      cam.aspect = aspect;
    } else if (cam instanceof OrthographicCamera) {
      // Keep the visible world height, widen/narrow to the new aspect.
      const halfH = screen.height / 2;
      cam.top = halfH;
      cam.bottom = -halfH;
      cam.left = -halfH * aspect;
      cam.right = halfH * aspect;
    }
    (cam as PerspectiveCamera | OrthographicCamera).updateProjectionMatrix();
    return cam;
  }
  const p = useProject.getState().project!;
  const box = sceneBounds(p);
  const f = frameBox(o.view, box, aspect);
  let cam: PerspectiveCamera | OrthographicCamera;
  if (o.view === 'perspective') {
    cam = new PerspectiveCamera(45, aspect, 0.1, 5000);
  } else {
    const span = f.span!;
    const margin = 1.08;
    let w = span.w * margin, h = span.h * margin;
    if (w / h > aspect) h = w / aspect;
    else w = h * aspect;
    cam = new OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, -5000, 5000);
  }
  cam.up.copy(f.up);
  cam.position.copy(f.position);
  cam.lookAt(f.target);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  return cam;
}

/** Registers an offscreen-resolution capture function for PNG/PDF export. */
export function CaptureBridge() {
  const { gl, scene, camera, size, invalidate } = useThree();

  useEffect(() => {
    captureApi.capture = async (o: CaptureOptions): Promise<CaptureResult> => {
      const st = useProject.getState();
      const prevSel = st.selection;
      if (o.clean !== false && prevSel.length) {
        st.clearSelection();
        await nextFrame();
        await nextFrame();
      }
      const w = Math.min(8192, Math.max(16, Math.round(o.width)));
      const h = Math.min(8192, Math.max(16, Math.round(o.height)));
      const cam = makeCamera({ ...o, width: w, height: h }, camera, size);

      const hidden: Object3D[] = [];
      scene.traverse((obj) => {
        const flags = obj as Object3D & { isTransformControls?: boolean };
        if (flags.isTransformControls && obj.visible) {
          obj.visible = false;
          hidden.push(obj);
        }
      });
      const oldSize = gl.getSize(new Vector2());
      const oldRatio = gl.getPixelRatio();
      const oldBg = scene.background;
      const oldAlpha = gl.getClearAlpha();
      let dataUrl = '';
      try {
        gl.setPixelRatio(1);
        gl.setSize(w, h, false);
        if (o.transparent) {
          scene.background = null;
          gl.setClearAlpha(0);
        }
        gl.render(scene, cam);
        dataUrl = gl.domElement.toDataURL('image/png');
      } finally {
        scene.background = oldBg;
        gl.setClearAlpha(oldAlpha);
        gl.setPixelRatio(oldRatio);
        gl.setSize(oldSize.x, oldSize.y, false);
        for (const obj of hidden) obj.visible = true;
        invalidate();
        if (o.clean !== false && prevSel.length) useProject.getState().select(prevSel);
      }
      return {
        dataUrl,
        width: w,
        height: h,
        project: (p) => {
          const v = new Vector3(p[0], p[1], p[2]).project(cam);
          if (v.z > 1 || v.z < -1) return null;
          return [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h];
        },
      };
    };
    return () => {
      captureApi.capture = null;
    };
  }, [gl, scene, camera, size, invalidate]);

  return null;
}
