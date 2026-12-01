import { ProjectSchema, SCHEMA_VERSION, type Project } from './schema';

type Raw = Record<string, unknown>;

/**
 * Migration steps. steps[n] upgrades a raw object from version n to n+1.
 * v0 = pre-release files without schemaVersion (room had `kind` instead of `type`
 * and no settings object).
 */
const steps: Record<number, (raw: Raw) => Raw> = {
  0: (raw) => {
    const room = (raw.room ?? {}) as Raw;
    const migratedRoom: Raw = { ...room };
    if (migratedRoom.type === undefined && typeof room.kind === 'string') {
      migratedRoom.type = room.kind;
      delete migratedRoom.kind;
    }
    if (migratedRoom.type === undefined) migratedRoom.type = 'outdoor';
    if (migratedRoom.behindStage === undefined) migratedRoom.behindStage = 10;
    if (migratedRoom.width === undefined) migratedRoom.width = 60;
    if (migratedRoom.depth === undefined) migratedRoom.depth = 60;
    const now = new Date().toISOString();
    return {
      ...raw,
      schemaVersion: 1,
      room: migratedRoom,
      environment: raw.environment ?? { temperatureC: 20 },
      settings: raw.settings ?? {},
      objects: raw.objects ?? [],
      createdAt: raw.createdAt ?? now,
      updatedAt: raw.updatedAt ?? now,
    };
  },
  // v2: speaker models may carry an optional `mesh` (3D display model). No data changes.
  1: (raw) => ({ ...raw, schemaVersion: 2 }),
};

export class ProjectFileError extends Error {}

export function migrateProject(input: unknown): Project {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new ProjectFileError('not-an-object');
  }
  let raw = input as Raw;
  let version = typeof raw.schemaVersion === 'number' ? raw.schemaVersion : 0;
  if (version > SCHEMA_VERSION) throw new ProjectFileError('newer-version');
  while (version < SCHEMA_VERSION) {
    const step = steps[version];
    if (!step) throw new ProjectFileError(`no-migration-${version}`);
    raw = step(raw);
    version += 1;
  }
  const parsed = ProjectSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ProjectFileError(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
  }
  return parsed.data;
}
