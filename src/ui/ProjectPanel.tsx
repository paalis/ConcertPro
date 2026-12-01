import { useT } from '../i18n';
import { fmt } from '../i18n/format';
import { speedOfSound } from '../acoustics/core';
import { useProject } from '../store/project';
import { useUi } from '../store/ui';
import type { Room } from '../model/schema';
import { Checkbox, NumberField, Row, Section, Segmented, TextField } from './controls';

export function ProjectPanel() {
  const t = useT();
  const p = useProject((s) => s.project);
  const advanced = useUi((s) => s.mode === 'advanced');
  if (!p) return null;
  const st = useProject.getState;
  const setRoom = (patch: Partial<{ width: number; depth: number; height: number; behindStage: number }>) =>
    st().setRoom({ ...p.room, ...patch } as Room);
  return (
    <div className="pb-6">
      <Section title={t.project.info}>
        <Row label={t.project.name}>
          <TextField value={p.name} onChange={(v) => st().edit((d) => void (d.name = v))} />
        </Row>
        <Row label={t.project.location}>
          <TextField value={p.location} onChange={(v) => st().edit((d) => void (d.location = v))} />
        </Row>
        <Row label={t.project.date}>
          <input type="date" className="field" value={p.date} onChange={(e) => st().edit((d) => void (d.date = e.target.value))} />
        </Row>
        <Row label={t.project.notes}>
          <TextField multiline value={p.notes} onChange={(v) => st().edit((d) => void (d.notes = v))} />
        </Row>
      </Section>

      <Section title={t.project.room}>
        <Segmented
          value={p.room.type}
          onChange={(type) => {
            if (type === p.room.type) return;
            st().setRoom(type === 'indoor' ? { type, width: Math.min(p.room.width, 60), depth: Math.min(p.room.depth, 80), height: 12, behindStage: Math.min(p.room.behindStage, 15) } : { type, width: p.room.width, depth: p.room.depth, behindStage: p.room.behindStage });
          }}
          options={[
            { value: 'indoor', label: t.start.indoor },
            { value: 'outdoor', label: t.start.outdoor },
          ]}
        />
        <Row label={t.project.width}>
          <NumberField value={p.room.width} min={2} step={1} decimals={1} onChange={(v) => setRoom({ width: v })} />
        </Row>
        <Row label={t.project.depth}>
          <NumberField value={p.room.depth} min={2} step={1} decimals={1} onChange={(v) => setRoom({ depth: v })} />
        </Row>
        {p.room.type === 'indoor' && (
          <Row label={t.project.height}>
            <NumberField value={p.room.height} min={2} step={0.5} decimals={1} onChange={(v) => setRoom({ height: v })} />
          </Row>
        )}
        <Row label={t.project.behindStage}>
          <NumberField value={p.room.behindStage} min={0} max={p.room.depth} step={1} decimals={1} onChange={(v) => setRoom({ behindStage: v })} />
        </Row>
        <p className="text-[11px] leading-relaxed text-mute">{t.project.roomHint}</p>
      </Section>

      {advanced && (
      <Section title={t.project.environment}>
        <Row label={t.project.temperature} hint={`${t.project.speedOfSound}: ${fmt(speedOfSound(p.environment.temperatureC), 1)} m/s`}>
          <NumberField value={p.environment.temperatureC} min={-40} max={60} step={1} decimals={1} onChange={(v) => st().edit((d) => void (d.environment.temperatureC = v))} />
        </Row>
      </Section>
      )}

      <Section title={t.project.editor}>
        <Checkbox checked={p.settings.snapEnabled} label={t.toolbar.snap} onChange={(v) => st().updateSettings({ snapEnabled: v })} />
        <Row label={t.project.snapTranslate}>
          <NumberField value={p.settings.snapTranslate} min={0} step={0.05} onChange={(v) => st().updateSettings({ snapTranslate: v })} />
        </Row>
        <Row label={t.project.snapRotate}>
          <NumberField value={p.settings.snapRotate} min={0} step={0.5} decimals={1} onChange={(v) => st().updateSettings({ snapRotate: v })} />
        </Row>
        {advanced && (
        <Row label={t.project.coneLength}>
          <NumberField value={p.settings.coneLength} min={1} step={1} decimals={0} onChange={(v) => st().updateSettings({ coneLength: v })} />
        </Row>
        )}
        <Checkbox checked={p.settings.gridVisible} label={t.toolbar.grid} onChange={(v) => st().updateSettings({ gridVisible: v })} />
      </Section>

      {advanced && (
      <Section title={t.project.acoustics}>
        <Row label={t.project.resolution}>
          <NumberField value={p.settings.heatmapResolution} min={0.1} max={5} step={0.1} onChange={(v) => st().updateSettings({ heatmapResolution: v })} />
        </Row>
        <Row label={t.project.haas} hint={t.project.haasHint}>
          <NumberField value={p.settings.haasOffsetMs} min={0} max={100} step={1} decimals={1} onChange={(v) => st().updateSettings({ haasOffsetMs: v })} />
        </Row>
      </Section>
      )}
    </div>
  );
}
