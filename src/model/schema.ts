import { z } from 'zod';

export const SCHEMA_VERSION = 2;

const num = z.number().finite();
export const Vec3Schema = z.tuple([num, num, num]);
export type Vec3 = z.infer<typeof Vec3Schema>;

export const RotationSchema = z.object({
  yaw: num.default(0),
  tilt: num.default(0),
  roll: num.default(0),
});
export type Rotation = z.infer<typeof RotationSchema>;

// ---------- Room ----------
export const RoomSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('indoor'),
    width: num.positive(),
    depth: num.positive(),
    height: num.positive(),
    /** Distance from back wall to the stage edge (origin). */
    behindStage: num.min(0),
  }),
  z.object({
    type: z.literal('outdoor'),
    width: num.positive(),
    depth: num.positive(),
    behindStage: num.min(0),
  }),
]);
export type Room = z.infer<typeof RoomSchema>;
export type RoomType = Room['type'];

// ---------- Speaker models ----------
export const SPEAKER_CATEGORIES = [
  'top',
  'sub',
  'monitor',
  'sidefill',
  'frontfill',
  'delay',
  'lineArrayModule',
] as const;
export type SpeakerCategory = (typeof SPEAKER_CATEGORIES)[number];

export const DIRECTIVITY_TYPES = ['wide', 'omni', 'cardioid'] as const;
export type Directivity = (typeof DIRECTIVITY_TYPES)[number];

export const SpeakerModelSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  manufacturer: z.string().default(''),
  category: z.enum(SPEAKER_CATEGORIES),
  shape: z.enum(['box', 'trapezoid']).default('box'),
  width: num.positive(),
  height: num.positive(),
  depth: num.positive(),
  weightKg: num.min(0),
  coverageH: num.min(1).max(360),
  coverageV: num.min(1).max(360),
  spl1m: num,
  directivity: z.enum(DIRECTIVITY_TYPES),
  notes: z.string().default(''),
  builtin: z.boolean().default(false),
  /**
   * Optional 3D model (GLB/glTF binary) used for display only. `src` is a URL
   * ("/models/meshes/x.glb", "https://…") or "asset:<sha256>" for a file stored
   * locally in IndexedDB. The mesh is fitted to width × height × depth with its
   * front towards +Z; `rotationY` (deg) corrects files that face another way.
   */
  mesh: z.object({ src: z.string().min(1), rotationY: z.number().default(0) }).optional(),
  /**
   * Elevation (deg) of the acoustic axis relative to the cabinet's own forward
   * direction – e.g. ~40° for a wedge monitor whose cabinet sits flat on the floor.
   * The object's tilt rotates the cabinet; aiming adds this offset. Default 0.
   */
  axisTilt: num.min(-90).max(90).optional(),
});
export type SpeakerModel = z.infer<typeof SpeakerModelSchema>;

export const SPEAKER_ROLES = ['main', 'sub', 'fill', 'delay', 'monitor'] as const;
export type SpeakerRole = (typeof SPEAKER_ROLES)[number];

// ---------- Scene objects ----------
const base = {
  id: z.string().min(1),
  name: z.string(),
  position: Vec3Schema,
  rotation: RotationSchema,
  groupId: z.string().nullable().default(null),
  locked: z.boolean().default(false),
  visible: z.boolean().default(true),
};

const audio = {
  modelId: z.string().min(1),
  gain: num.default(0),
  delayMs: num.min(0).default(0),
  role: z.enum(SPEAKER_ROLES),
  muted: z.boolean().default(false),
};

