import type { ObjectKind, SceneObject, SpeakerModel, Vec3 } from '../model/schema';
import { createArray, createObject, createSpeaker } from '../model/factories';
import { strings } from '../i18n';
import { useProject } from '../store/project';
import { useUi } from '../store/ui';

type SimpleKind = Exclude<ObjectKind, 'speaker' | 'array'>;

function uniqueName(base: string): string {
  const names = new Set(useProject.getState().project?.objects.map((o) => o.name) ?? []);
  if (!names.has(base)) return base;
  for (let i = 2; ; i++) if (!names.has(`${base} ${i}`)) return `${base} ${i}`;
}

/** Create a scene element at a sensible default position, add it and select it. */
export function spawnObject(kind: SimpleKind, variant?: 'stage' | 'riser'): void {
  const t = strings().defaultNames;
  let o: SceneObject;
  switch (kind) {
    case 'platform': {
      const p = createObject('platform', uniqueName(variant === 'riser' ? t.riser : t.stage));
      if (variant === 'riser') Object.assign(p, { variant: 'riser', width: 2, depth: 2, height: 0.4, position: [0, 1.2, -3] as Vec3 });
      else p.position = [0, 0, -p.depth / 2];
      o = p;
      break;
    }
    case 'truss':
      o = createObject('truss', uniqueName(t.truss), [0, 7, -1]);
      break;
    case 'rigpoint':
      o = createObject('rigpoint', uniqueName(t.rigpoint), [0, 9, 0]);
      break;
    case 'stand':
      o = createObject('stand', uniqueName(t.stand), [-4, 0, 1]);
      break;
    case 'foh':
      o = createObject('foh', uniqueName(t.foh), [0, 0, 25]);
      break;
    case 'stagebox':
      o = createObject('stagebox', uniqueName(t.stagebox), [3, 1.2, -2]);
      break;
    case 'audience': {
      const a = createObject('audience', uniqueName(t.audience), [0, 0, 14]);
      o = a;
      break;
    }
    case 'listener':
      o = createObject('listener', uniqueName(t.listener), [0, 0, 20]);
      break;
  }
  useProject.getState().addObjects([o]);
  if (kind === 'listener' && !useProject.getState().project?.selectedListenerId) {
    useProject.getState().edit((d) => void (d.selectedListenerId = o.id));
  }
  useUi.getState().setRightTab('properties');
}

/** Add a speaker / array of a model. Embeds user models into the project. */
export function spawnSpeaker(model: SpeakerModel, as: 'speaker' | 'flown' | 'ground' = 'speaker'): void {
  const st = useProject.getState();
  st.embedModel(model);
  const t = strings();
  let o: SceneObject;
  if (as === 'speaker') {
    const y = model.category === 'sub' || model.category === 'monitor' ? model.height / 2 : model.category === 'frontfill' ? 1.2 + model.height / 2 : 2.5;
    const z = model.category === 'monitor' ? -2 : model.category === 'frontfill' ? -0.3 : 0;
    o = createSpeaker(model, uniqueName(model.name), [0, y, z]);
    // Box-shaped monitors are tilted up; wedge models (axisTilt) sit flat and aim via their axis.
    if (model.category === 'monitor') o.rotation = { yaw: 180, tilt: model.axisTilt ? 0 : 35, roll: 0 };
  } else if (as === 'flown') {
    o = createArray(model, uniqueName(t.defaultNames.array), [-8, 9, 0], 8, 'flown');
  } else {
    o = createArray(model, uniqueName(t.defaultNames.stack), [-8, 0, 0.5], 4, 'ground');
    if (o.kind === 'array') o.splays = o.splays.map(() => 2);
  }
  st.addObjects([o]);
  useUi.getState().setRightTab('properties');
}
