import { useMemo, useState } from 'react';
import { Copy, Download, PackagePlus, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { useT } from '../i18n';
import { fmt } from '../i18n/format';
import { BUILTIN_MODELS } from '../model/library';
import { newId } from '../model/ids';
import { ModelLibraryFileSchema, SPEAKER_CATEGORIES, type SpeakerModel } from '../model/schema';
import { useLibrary } from '../store/library';
import { useUi } from '../store/ui';
import { downloadJson, pickFile } from './fileio';
import { KIND_ICONS } from './icons';
import { spawnObject, spawnSpeaker } from './spawn';
import { IconButton } from './controls';

export function LibraryPanel() {
  const t = useT();
  const userModels = useLibrary((s) => s.userModels);
  const advanced = useUi((s) => s.mode === 'advanced');
  const [q, setQ] = useState('');

  const elements = [
    { label: t.library.stage, kind: 'platform' as const, variant: 'stage' as const },
    { label: t.library.riser, kind: 'platform' as const, variant: 'riser' as const },
    { label: t.kinds.truss, kind: 'truss' as const },
    { label: t.kinds.rigpoint, kind: 'rigpoint' as const },
    { label: t.kinds.stand, kind: 'stand' as const },
    { label: t.kinds.foh, kind: 'foh' as const },
    { label: t.kinds.stagebox, kind: 'stagebox' as const },
    ...(advanced
      ? [
          { label: t.defaultNames.audience, kind: 'audience' as const },
          { label: t.defaultNames.listener, kind: 'listener' as const },
        ]
      : []),
  ];

  const filter = (m: SpeakerModel) => !q || `${m.name} ${m.manufacturer} ${t.categories[m.category]}`.toLowerCase().includes(q.toLowerCase());
  const builtin = useMemo(() => BUILTIN_MODELS.filter(filter), [q]); // eslint-disable-line react-hooks/exhaustive-deps
  const user = userModels.filter(filter);

  const newModel = () =>
    useUi.getState().openModelEditor(
      { id: newId('m'), name: '', manufacturer: '', category: 'top', shape: 'box', width: 0.4, height: 0.6, depth: 0.4, weightKg: 25, coverageH: 90, coverageV: 50, spl1m: 130, directivity: 'wide', notes: '', builtin: false },
      true,
    );

  const importModels = async () => {
    const f = await pickFile('.json,application/json');
    if (!f) return;
    try {
      const json = JSON.parse(await f.text());
      const parsed = ModelLibraryFileSchema.safeParse(json);
      const models = parsed.success ? parsed.data.models : ModelLibraryFileSchema.shape.models.parse(Array.isArray(json) ? json : json.models);
      const n = useLibrary.getState().merge(models, true);
      useUi.getState().toast(t.library.imported(n));
    } catch {
      useUi.getState().toast(t.library.importFailed, 'error');
    }
  };
  const importPetors = async () => {
    try {
      const res = await fetch('/models/petors-anleggsregister.json');
      const file = ModelLibraryFileSchema.parse(await res.json());
      useLibrary.getState().merge(file.models, false);
      // Already imported earlier: add the shipped 3D model / axis tilt if the user's copy lacks them.
      for (const m of file.models) {
        const mine = useLibrary.getState().userModels.find((u) => u.id === m.id);
        if (!mine) continue;
        const addMesh = !mine.mesh && m.mesh;
        const addAxis = mine.axisTilt === undefined && m.axisTilt !== undefined;
        if (addMesh || addAxis) useLibrary.getState().upsert({ ...mine, ...(addMesh ? { mesh: m.mesh } : {}), ...(addAxis ? { axisTilt: m.axisTilt } : {}) });
      }
      const added = file.models.filter((m) => !userModels.some((u) => u.id === m.id)).length;
      useUi.getState().toast(t.library.petorsImported(added));
    } catch {
      useUi.getState().toast(t.library.importFailed, 'error');
    }
  };
  const exportModels = () => downloadJson({ type: 'concertpro-models', version: 1, models: userModels }, 'concertpro-modeller.json');

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-6">
      <div className="border-b border-line px-3 py-2.5">
        <h3 className="section-title mb-2">{t.library.sceneElements}</h3>
        <div className="grid grid-cols-3 gap-1">
          {elements.map((e) => {
            const Icon = KIND_ICONS[e.kind];
            return (
              <button key={e.label} className="btn h-auto flex-col gap-1 px-1 py-2 text-[11px] font-normal text-dim hover:text-fg" onClick={() => spawnObject(e.kind, 'variant' in e ? e.variant : undefined)}>
                <Icon size={15} strokeWidth={1.6} />
                <span className="truncate">{e.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="px-3 pt-2.5">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="section-title">{t.library.speakers}</h3>
          <button className="btn btn-primary h-6 px-2 text-[11px]" onClick={newModel}>
            <Plus size={12} /> {t.library.newModel}
          </button>
        </div>
        <input className="field mb-2" placeholder={t.library.search} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.stopPropagation()} />
      </div>

      <div className="px-3">
        <div className="mb-1 flex items-center justify-between">
          <span className="label">{t.library.user}</span>
          <span className="flex">
            <IconButton title={`${t.library.petorsImport} – ${t.library.petorsImportHint}`} onClick={importPetors}>
              <PackagePlus size={13} />
            </IconButton>
            <IconButton title={t.library.importModels} onClick={importModels}>
              <Upload size={13} />
            </IconButton>
            <IconButton title={t.library.exportModels} onClick={exportModels} disabled={userModels.length === 0}>
              <Download size={13} />
            </IconButton>
          </span>
        </div>
        {user.length === 0 && (
          <div className="mb-2 rounded-[3px] border border-dashed border-line px-2.5 py-2 text-[11.5px] leading-relaxed text-mute">
            <p>{t.library.noUser}</p>
            <button className="btn mt-2 w-full" onClick={importPetors} title={t.library.petorsImportHint}>
              <PackagePlus size={13} /> {t.library.petorsImport}
            </button>
          </div>
        )}
        {user.map((m) => (
          <ModelRow key={m.id} m={m} />
        ))}
      </div>

      <div className="mt-3 px-3">
        <span className="label">{t.library.builtin}</span>
        <p className="mb-1 text-[11px] text-mute">{t.library.genericNote}</p>
        {SPEAKER_CATEGORIES.map((c) => {
          const list = builtin.filter((m) => m.category === c);
          if (!list.length) return null;
          return (
            <div key={c} className="mt-1.5">
              <div className="mb-0.5 text-[10.5px] tracking-wide text-mute uppercase">{t.categories[c]}</div>
              {list.map((m) => (
                <ModelRow key={m.id} m={m} />
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ModelRow({ m }: { m: SpeakerModel }) {
  const t = useT();
  const isArray = m.category === 'lineArrayModule';
  const spec = `${m.directivity === 'wide' ? `${m.coverageH}×${m.coverageV}°` : t.directivity[m.directivity].split(' ')[0]} · ${fmt(m.spl1m, 0)} dB · ${fmt(m.weightKg, 0)} kg`;
  const actions = (
    <>
      {m.builtin ? (
        <IconButton title={t.library.copyToUser} onClick={() => useUi.getState().openModelEditor({ ...m, id: newId('m'), name: t.library.copyName(m.name), builtin: false }, true)}>
          <Copy size={13} />
        </IconButton>
      ) : (
        <>
          <IconButton title={t.library.edit} onClick={() => useUi.getState().openModelEditor(m, false)}>
            <Pencil size={13} />
          </IconButton>
          <IconButton
            title={t.library.remove}
            onClick={() => {
              if (confirm(t.library.confirmRemove(m.name))) useLibrary.getState().remove(m.id);
            }}
          >
            <Trash2 size={13} />
          </IconButton>
        </>
      )}
    </>
  );
  return (
    <div className="group -mx-1.5 rounded-[3px] px-1.5 py-1 hover:bg-panel-2">
      <div className="flex items-center gap-1">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 truncate text-[12px] text-fg" title={m.name}>
            <span className="truncate">{m.name}</span>
            {m.mesh && <span className="shrink-0 rounded-sm bg-accent-soft px-1 text-[9.5px] font-semibold text-accent">{t.library.has3d}</span>}
          </div>
          <div className="truncate text-[11px] text-mute tabular-nums">
            {m.manufacturer ? `${m.manufacturer} · ` : ''}
            {spec}
          </div>
        </div>
        <div className="flex shrink-0 items-center opacity-70 group-hover:opacity-100">
          {actions}
          {!isArray && (
            <button className="btn h-6 w-6 px-0" title={t.library.addToScene} aria-label={t.library.addToScene} onClick={() => spawnSpeaker(m)}>
              <Plus size={13} />
            </button>
          )}
        </div>
      </div>
      {isArray && (
        <div className="mt-1 grid grid-cols-2 gap-1">
          <button className="btn h-6 text-[11px]" title={t.library.addArray} onClick={() => spawnSpeaker(m, 'flown')}>
            <Plus size={11} /> {t.props.flown}
          </button>
          <button className="btn h-6 text-[11px]" title={t.library.addStack} onClick={() => spawnSpeaker(m, 'ground')}>
            <Plus size={11} /> {t.props.ground}
          </button>
        </div>
      )}
    </div>
  );
}
