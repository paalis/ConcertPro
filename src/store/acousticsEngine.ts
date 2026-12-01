import { useEffect } from 'react';
import type { Project } from '../model/schema';
import { buildSources } from '../acoustics/sources';
import { computeZone, type ZoneInput } from '../acoustics/zones';
import type { WorkerRequest, WorkerResponse } from '../acoustics/worker';
import { resolveModelNow, useLibrary } from './library';
import { useProject } from './project';
import { useResults } from './results';

function inputsFor(p: Project): Omit<WorkerRequest, 'id'> {
  const sources = buildSources(p.objects, resolveModelNow, p.settings.sourceFilter);
  const zones: ZoneInput[] = p.objects
    .filter((o) => o.kind === 'audience' && o.visible)
    .map((o) => {
      const z = o as Extract<typeof o, { kind: 'audience' }>;
      return { id: z.id, position: z.position, rotation: z.rotation, width: z.width, depth: z.depth, listenerHeight: z.listenerHeight, targetSpl: z.targetSpl };
    });
  return { sources, zones, resolution: p.settings.heatmapResolution };
}

/**
 * Runs the heatmap computation off the main thread. Only the latest request
 * matters: while the worker is busy, newer inputs replace the pending one.
 */
export function useAcousticsEngine(enabled = true): void {
  useEffect(() => {
    if (!enabled) {
      useResults.getState().clear();
      return;
    }
    let worker: Worker | null = null;
    try {
      worker = new Worker(new URL('../acoustics/worker.ts', import.meta.url), { type: 'module' });
    } catch {
      worker = null;
    }
    let seq = 0;
    let busy = false;
    let pending: Omit<WorkerRequest, 'id'> | null = null;
    let lastKey = '';
    let timer: ReturnType<typeof setTimeout> | undefined;

    const send = (req: Omit<WorkerRequest, 'id'>) => {
      if (!worker) {
        const t0 = performance.now();
        const results = req.zones.map((z) => computeZone(z, req.sources, req.resolution));
        useResults.getState().setResults(results, performance.now() - t0);
        return;
      }
      busy = true;
      useResults.getState().setComputing(true);
      worker.postMessage({ ...req, id: ++seq } satisfies WorkerRequest);
    };

    if (worker) {
      worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
        busy = false;
        if (pending) {
          const next = pending;
          pending = null;
          send(next);
          return;
        }
        if (e.data.id === seq) useResults.getState().setResults(e.data.results, e.data.ms);
      };
    }

    const schedule = () => {
      const p = useProject.getState().project;
      if (!p) {
        lastKey = '';
        useResults.getState().clear();
        return;
      }
      const req = inputsFor(p);
      const key = JSON.stringify(req);
      if (key === lastKey) return;
      lastKey = key;
      if (req.zones.length === 0) {
        useResults.getState().setResults([], 0);
        return;
      }
      if (busy) pending = req;
      else send(req);
    };
    const debounced = () => {
      clearTimeout(timer);
      timer = setTimeout(schedule, 40);
    };

    schedule();
    const unsubP = useProject.subscribe((s, prev) => s.project !== prev.project && debounced());
    const unsubL = useLibrary.subscribe((s, prev) => s.userModels !== prev.userModels && debounced());
    return () => {
      unsubP();
      unsubL();
      clearTimeout(timer);
      worker?.terminate();
    };
  }, [enabled]);
}
