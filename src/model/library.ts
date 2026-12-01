import type { SpeakerCategory, SpeakerModel, SpeakerRole } from './schema';

/**
 * Built-in GENERIC models. These are deliberately not tied to any manufacturer.
 * The numbers are round, typical values for a class of product and exist so the
 * tool is usable out of the box. Users enter their own real models.
 */
function g(m: Omit<SpeakerModel, 'manufacturer' | 'notes' | 'builtin'>): SpeakerModel {
  return { ...m, manufacturer: '', notes: '', builtin: true };
}

export const BUILTIN_MODELS: readonly SpeakerModel[] = [
  g({ id: 'gen-top-12', name: 'Generisk topp 12"', category: 'top', shape: 'trapezoid', width: 0.37, height: 0.6, depth: 0.38, weightKg: 24, coverageH: 90, coverageV: 50, spl1m: 131, directivity: 'wide' }),
  g({ id: 'gen-top-15', name: 'Generisk topp 15"', category: 'top', shape: 'trapezoid', width: 0.45, height: 0.72, depth: 0.45, weightKg: 34, coverageH: 90, coverageV: 40, spl1m: 135, directivity: 'wide' }),
  g({ id: 'gen-sub-18', name: 'Generisk sub 18"', category: 'sub', shape: 'box', width: 0.6, height: 0.55, depth: 0.75, weightKg: 60, coverageH: 360, coverageV: 360, spl1m: 135, directivity: 'omni' }),
  g({ id: 'gen-sub-218-card', name: 'Generisk sub 2×18" kardioide', category: 'sub', shape: 'box', width: 0.62, height: 0.6, depth: 1.1, weightKg: 95, coverageH: 360, coverageV: 360, spl1m: 138, directivity: 'cardioid' }),
  g({ id: 'gen-mon-12', name: 'Generisk wedge 12"', category: 'monitor', shape: 'box', width: 0.55, height: 0.35, depth: 0.45, weightKg: 20, coverageH: 60, coverageV: 60, spl1m: 130, directivity: 'wide' }),
  g({ id: 'gen-side-15', name: 'Generisk sidefill 15"', category: 'sidefill', shape: 'trapezoid', width: 0.45, height: 0.72, depth: 0.45, weightKg: 34, coverageH: 70, coverageV: 40, spl1m: 135, directivity: 'wide' }),
  g({ id: 'gen-ff-5', name: 'Generisk front-fill 5"', category: 'frontfill', shape: 'box', width: 0.18, height: 0.28, depth: 0.2, weightKg: 6, coverageH: 100, coverageV: 60, spl1m: 118, directivity: 'wide' }),
  g({ id: 'gen-ff-8', name: 'Generisk front-fill 8"', category: 'frontfill', shape: 'box', width: 0.26, height: 0.4, depth: 0.25, weightKg: 11, coverageH: 90, coverageV: 60, spl1m: 125, directivity: 'wide' }),
  g({ id: 'gen-delay-12', name: 'Generisk delay 12"', category: 'delay', shape: 'trapezoid', width: 0.37, height: 0.6, depth: 0.38, weightKg: 24, coverageH: 70, coverageV: 40, spl1m: 132, directivity: 'wide' }),
  g({ id: 'gen-la-10', name: 'Generisk line array-modul 2×10"', category: 'lineArrayModule', shape: 'box', width: 0.7, height: 0.27, depth: 0.45, weightKg: 32, coverageH: 110, coverageV: 10, spl1m: 137, directivity: 'wide' }),
  g({ id: 'gen-la-8', name: 'Generisk line array-modul 2×8"', category: 'lineArrayModule', shape: 'box', width: 0.56, height: 0.22, depth: 0.38, weightKg: 21, coverageH: 100, coverageV: 12, spl1m: 133, directivity: 'wide' }),
];

const builtinById = new Map(BUILTIN_MODELS.map((m) => [m.id, m]));

export function getBuiltinModel(id: string): SpeakerModel | undefined {
  return builtinById.get(id);
}

export function defaultRoleFor(category: SpeakerCategory): SpeakerRole {
  switch (category) {
    case 'top':
    case 'lineArrayModule':
      return 'main';
    case 'sub':
      return 'sub';
    case 'monitor':
    case 'sidefill':
      return 'monitor';
    case 'frontfill':
      return 'fill';
    case 'delay':
      return 'delay';
  }
}

/** Resolve a model by id: built-in → project → user library. */
export function resolveModel(
  id: string,
  projectModels: readonly SpeakerModel[],
  userModels: readonly SpeakerModel[] = [],
): SpeakerModel | undefined {
  return builtinById.get(id) ?? projectModels.find((m) => m.id === id) ?? userModels.find((m) => m.id === id);
}
