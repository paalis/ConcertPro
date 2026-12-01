import { useMemo } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useT } from '../i18n';
import { fmt } from '../i18n/format';
import type { KindOf, Vec3 } from '../model/schema';
import { buildSources, totalLevelAt } from '../acoustics/sources';
import { arrivalTable } from '../acoustics/delay';
import { speedOfSound } from '../acoustics/core';
import { viridisCss } from '../acoustics/colormap';
import { useProject } from '../store/project';
import { useLibrary, useResolveModel } from '../store/library';
import { heatmapRange, useResults } from '../store/results';
import { Checkbox, NumberField, Section, Segmented, Select } from './controls';

export function Disclaimer() {
  const t = useT();
  return (
    <div className="mx-3 my-2.5 flex gap-2 rounded-[3px] border border-warn/30 bg-warn/5 px-2.5 py-2 text-[11.5px] leading-snug text-[#e9d595]">
      <AlertTriangle size={14} className="mt-px shrink-0" />
      <span>{t.disclaimer}</span>
    </div>
  );
}

function devClass(d: number): string {
  const a = Math.abs(d);
  return a <= 3 ? 'text-ok' : a <= 6 ? 'text-warn' : 'text-bad';
}

export function ResultsPanel() {
  const t = useT();
  const p = useProject((s) => s.project);
  const zones = useResults((s) => s.zones);
  const computing = useResults((s) => s.computing);
  if (!p) return null;
  const st = useProject.getState;
  const range = heatmapRange(zones, p.settings.heatmapRange);
  const zoneObjs = p.objects.filter((o): o is KindOf<'audience'> => o.kind === 'audience' && o.visible);

  return (
    <div className="pb-6">
      <Disclaimer />
      <Section title={t.results.sources}>
        <Segmented
          value={p.settings.sourceFilter}
          onChange={(v) => st().updateSettings({ sourceFilter: v })}
          options={(['all', 'fullrange', 'sub'] as const).map((f) => ({ value: f, label: t.results.filter[f] }))}
        />
      </Section>

      <Section title={t.results.legend} right={computing ? <span className="text-[11px] text-mute">{t.results.computing}</span> : null}>
        <div className="h-3 rounded-[2px]" style={{ background: `linear-gradient(90deg, ${Array.from({ length: 9 }, (_, i) => viridisCss(i / 8)).join(',')})` }} />
        <div className="flex justify-between text-[11px] text-dim tabular-nums">
          <span>{fmt(range.min, 0)}</span>
          <span>{fmt((range.min + range.max) / 2, 0)}</span>
          <span>{fmt(range.max, 0)} dB</span>
        </div>
        <div className="flex items-center gap-2">
          <Checkbox checked={p.settings.heatmapRange.auto} label={t.results.auto} onChange={(v) => st().updateSettings({ heatmapRange: { ...p.settings.heatmapRange, auto: v, min: range.min, max: range.max } })} />
          {!p.settings.heatmapRange.auto && (
            <div className="grid flex-1 grid-cols-2 gap-1">
              <NumberField prefix={t.results.rangeMin} value={p.settings.heatmapRange.min} step={1} decimals={0} onChange={(v) => st().updateSettings({ heatmapRange: { ...p.settings.heatmapRange, min: v } })} />
              <NumberField prefix={t.results.rangeMax} value={p.settings.heatmapRange.max} step={1} decimals={0} onChange={(v) => st().updateSettings({ heatmapRange: { ...p.settings.heatmapRange, max: v } })} />
            </div>
          )}
        </div>
      </Section>

      <Section title={t.results.zones}>
        {zoneObjs.length === 0 ? (
          <p className="text-[11.5px] text-mute">{t.results.noZones}</p>
        ) : (
          zoneObjs.map((z) => {
            const r = zones[z.id];
            const s = r?.stats;
            return (
              <div key={z.id} className="rounded-[3px] border border-line bg-bg">
                <button className="flex w-full items-center justify-between px-2 py-1.5 text-left text-[12px] font-medium hover:text-accent" onClick={() => st().select([z.id])}>
                  <span className="truncate">{z.name}</span>
                  <span className="text-[11px] text-mute tabular-nums">
                    {t.results.target} {fmt(z.targetSpl, 0)} dB
                  </span>
                </button>
                {!s ? (
                  <p className="px-2 pb-2 text-[11px] text-mute">{t.results.noSources}</p>
                ) : (
                  <div className="grid grid-cols-4 gap-px border-t border-line bg-line text-center tabular-nums">
                    <Stat label={t.results.min} value={fmt(s.min, 1)} />
                    <Stat label={t.results.mean} value={fmt(s.mean, 1)} strong />
                    <Stat label={t.results.max} value={fmt(s.max, 1)} />
                    <Stat label={t.results.spread} value={`±${fmt(s.spread, 1)}`} />
                    <Stat label={t.results.deviation} value={fmt(s.deviation, 1, { sign: true })} className={devClass(s.deviation)} />
                    <Stat label={t.results.within} value={`${fmt(s.withinTarget * 100, 0)} %`} />
                    <Stat label={`${r.nx}×${r.nz}`} value={`${fmt(p.settings.heatmapResolution, 1)} m`} />
                    <Stat label={t.results.db} value="SPL" />
                  </div>
                )}
              </div>
            );
          })
        )}
      </Section>

      <DelaySection />
    </div>
  );
}

