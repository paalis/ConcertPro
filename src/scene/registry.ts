import type { Object3D } from 'three';

/** Live three.js objects by scene-object id (used by the gizmo and camera framing). */
export const objectRegistry = new Map<string, Object3D>();

/** Timestamp of the last gizmo interaction; clicks shortly after are not "missed" clicks. */
export const gizmoState = { lastActive: 0, dragging: false };
