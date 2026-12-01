import { strings } from '../i18n';
import { fmt } from '../i18n/format';
import type { Project } from '../model/schema';
import type { ModelResolver } from '../acoustics/sources';
import { arrayRows, equipmentList, otherItems } from './reportData';

/** Plain-text packing list (for clipboard / messages). */
export function equipmentText(p: Project, resolve: ModelResolver): string {
  const t = strings();
  const eq = equipmentList(p, resolve);
  const lines = [t.equipment.textTitle(p.name), ''];
  for (const r of eq.rows) {
    const name = r.model ? `${r.model.manufacturer ? `${r.model.manufacturer} ` : ''}${r.model.name}` : r.modelId;
    lines.push(`${r.qty} × ${name}  (${fmt(r.totalWeight, 1)} kg)`);
  }
  lines.push(`${t.equipment.total}: ${eq.totalQty} ${t.equipment.speakers.toLowerCase()}, ${fmt(eq.totalWeight, 1)} kg`);
  const arrays = arrayRows(p, resolve);
  if (arrays.length) {
    lines.push('', `${t.equipment.arrays}:`);
    for (const a of arrays) lines.push(`- ${a.name}: ${t.equipment.arrayLine(a.count, a.model, a.mode === 'flown' ? t.props.flown : t.props.ground)}`);
  }
  const others = otherItems(p).filter((o) => o.kind !== 'audience' && o.kind !== 'listener');
  if (others.length) {
    lines.push('', `${t.equipment.other}:`);
    for (const o of others) lines.push(`- ${o.names.length} × ${t.kinds[o.kind]}`);
  }
  return lines.join('\n');
}

