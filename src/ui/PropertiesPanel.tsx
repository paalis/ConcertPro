import { Copy, Crosshair, FlipHorizontal2, Group, Trash2, Ungroup } from 'lucide-react';
import type { Draft } from 'immer';
import { useShallow } from 'zustand/react/shallow';
import { useT } from '../i18n';
import { fmt } from '../i18n/format';
import type { ArrayObject, KindOf, SceneObject, SpeakerModel, Vec3 } from '../model/schema';
import { SPEAKER_ROLES } from '../model/schema';
import { BUILTIN_MODELS } from '../model/library';
import { aimAt } from '../geometry/orientation';
import { layoutArray, normaliseSplays } from '../geometry/arrayLayout';
import { clean } from '../geometry/vec';
import { useProject } from '../store/project';
import { resolveModelNow, useLibrary, useResolveModel } from '../store/library';
import { useUi } from '../store/ui';
import { Checkbox, NumberField, Row, Section, Select, TextField } from './controls';
import { KIND_ICONS } from './icons';

const YAW_ONLY = new Set(['platform', 'foh', 'stagebox', 'rigpoint', 'stand', 'audience', 'listener', 'array']);

function useUpdate(id: string) {
  return (recipe: (o: Draft<SceneObject>) => void) => useProject.getState().updateObject(id, recipe);
}

export function PropertiesPanel() {
  const t = useT();
  const selection = useProject((s) => s.selection);
  const objects = useProject((s) => s.project?.objects);
  const selected = (objects ?? []).filter((o) => selection.includes(o.id));

  if (selected.length === 0)
    return (
      <div className="px-4 py-8 text-center">
        <div className="text-[12px] text-dim">{t.props.none}</div>
        <div className="mt-1 text-[11.5px] text-mute">{t.props.noneHint}</div>
      </div>
    );

  if (selected.length > 1) return <MultiProps objects={selected} />;
  return <SingleProps o={selected[0]!} />;
}

function Actions({ ids, grouped }: { ids: string[]; grouped: boolean }) {
  const t = useT();
  const st = useProject.getState;
  return (
    <div className="flex flex-wrap gap-1 border-b border-line px-3 py-2">
      <button className="btn" onClick={() => st().duplicate(ids)} title="Ctrl+D">
        <Copy size={13} /> {t.props.duplicate}
      </button>
      <button className="btn" onClick={() => st().mirror(ids, true)} title="M">
        <FlipHorizontal2 size={13} /> {t.props.mirrorCopy}
      </button>
      <button className="btn" onClick={() => st().mirror(ids, false)} title="Shift+M">
        {t.props.mirror}
      </button>
      {ids.length > 1 && !grouped && (
        <button className="btn" onClick={() => st().group(ids, t.props.newGroupName)} title="Ctrl+G">
          <Group size={13} /> {t.props.group}
        </button>
      )}
      {grouped && (
        <button className="btn" onClick={() => st().ungroup(ids)}>
          <Ungroup size={13} /> {t.props.ungroup}
        </button>
      )}
      <button className="btn ml-auto text-bad" onClick={() => st().removeObjects(ids)} title="Delete">
        <Trash2 size={13} /> {t.props.delete}
      </button>
    </div>
  );
}

function MultiProps({ objects }: { objects: SceneObject[] }) {
  const t = useT();
  const ids = objects.map((o) => o.id);
  const allLocked = objects.every((o) => o.locked);
  const allVisible = objects.every((o) => o.visible);
  const groupIds = new Set(objects.map((o) => o.groupId));
  const sameGroup = groupIds.size === 1 && !groupIds.has(null);
  return (
    <div>
      <div className="border-b border-line px-3 py-2.5 text-[13px] font-medium">{t.props.multi(objects.length)}</div>
      <Actions ids={ids} grouped={sameGroup} />
      <Section title={t.props.position}>
        <Row label={t.props.y}>
          <NumberField
            prefix="Y"
            value={objects[0]!.position[1]}
            min={0}
            onChange={(v) => useProject.getState().updateObjects(ids, (d) => void (d.position[1] = v))}
          />
        </Row>
      </Section>
      <Section title={t.props.visible}>
        <Checkbox checked={allVisible} label={t.props.visible} onChange={(v) => useProject.getState().updateObjects(ids, (d) => void (d.visible = v))} />
        <Checkbox checked={allLocked} label={t.props.locked} onChange={(v) => useProject.getState().updateObjects(ids, (d) => void (d.locked = v))} />
      </Section>
    </div>
  );
}

