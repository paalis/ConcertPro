import { useEffect, useMemo, useState } from 'react';
import { Html, Line } from '@react-three/drei';
import type { ThreeEvent } from '@react-three/fiber';
import { DataTexture, DoubleSide, LinearFilter, RGBAFormat, SRGBColorSpace } from 'three';
import type { KindOf } from '../../model/schema';
import { zoneToRgba } from '../../acoustics/colormap';
import { fmt } from '../../i18n/format';
import { useProject } from '../../store/project';
import { useUi } from '../../store/ui';
import { heatmapRange, useResults } from '../../store/results';
import { C } from '../colors';
import { ObjectRoot, type ObjProps } from './common';

function Heatmap({ zone }: { zone: KindOf<'audience'> }) {
  const result = useResults((s) => s.zones[zone.id]);
  const zones = useResults((s) => s.zones);
  const rangeSetting = useProject((s) => s.project?.settings.heatmapRange);
  const [hover, setHover] = useState<{ p: [number, number, number]; v: number } | null>(null);
  const range = rangeSetting ? heatmapRange(zones, rangeSetting) : { min: 80, max: 110 };

  const texture = useMemo(() => {
    if (!result || !result.stats) return null;
    const data = zoneToRgba(result.values, result.nx, result.nz, range.min, range.max);
    const tex = new DataTexture(data, result.nx, result.nz, RGBAFormat);
    tex.magFilter = LinearFilter;
    tex.minFilter = LinearFilter;
    tex.colorSpace = SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, [result, range.min, range.max]);
  useEffect(() => () => texture?.dispose(), [texture]);

  if (!texture || !result) return null;
  const onMove = (e: ThreeEvent<PointerEvent>) => {
    if (!e.uv) return;
    const ix = Math.min(result.nx - 1, Math.floor(e.uv.x * result.nx));
    const iz = Math.min(result.nz - 1, Math.floor((1 - e.uv.y) * result.nz));
    const v = result.values[iz * result.nx + ix] ?? NaN;
    const local = e.object.worldToLocal(e.point.clone());
    setHover({ p: [local.x, 0, -local.y], v });
  };
  return (
    <group position={[0, zone.listenerHeight, 0]}>
      <mesh rotation-x={-Math.PI / 2} onPointerMove={onMove} onPointerLeave={() => setHover(null)} renderOrder={1}>
        <planeGeometry args={[zone.width, zone.depth]} />
        <meshBasicMaterial map={texture} transparent opacity={0.92} side={DoubleSide} depthWrite={false} toneMapped={false} />
      </mesh>
      {hover && Number.isFinite(hover.v) && (
        <Html position={hover.p} style={{ pointerEvents: 'none' }} zIndexRange={[30, 0]}>
          <div className="translate-x-3 -translate-y-6 rounded-[3px] border border-line-strong bg-panel/95 px-1.5 py-0.5 text-[11px] whitespace-nowrap text-fg tabular-nums shadow">
            {fmt(hover.v, 1)} dB
          </div>
        </Html>
      )}
    </group>
  );
}

export function AudienceView({ o, selected }: ObjProps<KindOf<'audience'>>) {
  const heatmapSetting = useProject((s) => s.project?.settings.heatmapVisible ?? true);
  const heatmapVisible = useUi((s) => s.mode === 'advanced') && heatmapSetting;
  const hw = o.width / 2, hd = o.depth / 2;
  const outline: Array<[number, number, number]> = [[-hw, 0.02, -hd], [hw, 0.02, -hd], [hw, 0.02, hd], [-hw, 0.02, hd], [-hw, 0.02, -hd]];
  return (
    <ObjectRoot o={o} yawOnly>
      {(hovered) => (
        <group>
          <mesh rotation-x={-Math.PI / 2} position={[0, 0.01, 0]}>
            <planeGeometry args={[o.width, o.depth]} />
            <meshBasicMaterial color={C.audience} transparent opacity={heatmapVisible ? 0.06 : 0.18} depthWrite={false} />
          </mesh>
          <Line points={outline} color={selected ? C.selected : hovered ? C.hover : C.audience} lineWidth={selected ? 2 : 1.25} />
          {heatmapVisible && <Heatmap zone={o} />}
        </group>
      )}
    </ObjectRoot>
  );
}

export function ListenerView({ o, selected }: ObjProps<KindOf<'listener'>>) {
  const active = useProject((s) => s.project?.selectedListenerId === o.id);
  return (
    <ObjectRoot o={o} yawOnly>
      {(hovered) => {
        const col = selected ? C.selected : hovered ? C.hover : active ? C.accent : C.listener;
        return (
          <group>
            <mesh position={[0, o.earHeight / 2, 0]}>
              <cylinderGeometry args={[0.05, 0.05, o.earHeight, 8]} />
              <meshStandardMaterial color={col} transparent opacity={0.6} />
            </mesh>
            <mesh position={[0, o.earHeight, 0]}>
              <sphereGeometry args={[0.16, 16, 12]} />
              <meshStandardMaterial color={col} emissive={active ? '#3a2600' : '#000'} />
            </mesh>
            <mesh rotation-x={-Math.PI / 2} position={[0, 0.015, 0]}>
              <ringGeometry args={[0.3, 0.38, 32]} />
              <meshBasicMaterial color={col} />
            </mesh>
          </group>
        );
      }}
    </ObjectRoot>
  );
}
