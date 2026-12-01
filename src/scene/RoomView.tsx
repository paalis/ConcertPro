import { useMemo } from 'react';
import { Grid, Line } from '@react-three/drei';
import { BackSide, BoxGeometry, EdgesGeometry } from 'three';
import type { Room } from '../model/schema';
import { C } from './colors';

export function RoomView({ room, grid, simple }: { room: Room; grid: boolean; simple?: boolean }) {
  const cz = room.depth / 2 - room.behindStage;
  return (
    <group>
      {/* Floor / ground */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.002, cz]} receiveShadow>
        <planeGeometry args={[room.width, room.depth]} />
        <meshStandardMaterial color={C.ground} roughness={1} />
      </mesh>
      {grid && (
        <Grid
          position={[0, 0, cz]}
          args={[room.width, room.depth]}
          cellSize={1}
          sectionSize={5}
          cellColor={simple ? '#161a20' : C.gridCell}
          sectionColor={simple ? '#20262e' : C.gridSection}
          cellThickness={0.6}
          sectionThickness={1}
          fadeDistance={Math.max(room.width, room.depth) * 2}
          fadeStrength={0.5}
          side={2}
        />
      )}
      {/* Centre line and stage edge */}
      <Line points={[[0, 0.004, -room.behindStage], [0, 0.004, room.depth - room.behindStage]]} color={C.centerline} lineWidth={1} dashed dashSize={0.5} gapSize={0.35} />
      <Line points={[[-room.width / 2, 0.004, 0], [room.width / 2, 0.004, 0]]} color={C.centerline} lineWidth={1} />
      {!simple && <OriginMarker />}
      {room.type === 'indoor' && <Walls room={room} />}
    </group>
  );
}

function Walls({ room }: { room: Extract<Room, { type: 'indoor' }> }) {
  const geo = useMemo(() => new BoxGeometry(room.width, room.height + 0.05, room.depth), [room.width, room.height, room.depth]);
  const edges = useMemo(() => new EdgesGeometry(geo), [geo]);
  const pos: [number, number, number] = [0, (room.height - 0.05) / 2, room.depth / 2 - room.behindStage];
  return (
    <group position={pos}>
      <mesh geometry={geo} raycast={() => null}>
        <meshStandardMaterial color="#161a20" side={BackSide} transparent opacity={0.55} depthWrite={false} />
      </mesh>
      <lineSegments geometry={edges} raycast={() => null}>
        <lineBasicMaterial color={C.wall} transparent opacity={0.45} />
      </lineSegments>
    </group>
  );
}

function OriginMarker() {
  return (
    <group position={[0, 0.006, 0]}>
      <Line points={[[0, 0, 0], [1, 0, 0]]} color="#d65a50" lineWidth={2} />
      <Line points={[[0, 0, 0], [0, 1, 0]]} color="#6cc070" lineWidth={2} />
      <Line points={[[0, 0, 0], [0, 0, 1]]} color="#5a8ad6" lineWidth={2} />
    </group>
  );
}
