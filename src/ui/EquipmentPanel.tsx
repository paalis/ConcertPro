import { useMemo } from 'react';
import { ClipboardCopy } from 'lucide-react';
import { useT } from '../i18n';
import { fmt } from '../i18n/format';
import { arrayRows, equipmentList, otherItems } from '../export/reportData';
import { useProject } from '../store/project';
import { useResolveModel } from '../store/library';
import { useUi } from '../store/ui';
import { Section } from './controls';
import { equipmentText } from '../export/equipmentText';

export function EquipmentPanel() {
  const t = useT();
  const p = useProject((s) => s.project);
  const resolve = useResolveModel();
  const data = useMemo(() => (p ? { eq: equipmentList(p, resolve), arrays: arrayRows(p, resolve), others: otherItems(p).filter((o) => o.kind !== 'audience' && o.kind !== 'listener') } : null), [p, resolve]);
  if (!p || !data) return null;
  const { eq, arrays, others } = data;
  const copy = () => {
    void navigator.clipboard?.writeText(equipmentText(p, resolve)).then(() => useUi.getState().toast(t.equipment.copied));
  };
  return (
    <div className="pb-6">
      <Section
        title={t.equipment.speakers}
        right={
          eq.rows.length > 0 && (
            <button className="btn h-6 px-2 text-[11px]" onClick={copy}>
              <ClipboardCopy size={12} /> {t.equipment.copy}
            </button>
          )
        }
      >
        {eq.rows.length === 0 ? (
          <p className="text-[11.5px] text-mute">{t.equipment.none}</p>
        ) : (
          <table className="w-full text-[12px] tabular-nums">
            <thead>
              <tr className="text-left text-[10.5px] text-mute">
                <th className="py-1 font-medium">{t.equipment.model}</th>
                <th className="py-1 text-right font-medium">{t.equipment.qty}</th>
                <th className="py-1 text-right font-medium">{t.equipment.weight}</th>
              </tr>
            </thead>
            <tbody>
              {eq.rows.map((r) => (
                <tr key={r.modelId} className="border-t border-line">
                  <td className="py-1.5 pr-2">
                    <div className="truncate text-fg">{r.model?.name ?? t.equipment.unknownModel}</div>
                    <div className="truncate text-[11px] text-mute">
                      {r.model ? `${r.model.manufacturer ? `${r.model.manufacturer} · ` : ''}${t.categories[r.model.category]}` : r.modelId}
                    </div>
                  </td>
                  <td className="py-1.5 text-right text-[14px] font-semibold">{r.qty}</td>
                  <td className="py-1.5 pl-2 text-right text-dim">{fmt(r.totalWeight, 0)} kg</td>
                </tr>
              ))}
              <tr className="border-t border-line-strong font-semibold">
                <td className="py-1.5">{t.equipment.total}</td>
                <td className="py-1.5 text-right">{eq.totalQty}</td>
                <td className="py-1.5 pl-2 text-right">{fmt(eq.totalWeight, 0)} kg</td>
              </tr>
            </tbody>
          </table>
        )}
        {eq.rows.length > 0 && <p className="text-[11px] leading-relaxed text-mute">{t.equipment.weightNote}</p>}
      </Section>
      {arrays.length > 0 && (
        <Section title={t.equipment.arrays}>
          {arrays.map((a) => (
            <div key={a.name} className="text-[12px]">
              <div className="truncate">{a.name}</div>
              <div className="truncate text-[11.5px] text-dim tabular-nums">{t.equipment.arrayLine(a.count, a.model, a.mode === 'flown' ? t.props.flown : t.props.ground)}</div>
            </div>
          ))}
        </Section>
      )}
      {others.length > 0 && (
        <Section title={t.equipment.other}>
          {others.map((o) => (
            <div key={o.kind} className="flex justify-between gap-2 text-[12px]">
              <span>{t.kinds[o.kind]}</span>
              <span className="text-dim tabular-nums">{o.names.length}</span>
            </div>
          ))}
        </Section>
      )}
    </div>
  );
}
