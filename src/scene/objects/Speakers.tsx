import { useMemo } from 'react';
import { Line } from '@react-three/drei';
import type { ArrayObject, KindOf, SpeakerModel } from '../../model/schema';
import { layoutArray } from '../../geometry/arrayLayout';
import { toEuler } from '../../geometry/orientation';
import { DEG } from '../../geometry/vec';
import { useResolveModel } from '../../store/library';
import { useProject } from '../../store/project';
import { useUi } from '../../store/ui';
import { C, ROLE_COLORS } from '../colors';
import { ObjectRoot, Outline, type ObjProps } from './common';
import { CoverageFans } from './Coverage';
import { cabinetGeometry } from './geometry';
import { MeshCabinet } from './MeshCabinet';

function useConeVisible(selected: boolean): { visible: boolean; length: number } {
  const mode = useProject((s) => s.project?.settings.coneMode ?? 'selected');
  const length = useProject((s) => s.project?.settings.coneLength ?? 15);
  const advanced = useUi((s) => s.mode === 'advanced');
  return { visible: advanced && (mode === 'all' || (mode === 'selected' && selected)), length };
}

function BoxCabinet({ m, color, selected, hovered, muted }: { m: SpeakerModel; color: string; selected: boolean; hovered: boolean; muted: boolean }) {
  const geo = cabinetGeometry(m.width, m.height, m.depth, m.shape);
  return (
    <group>
      <mesh geometry={geo} castShadow>
        <meshStandardMaterial color={C.cabinet} roughness={0.75} metalness={0.1} transparent={muted} opacity={muted ? 0.45 : 1} />
        <Outline selected={selected} hovered={hovered} />
      </mesh>
      {/* grille */}
      <mesh position={[0, 0, m.depth / 2 + 0.002]} raycast={() => null}>
        <planeGeometry args={[m.width * 0.9, m.height * 0.86]} />
        <meshStandardMaterial color={C.grille} roughness={1} />
      </mesh>
      {/* role colour strip */}
      <mesh position={[0, m.height / 2 - Math.min(0.03, m.height * 0.06), m.depth / 2 + 0.004]} raycast={() => null}>
        <planeGeometry args={[m.width * 0.9, Math.min(0.025, m.height * 0.06)]} />
        <meshBasicMaterial color={color} />
      </mesh>
    </group>
  );
}

/** Cabinet: the model's 3D file if it has one, otherwise the parametric box. */
function Cabinet(props: { m: SpeakerModel; color: string; selected: boolean; hovered: boolean; muted: boolean }) {
  const { m, selected, hovered } = props;
  const box = <BoxCabinet {...props} />;
  if (!m.mesh) return box;
  return (
    <group>
      <MeshCabinet m={{ ...m, mesh: m.mesh }} fallback={box} />
      {/* invisible hit/outline box around the mesh */}
      <mesh>
        <boxGeometry args={[m.width, m.height, m.depth]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        {(selected || hovered) && <Outline selected={selected} hovered={hovered} />}
      </mesh>
    </group>
  );
}

function MissingModel({ selected, hovered }: { selected: boolean; hovered: boolean }) {
  return (
    <mesh>
      <boxGeometry args={[0.4, 0.4, 0.4]} />
      <meshStandardMaterial color="#5a2a2a" wireframe />
      <Outline selected={selected} hovered={hovered} />
    </mesh>
  );
}

export function SpeakerView({ o, selected }: ObjProps<KindOf<'speaker'>>) {
  const resolve = useResolveModel();
  const m = resolve(o.modelId);
  const cone = useConeVisible(selected);
  const color = ROLE_COLORS[o.role];
  return (
    <ObjectRoot o={o}>
      {(hovered) =>
        !m ? (
          <MissingModel selected={selected} hovered={hovered} />
        ) : (
          <>
            <Cabinet m={m} color={color} selected={selected} hovered={hovered} muted={o.muted} />
            {cone.visible && !o.muted && m.directivity === 'wide' && (
              <group position={[0, 0, m.depth / 2]} rotation-x={-(m.axisTilt ?? 0) * DEG}>
                <CoverageFans h={m.coverageH} v={m.coverageV} length={cone.length} color={color} />
              </group>
            )}
            {cone.visible && !o.muted && m.directivity === 'cardioid' && <CoverageFans h={180} v={180} length={Math.min(cone.length, 6)} color={color} origin={[0, 0, m.depth / 2]} opacity={0.06} />}
          </>
        )
      }
    </ObjectRoot>
  );
}

export function ArrayView({ o, selected }: ObjProps<ArrayObject>) {
  const resolve = useResolveModel();
  const simple = useUi((s) => s.mode === 'simple');
  const m = resolve(o.modelId);
  const cone = useConeVisible(selected);
  const color = ROLE_COLORS[o.role];
  // Layout in the array's local frame: yaw is applied by the root group.
  const modules = useMemo(
    () => (m ? layoutArray({ position: [0, 0, 0], rotation: { yaw: 0, tilt: o.rotation.tilt, roll: 0 }, count: o.count, splays: o.splays, mode: o.mode }, m) : []),
    [m, o.rotation.tilt, o.count, o.splays, o.mode],
  );
  const mid = Math.floor(o.count / 2);
  return (
    <ObjectRoot o={o} yawOnly>
      {(hovered) =>
        !m ? (
          <MissingModel selected={selected} hovered={hovered} />
        ) : (
          <>
            {o.mode === 'flown' && (
              <>
                <mesh position={[0, 0.04, -m.depth / 2]}>
                  <boxGeometry args={[m.width * 1.05, 0.08, m.depth * 1.1]} />
                  <meshStandardMaterial color="#59606b" metalness={0.5} roughness={0.5} />
                </mesh>
                {!simple && <Line points={[[0, 0.08, -m.depth / 2], [0, 0.9, -m.depth / 2]]} color="#7a828e" lineWidth={1} />}
              </>
            )}
            {modules.map((p) => (
              <group key={p.index} position={p.center} rotation={toEuler(p.rotation)}>
                <Cabinet m={m} color={color} selected={selected} hovered={hovered} muted={o.muted} />
                {cone.visible && !o.muted && m.directivity === 'wide' && (
                  <CoverageFans h={m.coverageH} v={m.coverageV} length={cone.length} color={color} origin={[0, 0, m.depth / 2]} showH={p.index === mid} opacity={p.index === mid ? 0.1 : 0.07} />
                )}
              </group>
            ))}
          </>
        )
      }
    </ObjectRoot>
  );
}