function SingleProps({ o }: { o: SceneObject }) {
  const t = useT();
  const update = useUpdate(o.id);
  const Icon = KIND_ICONS[o.kind];
  const groups = useProject((s) => s.project?.groups ?? []);
  const lockedDis = o.locked;
  const setPos = (i: 0 | 1 | 2, v: number) => update((d) => void (d.position[i] = v));
  return (
    <div>
      <div className="flex items-center gap-2 border-b border-line px-3 py-2">
        <Icon size={14} className="shrink-0 text-accent" />
        <div className="min-w-0 flex-1">
          <TextField value={o.name} onChange={(v) => update((d) => void (d.name = v))} />
        </div>
      </div>
      <div className="flex items-center justify-between border-b border-line px-3 py-1.5 text-[11px] text-mute">
        <span>{t.kinds[o.kind]}</span>
        {o.groupId && (
          <span>
            {t.props.groupName}: {groups.find((g) => g.id === o.groupId)?.name}
          </span>
        )}
      </div>
      <Actions ids={[o.id]} grouped={!!o.groupId} />

      <KindProps o={o} />

      <Section title={o.kind === 'array' ? `${t.props.position} – ${o.mode === 'flown' ? t.props.trimHeight : t.props.baseHeight}` : t.props.position}>
        <div className="grid grid-cols-3 gap-1">
          <NumberField prefix="X" value={o.position[0]} onChange={(v) => setPos(0, v)} disabled={lockedDis} />
          <NumberField prefix="Y" value={o.position[1]} onChange={(v) => setPos(1, v)} min={0} disabled={lockedDis} />
          <NumberField prefix="Z" value={o.position[2]} onChange={(v) => setPos(2, v)} disabled={lockedDis} />
        </div>
      </Section>
      <Section title={t.props.rotation}>
        <div className="grid grid-cols-3 gap-1">
          <NumberField prefix={t.props.yaw} title={t.props.yaw} value={o.rotation.yaw} step={1} decimals={1} min={-180} max={180} onChange={(v) => update((d) => void (d.rotation.yaw = v))} disabled={lockedDis} />
          {!YAW_ONLY.has(o.kind) && (
            <>
              <NumberField prefix={t.props.tilt} title={t.props.tilt} value={o.rotation.tilt} step={0.5} decimals={1} min={-90} max={90} onChange={(v) => update((d) => void (d.rotation.tilt = v))} disabled={lockedDis} />
              <NumberField prefix={t.props.roll} title={t.props.roll} value={o.rotation.roll} step={1} decimals={1} min={-180} max={180} onChange={(v) => update((d) => void (d.rotation.roll = v))} disabled={lockedDis} />
            </>
          )}
          {o.kind === 'array' && (
            <NumberField
              prefix={t.props.tilt}
              title={o.mode === 'flown' ? t.props.arrayTilt : t.props.arrayTiltGround}
              value={o.rotation.tilt}
              step={0.5}
              decimals={1}
              min={-60}
              max={60}
              onChange={(v) => update((d) => void (d.rotation.tilt = v))}
              disabled={lockedDis}
            />
          )}
        </div>
        {(o.kind === 'speaker' || o.kind === 'array') && <AdvancedOnly><AimButton o={o} /></AdvancedOnly>}
      </Section>
      <Section title={`${t.props.visible} / ${t.props.locked}`}>
        <div className="flex gap-4">
          <Checkbox checked={o.visible} label={t.props.visible} onChange={(v) => update((d) => void (d.visible = v))} />
          <Checkbox checked={o.locked} label={t.props.locked} onChange={(v) => update((d) => void (d.locked = v))} />
        </div>
      </Section>
    </div>
  );
}

