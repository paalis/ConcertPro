import { useEffect, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { useProject } from '../store/project';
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
  if (!project) return null;
  const sel = new Set(selection);
  return (
    <>
      <color attach="background" args={[C.bg]} />
      <hemisphereLight args={['#dfe6f0', '#20242a', 1.1]} />
      <directionalLight position={[20, 40, 30]} intensity={1.4} />
      <directionalLight position={[-30, 20, -10]} intensity={0.35} />
      <RoomView room={project.room} grid={project.settings.gridVisible} />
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
