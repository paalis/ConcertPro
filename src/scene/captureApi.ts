import type { Vec3 } from '../model/schema';

export type CaptureView = 'current' | 'perspective' | 'top' | 'side' | 'front';

export interface CaptureOptions {
  view: CaptureView;
  width: number;
  height: number;
  transparent?: boolean;
  /** Clear the selection while capturing (no outlines/gizmo). Default true. */
  clean?: boolean;
}

export interface CaptureResult {
  dataUrl: string;
  width: number;
  height: number;
  /** Project a world point into image pixel coordinates (null if behind the camera). */
  project: (p: Vec3) => [number, number] | null;
}

/** Set by <CaptureBridge/> inside the R3F canvas. */
export const captureApi: { capture: ((o: CaptureOptions) => Promise<CaptureResult>) | null } = { capture: null };
