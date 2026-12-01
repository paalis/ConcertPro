import { newId } from './ids';
import { defaultRoleFor } from './library';
import {
  SCHEMA_VERSION,
  SettingsSchema,
  type ArrayObject,
  type KindOf,
  type ObjectKind,
  type Project,
  type Room,
  type RoomType,
  type SceneObject,
  type SpeakerModel,
  type SpeakerObject,
  type Vec3,
} from './schema';

export function defaultRoom(type: RoomType): Room {
  return type === 'indoor'
    ? { type: 'indoor', width: 30, depth: 40, height: 12, behindStage: 10 }
    : { type: 'outdoor', width: 80, depth: 80, behindStage: 15 };
}

export function createProject(roomType: RoomType, name: string): Project {
  const now = new Date().toISOString();
  return {
    schemaVersion: SCHEMA_VERSION,
    id: newId('p'),
    name,
    location: '',
    date: now.slice(0, 10),
    notes: '',
    createdAt: now,
    updatedAt: now,
    room: defaultRoom(roomType),
    environment: { temperatureC: 20 },
    settings: SettingsSchema.parse({}),
    models: [],
    groups: [],
    objects: [],
    selectedListenerId: null,
  };
}

const baseFields = (name: string, position: Vec3) => ({
  id: newId(),
  name,
  position,
  rotation: { yaw: 0, tilt: 0, roll: 0 },
  groupId: null,
  locked: false,
  visible: true,
});

export function createSpeaker(model: SpeakerModel, name: string, position: Vec3 = [0, 0, 0]): SpeakerObject {
  return {
    ...baseFields(name, position),
    kind: 'speaker',
    modelId: model.id,
    gain: 0,
    delayMs: 0,
    role: defaultRoleFor(model.category),
    muted: false,
  };
}

export function createArray(
  model: SpeakerModel,
  name: string,
  position: Vec3 = [0, 8, 0],
  count = 8,
  mode: ArrayObject['mode'] = 'flown',
): ArrayObject {
  // Default J-shape: small splays on top, larger at the bottom.
  const splays = Array.from({ length: count - 1 }, (_, i) =>
    Math.min(10, Math.round((1 + (i * i * 8) / Math.max(1, (count - 2) ** 2)) * 2) / 2),
  );
  return {
    ...baseFields(name, position),
    kind: 'array',
    modelId: model.id,
    gain: 0,
    delayMs: 0,
    role: defaultRoleFor(model.category),
    muted: false,
    count,
    splays,
    mode,
  };
}

/** Default factory for non-audio objects. */
export function createObject<K extends Exclude<ObjectKind, 'speaker' | 'array'>>(
  kind: K,
  name: string,
  position: Vec3 = [0, 0, 0],
): KindOf<K> {
  const b = baseFields(name, position);
  let o: SceneObject;
  switch (kind) {
    case 'platform':
      o = { ...b, kind: 'platform', variant: 'stage', width: 12, depth: 8, height: 1.2 };
      break;
    case 'truss':
      o = { ...b, kind: 'truss', length: 12, section: 0.3 };
      break;
    case 'rigpoint':
      o = { ...b, kind: 'rigpoint' };
      break;
    case 'stand':
      o = { ...b, kind: 'stand', height: 2 };
      break;
    case 'foh':
      o = { ...b, kind: 'foh', width: 3, depth: 2, height: 0.9 };
      break;
    case 'stagebox':
      o = { ...b, kind: 'stagebox' };
      break;
    case 'audience':
      o = { ...b, kind: 'audience', width: 20, depth: 20, listenerHeight: 1.6, targetSpl: 100 };
      break;
    case 'listener':
      o = { ...b, kind: 'listener', earHeight: 1.6 };
      break;
    default: {
      const never: never = kind as never;
      throw new Error(`unknown kind ${String(never)}`);
    }
  }
  return o as KindOf<K>;
}