function AimButton({ o }: { o: KindOf<'speaker'> | ArrayObject }) {
  const t = useT();
  const listener = useProject((s) => {
    const p = s.project;
    return p?.objects.find((x) => x.id === p.selectedListenerId && x.kind === 'listener') as KindOf<'listener'> | undefined;
  });
  if (!listener || o.locked) return null;
  return (
    <button
      className="btn mt-1 w-full"
      onClick={() => {
        const target: Vec3 = [listener.position[0], listener.position[1] + listener.earHeight, listener.position[2]];
        const a = aimAt(o.position, target);
        const axisTilt = o.kind === 'speaker' ? (resolveModelNow(o.modelId)?.axisTilt ?? 0) : 0;
        useProject.getState().updateObject(o.id, (d) => {
          d.rotation.yaw = clean(a.yaw, 1);
          if (o.kind === 'speaker') d.rotation.tilt = clean(a.tilt - axisTilt, 1);
        });
      }}
    >
      <Crosshair size={13} /> {t.props.aimAtListener} ({listener.name})
    </button>
  );
}

function useModelOptions(filter: (m: SpeakerModel) => boolean) {
  const user = useLibrary((s) => s.userModels);
  const projectModels = useProject((s) => s.project?.models ?? []);
  const all = [...user, ...projectModels.filter((p) => !user.some((u) => u.id === p.id)), ...BUILTIN_MODELS];
  return all.filter(filter);
}

function KindProps({ o }: { o: SceneObject }) {
  const t = useT();
  const update = useUpdate(o.id);
  switch (o.kind) {
    case 'speaker':
    case 'array':
      return <AudioProps o={o} />;
    case 'platform':
      return (
        <Section title={t.kinds.platform}>
          <Row label={t.props.variant}>
            <Select value={o.variant} onChange={(v) => update((d) => void ((d as KindOf<'platform'>).variant = v))} options={[{ value: 'stage', label: t.library.stage }, { value: 'riser', label: t.library.riser }]} />
          </Row>
          <Dims o={o} />
        </Section>
      );
    case 'foh':
      return (
        <Section title={t.kinds.foh}>
          <Dims o={o} />
        </Section>
      );
    case 'truss':
      return (
        <Section title={t.kinds.truss}>
          <Row label={t.props.length}>
            <NumberField value={o.length} min={0.5} step={0.5} onChange={(v) => update((d) => void ((d as KindOf<'truss'>).length = v))} />
          </Row>
          <Row label={t.props.section}>
            <NumberField value={o.section} min={0.1} step={0.05} onChange={(v) => update((d) => void ((d as KindOf<'truss'>).section = v))} />
          </Row>
        </Section>
      );
    case 'stand':
      return (
        <Section title={t.kinds.stand}>
          <Row label={t.props.height}>
            <NumberField value={o.height} min={0.5} step={0.1} onChange={(v) => update((d) => void ((d as KindOf<'stand'>).height = v))} />
          </Row>
        </Section>
      );
    case 'audience':
      return (
        <Section title={t.kinds.audience}>
          <Row label={t.props.width}>
            <NumberField value={o.width} min={0.5} step={0.5} onChange={(v) => update((d) => void ((d as KindOf<'audience'>).width = v))} />
          </Row>
          <Row label={t.props.depth}>
            <NumberField value={o.depth} min={0.5} step={0.5} onChange={(v) => update((d) => void ((d as KindOf<'audience'>).depth = v))} />
          </Row>
          <Row label={t.props.listenerHeight}>
            <NumberField value={o.listenerHeight} min={0} step={0.1} onChange={(v) => update((d) => void ((d as KindOf<'audience'>).listenerHeight = v))} />
          </Row>
          <Row label={t.props.targetSpl}>
            <NumberField value={o.targetSpl} step={1} decimals={0} onChange={(v) => update((d) => void ((d as KindOf<'audience'>).targetSpl = v))} />
          </Row>
        </Section>
      );
    case 'listener':
      return <ListenerProps o={o} />;
    default:
      return null;
  }
}

