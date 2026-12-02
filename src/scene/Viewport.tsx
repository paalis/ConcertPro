import { useEffect, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { useProject } from '../store/project';
import { useUi } from '../store/ui';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import { CameraRig } from './CameraRig';
import { RoomView } from './RoomView';
import { ObjectView } from './ObjectView';
import { Gizmo } from './Gizmo';
import { gizmoState } from './registry';
import { C } from './colors';
import { CaptureBridge } from './CaptureBridge';
import { SceneExtras } from './SceneExtras';

function SceneContents() {
  const project = useProject((s) => s.project);
  const selection = useProject((s) => s.selection);
  const simple = useUi((s) => s.mode === 'simple');
  if (!project) return null;
  const sel = new Set(selection);
  return (
    <>
      <color attach="background" args={[C.bg]} />
      <hemisphereLight args={['#dfe6f0', '#20242a', 1.1]} />
      <directionalLight position={[20, 40, 30]} intensity={1.4} />
      <directionalLight position={[-30, 20, -10]} intensity={0.35} />
      <RoomView room={project.room} grid={project.settings.gridVisible} simple={simple} />
      {simple && <ShowcaseLighting room={project.room} />}
      {project.objects.map((o) => (
        <ObjectView key={o.id} o={o} selected={sel.has(o.id)} />
      ))}
      <SceneExtras />
      <Gizmo />
      <CameraRig />
      <CaptureBridge />
    </>
  );
}

export function Viewport() {
  const down = useRef<{ x: number; y: number } | null>(null);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => () => void (document.body.style.cursor = ''), []);

  return (
    <div
      ref={wrap}
      className="absolute inset-0 touch-none"
      onPointerDown={(e) => (down.current = { x: e.clientX, y: e.clientY })}
    >
      <Canvas
        frameloop="demand"
        dpr={[1, 2]}
        gl={{ antialias: true, preserveDrawingBuffer: false }}
        onPointerMissed={(e) => {
          if (e.type !== 'click') return;
          const d = down.current;
          if (d && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) return;
          if (gizmoState.dragging || performance.now() - gizmoState.lastActive < 250) return;
          if (e.shiftKey || e.ctrlKey || e.metaKey) return;
          useProject.getState().clearSelection();
        }}
      >
        <SceneContents />
      </Canvas>
    </div>
  );
}

/**
 * Simple mode: studio-style reflections (generated locally, no HDR download)
 * and soft contact shadows so the equipment reads as physical objects.
 */
function ShowcaseLighting({ room }: { room: { width: number; depth: number; behindStage: number } }) {
  return (
    <>
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={2.2} position={[0, 6, 6]} scale={[10, 4, 1]} />
        <Lightformer form="rect" intensity={1.2} position={[-8, 3, -2]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer form="rect" intensity={0.8} position={[8, 3, -2]} rotation-y={-Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer form="ring" intensity={0.6} position={[0, 10, 0]} scale={4} />
      </Environment>
      <ContactShadows
        position={[0, 0.003, room.depth / 2 - room.behindStage]}
        scale={[room.width, room.depth]}
        resolution={1024}
        far={12}
        blur={2.4}
        opacity={0.55}
        color="#000000"
      />
    </>
  );
}