function Stat({ label, value, strong, className = '' }: { label: string; value: string; strong?: boolean; className?: string }) {
  return (
    <div className="bg-bg px-1 py-1">
      <div className="text-[10px] text-mute">{label}</div>
      <div className={`text-[12px] ${strong ? 'font-semibold text-fg' : 'text-dim'} ${className}`}>{value}</div>
    </div>
  );
}

function DelaySection() {
  const t = useT();
  const p = useProject((s) => s.project)!;
  const resolve = useResolveModel();
  useLibrary((s) => s.userModels);
  const listeners = p.objects.filter((o): o is KindOf<'listener'> => o.kind === 'listener');
  const listener = listeners.find((l) => l.id === p.selectedListenerId) ?? null;

  const data = useMemo(() => {
    if (!listener) return null;
    const ear: Vec3 = [listener.position[0], listener.position[1] + listener.earHeight, listener.position[2]];
    const all = buildSources(p.objects, resolve, 'all');
    const filtered = buildSources(p.objects, resolve, p.settings.sourceFilter);
    return {
      rows: arrivalTable(all, ear, speedOfSound(p.environment.temperatureC), p.settings.haasOffsetMs),
      total: totalLevelAt(filtered, ear),
    };
  }, [listener, p.objects, p.settings.sourceFilter, p.environment.temperatureC, p.settings.haasOffsetMs, resolve]);

  const applyAll = () => {
    if (!data) return;
    const sugg = new Map(data.rows.filter((r) => r.suggestedDelayMs !== null).map((r) => [r.objectId, Math.round(r.suggestedDelayMs! * 100) / 100]));
    useProject.getState().edit((d) => {
      for (const o of d.objects) if ((o.kind === 'speaker' || o.kind === 'array') && sugg.has(o.id)) o.delayMs = sugg.get(o.id)!;
    });
  };

  return (
    <Section title={t.results.delayTable}>
      {listeners.length === 0 ? (
        <p className="text-[11.5px] text-mute">{t.results.noListener}</p>
      ) : (
        <>
          <div className="grid grid-cols-[104px_1fr] items-center gap-2">
            <span className="label">{t.results.listener}</span>
            <Select
              value={listener?.id ?? ''}
              onChange={(id) => useProject.getState().edit((d) => void (d.selectedListenerId = id || null))}
              options={[...(listener ? [] : [{ value: '', label: '–' }]), ...listeners.map((l) => ({ value: l.id, label: l.name }))]}
            />
          </div>
          {data && (
            <>
              <div className="flex items-baseline justify-between rounded-[3px] bg-bg px-2 py-1.5">
                <span className="text-[11px] text-dim">{t.results.atListener}</span>
                <span className="text-[15px] font-semibold tabular-nums">{fmt(data.total, 1)} dB</span>
              </div>
              {data.rows.length === 0 ? (
                <p className="text-[11.5px] text-mute">{t.results.noSources}</p>
              ) : (
                <div className="-mx-1 overflow-x-auto">
                  <table className="w-full text-[11.5px] tabular-nums">
                    <thead>
                      <tr className="text-left text-[10px] text-mute">
                        <th className="px-1 py-1 font-medium">{t.results.source}</th>
                        <th className="px-1 py-1 text-right font-medium">{t.results.distance}</th>
                        <th className="px-1 py-1 text-right font-medium">{t.results.arrival}</th>
                        <th className="px-1 py-1 text-right font-medium">{t.results.level}</th>
                        <th className="px-1 py-1 text-right font-medium">{t.results.suggested}</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {data.rows.map((r) => (
                        <tr key={r.objectId} className="border-t border-line">
                          <td className="max-w-[86px] truncate px-1 py-1" title={`${r.name} – ${t.roles[r.role]}`}>
                            {r.name}
                          </td>
                          <td className="px-1 py-1 text-right text-dim">{fmt(r.distance, 1)}</td>
                          <td className="px-1 py-1 text-right">{fmt(r.arrivalMs, 1)}</td>
                          <td className="px-1 py-1 text-right text-dim">{fmt(r.level, 0)}</td>
                          <td className="px-1 py-1 text-right text-accent">{r.suggestedDelayMs === null ? '' : fmt(r.suggestedDelayMs, 1)}</td>
                          <td className="py-1 pl-1">
                            {r.suggestedDelayMs !== null && Math.abs(r.suggestedDelayMs - r.currentDelayMs) > 0.05 && (
                              <button
                                className="btn h-5 px-1.5 text-[10.5px]"
                                onClick={() => useProject.getState().updateObject(r.objectId, (d) => void ((d as KindOf<'speaker'>).delayMs = Math.round(r.suggestedDelayMs! * 100) / 100))}
                              >
                                {t.results.apply}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="mt-1 px-1 text-[10px] text-mute">
                    {t.results.distance} {t.results.m} · {t.results.arrival}/{t.results.suggested} {t.results.ms} · {t.results.level} {t.results.db}
                  </div>
                </div>
              )}
              {data.rows.some((r) => r.suggestedDelayMs !== null) && (
                <button className="btn" onClick={applyAll}>
                  {t.results.applyAll}
                </button>
              )}
              <p className="text-[11px] leading-relaxed text-mute">{t.results.suggestionHint}</p>
            </>
          )}
        </>
      )}
    </Section>
  );
}
