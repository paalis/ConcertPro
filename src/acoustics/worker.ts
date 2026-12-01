/// <reference lib="webworker" />
import { computeZone, type ZoneInput, type ZoneResult } from './zones';
import type { Source } from './sources';

export interface WorkerRequest {
  id: number;
  sources: Source[];
  zones: ZoneInput[];
  resolution: number;
}

export interface WorkerResponse {
  id: number;
  results: ZoneResult[];
  ms: number;
}

self.onmessage = (e: MessageEvent<WorkerRequest>) => {
  const t0 = performance.now();
  const { id, sources, zones, resolution } = e.data;
  const results = zones.map((z) => computeZone(z, sources, resolution));
  const msg: WorkerResponse = { id, results, ms: performance.now() - t0 };
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(msg, results.map((r) => r.values.buffer));
};