function ListenerProps({ o }: { o: KindOf<'listener'> }) {
  const t = useT();
  const active = useProject((s) => s.project?.selectedListenerId === o.id);
  return (
    <Section title={t.kinds.listener}>
      <Row label={t.props.earHeight}>
        <NumberField value={o.earHeight} min={0} step={0.1} onChange={(v) => useProject.getState().updateObject(o.id, (d) => void ((d as KindOf<'listener'>).earHeight = v))} />
      </Row>
      {active ? (
        <div className="text-[11.5px] text-accent">● {t.props.activeListener}</div>
      ) : (
        <button className="btn" onClick={() => useProject.getState().edit((d) => void (d.selectedListenerId = o.id))}>
          {t.props.setAsListener}
        </button>
      )}
    </Section>
  );
}

function Dims({ o }: { o: KindOf<'platform'> | KindOf<'foh'> }) {
  const t = useT();
  const set = (k: 'width' | 'depth' | 'height', v: number) => useProject.getState().updateObject(o.id, (d) => void ((d as KindOf<'platform'>)[k] = v));
  return (
    <>
      <Row label={t.props.width}>
        <NumberField value={o.width} min={0.1} step={0.5} onChange={(v) => set('width', v)} />
      </Row>
      <Row label={t.props.depth}>
        <NumberField value={o.depth} min={0.1} step={0.5} onChange={(v) => set('depth', v)} />
      </Row>
      <Row label={t.props.height}>
        <NumberField value={o.height} min={0.01} step={0.1} onChange={(v) => set('height', v)} />
      </Row>
    </>
  );
}

function AudioProps({ o }: { o: KindOf<'speaker'> | ArrayObject }) {
  const t = useT();
  const resolve = useResolveModel();
  const model = resolve(o.modelId);
  const isArray = o.kind === 'array';
  const options = useModelOptions((m) => (isArray ? m.category === 'lineArrayModule' : m.category !== 'lineArrayModule') || m.id === o.modelId);
  const update = (recipe: (d: Draft<KindOf<'speaker'>> | Draft<ArrayObject>) => void) =>
    useProject.getState().updateObject(o.id, (d) => recipe(d as Draft<KindOf<'speaker'>> | Draft<ArrayObject>));
  const weight = model ? model.weightKg * (isArray ? o.count : 1) : 0;
  return (
    <>
      <Section title={isArray ? t.kinds.array : t.kinds.speaker}>
        <Row label={t.props.model}>
          <Select
            value={o.modelId}
            onChange={(id) => {
              const m = options.find((x) => x.id === id);
              if (m) useProject.getState().embedModel(m);
              update((d) => void (d.modelId = id));
            }}
            options={[...(model ? [] : [{ value: o.modelId, label: t.props.unknownModel }]), ...options.map((m) => ({ value: m.id, label: m.manufacturer ? `${m.manufacturer} ${m.name}` : m.name }))]}
          />
        </Row>
        {model && (
          <div className="grid grid-cols-3 gap-1 rounded-[3px] bg-bg px-2 py-1.5 text-[11px] text-dim tabular-nums">
            <span>{model.directivity === 'wide' ? `${model.coverageH}×${model.coverageV}°` : t.directivity[model.directivity].split(' ')[0]}</span>
            <span>{fmt(model.spl1m, 0)} dB @1 m</span>
            <span className="text-right">
              {fmt(weight, 0)} {t.misc.kg}
            </span>
          </div>
        )}
        <AdvancedOnly>
        <Row label={t.props.role}>
          <Select value={o.role} onChange={(v) => update((d) => void (d.role = v))} options={SPEAKER_ROLES.map((r) => ({ value: r, label: t.roles[r] }))} />
        </Row>
        <Row label={t.props.gain}>
          <NumberField value={o.gain} step={0.5} decimals={1} min={-60} max={20} onChange={(v) => update((d) => void (d.gain = v))} prefix="dB" />
        </Row>
        <Row label={t.props.delay}>
          <NumberField value={o.delayMs} step={0.1} decimals={2} min={0} max={2000} onChange={(v) => update((d) => void (d.delayMs = v))} prefix="ms" />
        </Row>
        <Checkbox checked={o.muted} label={t.props.muted} onChange={(v) => update((d) => void (d.muted = v))} />
        </AdvancedOnly>
      </Section>
      {o.kind === 'array' && model && <ArrayProps o={o} model={model} />}
    </>
  );
}

