import { useMemo } from 'react';
import { Line } from '@react-three/drei';
import type { Vec3 } from '../../model/schema';
import type { KindOf } from '../../model/schema';
import { C } from '../colors';
import { ObjectRoot, Outline, type ObjProps } from './common';
import { useUi } from '../../store/ui';

export function PlatformView({ o, selected }: ObjProps<KindOf<'platform'>>) {
  return (
    <ObjectRoot o={o} yawOnly>
      {(hovered) => (
        <mesh position={[0, o.height / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[o.width, o.height, o.depth]} />
          <meshStandardMaterial color={o.variant === 'stage' ? C.stage : C.riser} roughness={0.9} />
          <Outline selected={selected} hovered={hovered} color="#4d463c" />
        </mesh>
      )}
    </ObjectRoot>
  );
}

export function FohView({ o, selected }: ObjProps<KindOf<'foh'>>) {
  return (
    <ObjectRoot o={o} yawOnly>
      {(hovered) => (
        <group>
          <mesh position={[0, o.height / 2, 0]}>
            <boxGeometry args={[o.width, o.height, o.depth]} />
            <meshStandardMaterial color={C.foh} roughness={0.8} />
            <Outline selected={selected} hovered={hovered} />
          </mesh>
          {/* console surface hint, sloping towards the engineer (+Z faces the stage → engineer at +Z) */}
          <mesh position={[0, o.height + 0.06, 0.1]} rotation-x={0.2}>
            <boxGeometry args={[o.width * 0.8, 0.08, o.depth * 0.55]} />
            <meshStandardMaterial color="#3b4658" />
          </mesh>
        </group>
      )}
    </ObjectRoot>
  );
}

export function StageboxView({ o, selected }: ObjProps<KindOf<'stagebox'>>) {
  return (
    <ObjectRoot o={o} yawOnly>
      {(hovered) => (
        <mesh position={[0, 0.2, 0]}>
          <boxGeometry args={[0.55, 0.4, 0.45]} />
          <meshStandardMaterial color="#2f3640" />
          <Outline selected={selected} hovered={hovered} />
        </mesh>
      )}
    </ObjectRoot>
  );
}

export function RigPointView({ o, selected }: ObjProps<KindOf<'rigpoint'>>) {
  const y = o.position[1];
  const simple = useUi((s) => s.mode === 'simple');
  return (
    <ObjectRoot o={o} yawOnly>
      {(hovered) => (
        <group>
          <mesh>
            <octahedronGeometry args={[0.18]} />
            <meshStandardMaterial color={selected ? C.selected : hovered ? C.hover : '#d0d6de'} emissive="#3a3020" />
          </mesh>
          {y > 0.05 && !simple && <Line points={[[0, 0, 0], [0, -y, 0]]} color="#59616d" lineWidth={1} dashed dashSize={0.25} gapSize={0.2} />}
        </group>
      )}
    </ObjectRoot>
  );
}

export function StandView({ o, selected }: ObjProps<KindOf<'stand'>>) {
  const legs = useMemo(() => {
    const out: Vec3[][] = [];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      out.push([[0, Math.min(0.9, o.height * 0.4), 0], [Math.sin(a) * 0.55, 0, Math.cos(a) * 0.55]]);
    }
    return out;
  }, [o.height]);
  return (
    <ObjectRoot o={o} yawOnly>
      {(hovered) => (
        <group>
          <mesh position={[0, o.height / 2, 0]}>
            <cylinderGeometry args={[0.025, 0.03, o.height, 10]} />
            <meshStandardMaterial color={selected ? C.selected : hovered ? C.hover : '#8b939e'} metalness={0.4} roughness={0.5} />
          </mesh>
          {legs.map((pts, i) => (
            <Line key={i} points={pts} color={selected ? C.selected : '#8b939e'} lineWidth={2} />
          ))}
        </group>
      )}
    </ObjectRoot>
  );
}

export function TrussView({ o, selected }: ObjProps<KindOf<'truss'>>) {
  const { chords, lattice } = useMemo(() => {
    const s = o.section / 2;
    const L = o.length / 2;
    const corners: Array<[number, number]> = [
      [-s, -s],
      [s, -s],
      [s, s],
      [-s, s],
    ];
    const chords = corners.map(([y, z]) => [[-L, y, z], [L, y, z]] as Vec3[]);
    const n = Math.max(1, Math.round(o.length / (o.section * 1.6)));
    const pts: Vec3[] = [];
    for (let f = 0; f < 4; f++) {
      const a = corners[f]!, b = corners[(f + 1) % 4]!;
      for (let i = 0; i < n; i++) {
        const x0 = -L + (i / n) * o.length, x1 = -L + ((i + 1) / n) * o.length;
        const [p, q] = i % 2 === 0 ? [a, b] : [b, a];
        pts.push([x0, p[0], p[1]], [x1, q[0], q[1]]);
      }
    }
    return { chords, lattice: pts };
  }, [o.length, o.section]);
  return (
    <ObjectRoot o={o}>
      {(hovered) => {
        const col = selected ? C.selected : hovered ? C.hover : C.truss;
        return (
          <group>
            {/* invisible hit box */}
            <mesh>
              <boxGeometry args={[o.length, o.section, o.section]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
            {chords.map((c, i) => (
              <Line key={i} points={c} color={col} lineWidth={2} />
            ))}
            <Line points={lattice} segments color={col} lineWidth={1} transparent opacity={0.7} />
          </group>
        );
      }}
    </ObjectRoot>
  );
}
