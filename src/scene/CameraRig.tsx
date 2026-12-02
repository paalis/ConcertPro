import { useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { OrbitControls, OrthographicCamera, PerspectiveCamera } from '@react-three/drei';
import { MOUSE, OrthographicCamera as OrthoCam, PerspectiveCamera as PerspCam, TOUCH } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useUi } from '../store/ui';
import { useProject } from '../store/project';
import { objectBounds, sceneBounds } from './bounds';
import { Box3, Vector3 } from 'three';
import { frameBox, orthoZoom } from './framing';

export function CameraRig() {
  const view = useUi((s) => s.view);
  const frameRequest = useUi((s) => s.frameRequest);
  const appMode = useUi((s) => s.mode);
  const hasProject = useProject((s) => s.project !== null);
  const controls = useRef<OrbitControlsImpl>(null);
  const lastView = useRef(view);
  const { camera, size, invalidate } = useThree();

  useEffect(() => {
    const p = useProject.getState().project;
    if (!p) return;
    // "Frame" with a selection zooms to the selection (min 2 m), otherwise the whole scene.
    const sel = useProject.getState().selection;
    const picked = frameRequest > 0 ? p.objects.filter((o) => sel.includes(o.id) && o.visible) : [];
    const simple = useUi.getState().mode === 'simple';
    let box = sceneBounds(p, simple);
    if (picked.length && lastView.current === view) {
      box = new Box3();
      for (const o of picked) box.union(objectBounds(o));
      const c = box.getCenter(new Vector3());
      box.union(new Box3(c.clone().subScalar(1), c.clone().addScalar(1)));
    }
    lastView.current = view;
    const f = frameBox(view, box, size.width / Math.max(size.height, 1));
    camera.up.copy(f.up);
    camera.position.copy(f.position);
    if (camera instanceof OrthoCam && f.span) {
      camera.zoom = orthoZoom(f.span, size.width, size.height);
      camera.near = -5000;
      camera.far = 5000;
      camera.updateProjectionMatrix();
    }
    if (camera instanceof PerspCam) {
      camera.near = 0.1;
      camera.far = 5000;
      camera.updateProjectionMatrix();
    }
    camera.lookAt(f.target);
    if (controls.current) {
      controls.current.target.copy(f.target);
      controls.current.update();
    }
    invalidate();
    // Size changes should not re-frame; only explicit requests / view changes / project switch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, frameRequest, hasProject, camera, appMode]);

  const ortho = view !== 'perspective';
  return (
    <>
      {ortho ? <OrthographicCamera makeDefault key={view} /> : <PerspectiveCamera makeDefault fov={45} />}
      <OrbitControls
        ref={controls}
        makeDefault
        enableRotate={!ortho}
        enableDamping={false}
        screenSpacePanning
        zoomToCursor
        maxPolarAngle={Math.PI * 0.495}
        mouseButtons={ortho ? { LEFT: MOUSE.PAN, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.PAN } : { LEFT: MOUSE.ROTATE, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.PAN }}
        touches={ortho ? { ONE: TOUCH.PAN, TWO: TOUCH.DOLLY_PAN } : { ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN }}
      />
    </>
  );
}
