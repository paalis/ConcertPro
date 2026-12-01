import { strings } from '../i18n';
import { mirrorObject } from '../geometry/mirror';
import { newId } from './ids';
import { createArray, createObject, createProject, createSpeaker } from './factories';
import { getBuiltinModel } from './library';
import type { Project, SceneObject } from './schema';

/**
 * Small outdoor festival stage: L/R flown line arrays, ground subs, front-fill,
 * one audience zone and two listening positions. Built only from generic models.
 */
export function createExampleProject(): Project {
  const t = strings();
  const p = createProject('outdoor', t.start.exampleName);
  p.room = { type: 'outdoor', width: 70, depth: 60, behindStage: 15 };
  p.location = 'Utescene';
  p.notes = 'Eksempelprosjekt med generiske modeller.';
  p.settings.coneMode = 'selected';

  const la = getBuiltinModel('gen-la-10')!;
  const sub = getBuiltinModel('gen-sub-18')!;
  const ff = getBuiltinModel('gen-ff-5')!;

  const objs: SceneObject[] = [];
  const stage = createObject('platform', 'Scene', [0, 0, -4]);
  objs.push(stage);

  const rpL = createObject('rigpoint', 'Hengepunkt L', [-7.5, 8.5, 0.3]);
  objs.push(rpL, mirrorObject({ ...rpL, id: newId() }));

  const arrL = createArray(la, 'Hoved L', [-7.5, 8.5, 0.3], 8, 'flown');
  arrL.splays = [1, 1, 2, 3, 4, 6, 8];
  arrL.rotation = { yaw: 6, tilt: -9, roll: 0 };
  arrL.gain = -15;
  objs.push(arrL, mirrorObject({ ...arrL, id: newId() }));

  const subX = [6.3, 5.65];
  for (const x of subX) {
    const s = createSpeaker(sub, `Sub L${subX.indexOf(x) + 1}`, [-x, sub.height / 2, 0.45]);
    s.gain = -19;
    objs.push(s, mirrorObject({ ...s, id: newId() }));
  }

  const ffX = [4.5, 1.5];
  ffX.forEach((x, i) => {
    const f = createSpeaker(ff, `Front-fill L${i + 1}`, [-x, 1.2 + ff.height / 2, -0.15]);
    f.rotation = { yaw: i === 0 ? 12 : 4, tilt: -4, roll: 0 };
    f.gain = -14;
    objs.push(f, mirrorObject({ ...f, id: newId() }));
  });

  const zone = createObject('audience', 'Publikum', [0, 0, 17.5]);
  zone.width = 30;
  zone.depth = 29;
  zone.targetSpl = 100;
  objs.push(zone);

  const foh = createObject('foh', 'FOH', [0, 0, 24]);
  objs.push(foh);
  const lFoh = createObject('listener', 'Lytter FOH', [0, 0, 22.5]);
  const lFront = createObject('listener', 'Lytter front', [2, 0, 4]);
  objs.push(lFoh, lFront);
  objs.push(createObject('stagebox', 'Stagebox', [4, 1.2, -6]));

  p.objects = objs;
  p.selectedListenerId = lFront.id;
  return p;
}
