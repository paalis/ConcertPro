import { useMemo } from 'react';
import { Line } from '@react-three/drei';
import { DoubleSide } from 'three';
import { fanGeometry, fanOutline } from './geometry';

/** Horizontal and/or vertical −6 dB coverage fans in the parent's local frame (axis = +Z). */
export function CoverageFans({ h, v, length, color, origin = [0, 0, 0], showH = true, showV = true, opacity = 0.12 }: { h: number; v: number; length: number; color: string; origin?: [number, number, number]; showH?: boolean; showV?: boolean; opacity?: number }) {
  const gh = useMemo(() => fanGeometry(h, length, 'h'), [h, length]);
  const gv = useMemo(() => fanGeometry(v, length, 'v'), [v, length]);
  const oh = useMemo(() => fanOutline(h, length, 'h'), [h, length]);
  const ov = useMemo(() => fanOutline(v, length, 'v'), [v, length]);
  return (
    <group position={origin}>
      {showH && (
        <>
          <mesh geometry={gh} raycast={() => null} renderOrder={2}>
            <meshBasicMaterial color={color} transparent opacity={opacity} side={DoubleSide} depthWrite={false} />
          </mesh>
          <Line points={oh} color={color} lineWidth={1} transparent opacity={0.65} raycast={() => null} />
        </>
      )}
      {showV && (
        <>
          <mesh geometry={gv} raycast={() => null} renderOrder={2}>
            <meshBasicMaterial color={color} transparent opacity={opacity} side={DoubleSide} depthWrite={false} />
          </mesh>
          <Line points={ov} color={color} lineWidth={1} transparent opacity={0.65} dashed dashSize={0.4} gapSize={0.25} raycast={() => null} />
        </>
      )}
      <Line points={[[0, 0, 0], [0, 0, length * 1.04]]} color={color} lineWidth={1.5} raycast={() => null} />
    </group>
  );
}