export const SpeakerObjectSchema = z.object({ ...base, kind: z.literal('speaker'), ...audio });
export const ArrayObjectSchema = z.object({
  ...base,
  kind: z.literal('array'),
  ...audio,
  count: z.number().int().min(1).max(32),
  /** Splay angle (deg) between module i and i+1; length = count - 1. */
  splays: z.array(num.min(0).max(20)),
  mode: z.enum(['flown', 'ground']),
});
export const PlatformObjectSchema = z.object({
  ...base,
  kind: z.literal('platform'),
  variant: z.enum(['stage', 'riser']),
  width: num.positive(),
  depth: num.positive(),
  height: num.min(0.01),
});
export const TrussObjectSchema = z.object({
  ...base,
  kind: z.literal('truss'),
  length: num.positive(),
  section: num.positive(),
});
export const RigPointObjectSchema = z.object({ ...base, kind: z.literal('rigpoint') });
export const StandObjectSchema = z.object({ ...base, kind: z.literal('stand'), height: num.positive() });
export const FohObjectSchema = z.object({
  ...base,
  kind: z.literal('foh'),
  width: num.positive(),
  depth: num.positive(),
  height: num.positive(),
});
export const StageboxObjectSchema = z.object({ ...base, kind: z.literal('stagebox') });
export const AudienceObjectSchema = z.object({
  ...base,
  kind: z.literal('audience'),
  width: num.positive(),
  depth: num.positive(),
  listenerHeight: num.min(0),
  targetSpl: num,
});
export const ListenerObjectSchema = z.object({ ...base, kind: z.literal('listener'), earHeight: num.min(0) });

export const SceneObjectSchema = z.discriminatedUnion('kind', [
  SpeakerObjectSchema,
  ArrayObjectSchema,
  PlatformObjectSchema,
  TrussObjectSchema,
  RigPointObjectSchema,
  StandObjectSchema,
  FohObjectSchema,
  StageboxObjectSchema,
  AudienceObjectSchema,
  ListenerObjectSchema,
]);
export type SceneObject = z.infer<typeof SceneObjectSchema>;
export type ObjectKind = SceneObject['kind'];
export type SpeakerObject = z.infer<typeof SpeakerObjectSchema>;
export type ArrayObject = z.infer<typeof ArrayObjectSchema>;
export type PlatformObject = z.infer<typeof PlatformObjectSchema>;
export type TrussObject = z.infer<typeof TrussObjectSchema>;
export type AudienceObject = z.infer<typeof AudienceObjectSchema>;
export type ListenerObject = z.infer<typeof ListenerObjectSchema>;
export type FohObject = z.infer<typeof FohObjectSchema>;
export type StandObject = z.infer<typeof StandObjectSchema>;
export type AudioObject = SpeakerObject | ArrayObject;
export type KindOf<K extends ObjectKind> = Extract<SceneObject, { kind: K }>;

export const SOURCE_FILTERS = ['all', 'fullrange', 'sub'] as const;
export type SourceFilter = (typeof SOURCE_FILTERS)[number];

export const SettingsSchema = z.object({
  snapTranslate: num.min(0).default(0.1),
  snapRotate: num.min(0).default(1),
  snapEnabled: z.boolean().default(true),
  gridVisible: z.boolean().default(true),
  coneMode: z.enum(['off', 'selected', 'all']).default('selected'),
  coneLength: num.positive().default(15),
  heatmapVisible: z.boolean().default(true),
  heatmapResolution: num.min(0.1).max(5).default(0.5),
  heatmapRange: z
    .object({ auto: z.boolean(), min: num, max: num })
    .default({ auto: true, min: 80, max: 110 }),
  haasOffsetMs: num.min(0).default(0),
  sourceFilter: z.enum(SOURCE_FILTERS).default('all'),
});
export type Settings = z.infer<typeof SettingsSchema>;

export const ProjectSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  id: z.string().min(1),
  name: z.string(),
  location: z.string().default(''),
  date: z.string().default(''),
  notes: z.string().default(''),
  createdAt: z.string(),
  updatedAt: z.string(),
  room: RoomSchema,
  environment: z.object({ temperatureC: num.min(-40).max(60).default(20) }),
  settings: SettingsSchema,
  models: z.array(SpeakerModelSchema).default([]),
  groups: z.array(z.object({ id: z.string(), name: z.string() })).default([]),
  objects: z.array(SceneObjectSchema),
  selectedListenerId: z.string().nullable().default(null),
});
export type Project = z.infer<typeof ProjectSchema>;

export const ModelLibraryFileSchema = z.object({
  type: z.literal('concertpro-models'),
  version: z.literal(1),
  models: z.array(SpeakerModelSchema),
});
