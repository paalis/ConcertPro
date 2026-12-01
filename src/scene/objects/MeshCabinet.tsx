import { Component, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useGLTF } from '@react-three/drei';
import type { SpeakerModel } from '../../model/schema';
import { getAsset } from '../../store/persistence';
import { fitToBox } from './meshFit';

/** Resolve a mesh src ("asset:<id>" or URL) to a loadable URL; null while loading / if missing. */
function useMeshUrl(src: string): string | null {
  const [url, setUrl] = useState<string | null>(src.startsWith('asset:') ? null : src);
  useEffect(() => {
    if (!src.startsWith('asset:')) {
      setUrl(src);
      return;
    }
    let objectUrl: string | null = null;
    let alive = true;
    void getAsset(src.slice(6)).then((blob) => {
      if (!alive || !blob) return;
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    });
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [src]);
  return url;
}

function Glb({ url, m }: { url: string; m: SpeakerModel }) {
  const { scene } = useGLTF(url);
  const fitted = useMemo(() => fitToBox(scene, m.width, m.height, m.depth, m.mesh?.rotationY ?? 0), [scene, m.width, m.height, m.depth, m.mesh?.rotationY]);
  return <primitive object={fitted} />;
}

class MeshErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(e: unknown) {
    console.warn('3D model could not be loaded; showing a box instead.', e);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** Render the model's GLB, falling back to `fallback` (the parametric box) while loading or on error. */
export function MeshCabinet({ m, fallback }: { m: SpeakerModel & { mesh: NonNullable<SpeakerModel['mesh']> }; fallback: ReactNode }) {
  const url = useMeshUrl(m.mesh.src);
  if (!url) return <>{fallback}</>;
  return (
    <MeshErrorBoundary key={url} fallback={fallback}>
      <Suspense fallback={fallback}>
        <Glb url={url} m={m} />
      </Suspense>
    </MeshErrorBoundary>
  );
}
