import { Anchor, Box, Ear, Fence, MoveVertical, Rows3, SlidersHorizontal, Speaker, Square, Users, type LucideIcon } from 'lucide-react';
import type { ObjectKind } from '../model/schema';

export const KIND_ICONS: Record<ObjectKind, LucideIcon> = {
  speaker: Speaker,
  array: Rows3,
  platform: Square,
  truss: Fence,
  rigpoint: Anchor,
  stand: MoveVertical,
  foh: SlidersHorizontal,
  stagebox: Box,
  audience: Users,
  listener: Ear,
};