function ArrayProps({ o, model }: { o: ArrayObject; model: SpeakerModel }) {
  const t = useT();
  const update = (recipe: (d: Draft<ArrayObject>) => void) => useProject.getState().updateObject(o.id, (d) => recipe(d as Draft<ArrayObject>));
  const modules = layoutArray(o, model);
  const lowest = Math.min(...modules.map((m) => m.center[1] - model.height / 2));
  const highest = Math.max(...modules.map((m) => m.center[1] + model.height / 2));
  const rigpoints = useProject(useShallow((s) => (s.project?.objects ?? []).filter((x) => x.kind === 'rigpoint')));
  return (
    <Section title={t.props.splays}>
      {o.mode === 'flown' && rigpoints.length > 0 && (
        <Row label={t.props.attachRigpoint}>
          <Select
            value=""
            onChange={(id) => {
              const rp = rigpoints.find((r) => r.id === id);
              if (rp) update((d) => void (d.position = [...rp.position]));
            }}
            options={[{ value: '', label: t.props.attachNone }, ...rigpoints.map((r) => ({ value: r.id, label: r.name }))]}
          />
        </Row>
      )}
      <Row label={t.props.mode}>
        <Select
          value={o.mode}
          onChange={(v) =>
            update((d) => {
              d.mode = v;
              if (v === 'ground' && d.position[1] > 3) d.position[1] = 0;
              if (v === 'flown' && d.position[1] < 3) d.position[1] = 8;
            })
          }
          options={[{ value: 'flown', label: t.props.flown }, { value: 'ground', label: t.props.ground }]}
        />
      </Row>
      <Row label={t.props.count}>
        <NumberField
          value={o.count}
          integer
          min={1}
          max={32}
          step={1}
          decimals={0}
          onChange={(v) =>
            update((d) => {
              d.count = v;
              d.splays = normaliseSplays(d.splays, v);
            })
          }
        />
      </Row>
      <Row label={t.props.setAllSplays}>
        <NumberField value={o.splays[0] ?? 0} step={0.5} decimals={1} min={0} max={20} onChange={(v) => update((d) => void (d.splays = d.splays.map(() => v)))} suffix="°" />
      </Row>
      <SplayDetails>
      <div className="mt-1 grid grid-cols-[auto_1fr_auto] items-center gap-x-2 gap-y-1">
        {modules.map((m, i) => (
          <div key={i} className="contents">
            <span className="w-14 text-[11px] text-mute tabular-nums">
              #{i + 1} <span className="text-dim">{fmt(m.rotation.tilt, 1)}°</span>
            </span>
            {i < o.count - 1 ? (
              <NumberField
                prefix={t.props.splayN(i + 1)}
                value={o.splays[i] ?? 0}
                step={0.5}
                decimals={1}
                min={0}
                max={20}
                onChange={(v) => update((d) => void (d.splays[i] = v))}
                suffix="°"
              />
            ) : (
              <span />
            )}
            <span className="text-[11px] text-mute tabular-nums">{fmt(m.center[1], 2)} m</span>
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-dim tabular-nums">
        <span>
          {t.props.bottomHeight}: {fmt(lowest, 2)} m
        </span>
        <span>
          {t.props.height}: {fmt(highest - lowest, 2)} m
        </span>
      </div>
      </SplayDetails>
    </Section>
  );
}

function AdvancedOnly({ children }: { children: React.ReactNode }) {
  const advanced = useUi((s) => s.mode === 'advanced');
  return advanced ? <>{children}</> : null;
}

/** Splay table: always open in advanced mode, collapsed by default in simple mode. */
function SplayDetails({ children }: { children: React.ReactNode }) {
  const t = useT();
  const advanced = useUi((s) => s.mode === 'advanced');
  if (advanced) return <>{children}</>;
  return (
    <details className="group">
      <summary className="cursor-pointer text-[11.5px] text-dim select-none hover:text-fg">{t.props.splays}</summary>
      {children}
    </details>
  );
}
