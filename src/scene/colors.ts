import type { SpeakerRole } from '../model/schema';

export const C = {
  bg: '#0b0d10',
  ground: '#151920',
  gridCell: '#1b2028',
  gridSection: '#2a313c',
  wall: '#7d8796',
  accent: '#f0a93a',
  selected: '#ffbe55',
  hover: '#c9d2de',
  cabinet: '#2b3038',
  cabinetEdge: '#4a525e',
  grille: '#14171b',
  stage: '#3d372f',
  riser: '#4a4135',
  truss: '#a9b1bb',
  foh: '#283040',
  audience: '#3f6fa8',
  listener: '#e6e9ee',
  centerline: '#3a4350',
} as const;

/** Role colour (front strip + cones). Kept muted so the accent stays the accent. */
export const ROLE_COLORS: Record<SpeakerRole, string> = {
  main: '#f0a93a',
  sub: '#b57cf0',
  fill: '#56c2b8',
  delay: '#6aa5f0',
  monitor: '#d88a6a',
};
