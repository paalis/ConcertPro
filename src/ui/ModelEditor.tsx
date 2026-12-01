import { useEffect, useState } from 'react';
import { useT } from '../i18n';
import { DIRECTIVITY_TYPES, SPEAKER_CATEGORIES, SpeakerModelSchema, type SpeakerModel } from '../model/schema';
import { useLibrary } from '../store/library';
import { putAsset } from '../store/persistence';
import { pickFile } from './fileio';
import { useUi } from '../store/ui';
import { Modal, NumberField, Row, Select, TextField } from './controls';

export function ModelEditor() {
  const t = useT();
  const state = useUi((s) => s.modelEditor);
  const [m, setM] = useState<SpeakerModel | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    setM(state ? { ...state.model } : null);
    setError(false);
  }, [state]);
  if (!state || !m) return null;
  const close = () => useUi.getState().closeModelEditor();
  const set = <K extends keyof SpeakerModel>(k: K, v: SpeakerModel[K]) => setM({ ...m, [k]: v });
  const te = t.modelEditor;

  const save = () => {
    const parsed = SpeakerModelSchema.safeParse({ ...m, name: m.name.trim(), builtin: false });
    if (!parsed.success || !parsed.data.name) {
      setError(true);
      return;
    }
    useLibrary.getState().upsert(parsed.data);
    close();
  };

  return (
    <Modal
      title={state.isNew ? te.titleNew : te.titleEdit}
      onClose={close}
      width={560}
      footer={
        <>
          {error && <span className="mr-auto self-center text-[12px] text-bad">{te.invalid}</span>}
          <button className="btn" onClick={close}>
            {te.cancel}
          </button>
          <button className="btn btn-primary" onClick={save}>
            {te.save}
          </button>
        </>
      }
    >
      <div className="grid gap-x-4 gap-y-3 p-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2 sm:col-span-2">
          <p className="rounded-[3px] border border-line bg-bg px-3 py-2 text-[11.5px] leading-relaxed text-dim">{te.help}</p>
        </div>
        <Row stack label={te.name}>
          <TextField value={m.name} onChange={(v) => set('name', v)} />
        </Row>
        <Row stack label={te.manufacturer}>
          <TextField value={m.manufacturer} onChange={(v) => set('manufacturer', v)} />
        </Row>
        <Row stack label={te.category}>
          <Select
            value={m.category}
            onChange={(v) => setM({ ...m, category: v, directivity: v === 'sub' ? (m.directivity === 'wide' ? 'omni' : m.directivity) : m.directivity })}
            options={SPEAKER_CATEGORIES.map((c) => ({ value: c, label: t.categories[c] }))}
          />
        </Row>
        <Row stack label={te.shape}>
          <Select value={m.shape} onChange={(v) => set('shape', v)} options={(['box', 'trapezoid'] as const).map((s) => ({ value: s, label: t.shapes[s] }))} />
        </Row>
        <Row stack label={te.width}>
          <NumberField value={m.width} min={0.01} step={0.01} decimals={3} onChange={(v) => set('width', v)} />
        </Row>
        <Row stack label={te.height}>
          <NumberField value={m.height} min={0.01} step={0.01} decimals={3} onChange={(v) => set('height', v)} />
        </Row>
        <Row stack label={te.depth}>
          <NumberField value={m.depth} min={0.01} step={0.01} decimals={3} onChange={(v) => set('depth', v)} />
        </Row>
        <Row stack label={te.weight}>
          <NumberField value={m.weightKg} min={0} step={0.5} decimals={1} onChange={(v) => set('weightKg', v)} />
        </Row>
        <Row stack label={te.directivity}>
          <Select value={m.directivity} onChange={(v) => set('directivity', v)} options={DIRECTIVITY_TYPES.map((d) => ({ value: d, label: t.directivity[d] }))} />
        </Row>
        <Row stack label={te.spl}>
          <NumberField value={m.spl1m} step={0.5} decimals={1} onChange={(v) => set('spl1m', v)} />
        </Row>
        <Row stack label={te.coverageH}>
          <NumberField value={m.coverageH} min={1} max={360} step={5} decimals={0} onChange={(v) => set('coverageH', v)} disabled={m.directivity !== 'wide'} />
        </Row>
        <Row stack label={te.coverageV}>
          <NumberField value={m.coverageV} min={1} max={360} step={5} decimals={0} onChange={(v) => set('coverageV', v)} disabled={m.directivity !== 'wide'} />
        </Row>
        <Row stack label={te.axisTilt} hint={te.axisTiltHint}>
          <NumberField value={m.axisTilt ?? 0} min={-90} max={90} step={5} decimals={0} onChange={(v) => setM({ ...m, axisTilt: v || undefined })} />
        </Row>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <span className="label">{te.mesh}</span>
          <div className="flex flex-wrap items-center gap-1.5 rounded-[3px] border border-line bg-bg px-2.5 py-2">
            <span className="min-w-0 flex-1 truncate text-[12px] text-dim">
              {m.mesh ? (m.mesh.src.startsWith('asset:') ? te.meshLocal : m.mesh.src) : te.meshNone}
            </span>
            {m.mesh && (
              <div className="w-28">
                <Select
                  value={String(m.mesh.rotationY)}
                  onChange={(v) => setM({ ...m, mesh: { ...m.mesh!, rotationY: Number(v) } })}
                  options={[0, 90, 180, 270].map((d) => ({ value: String(d), label: `${te.meshRotation.split(' ')[0]} ${d}°` }))}
                />
              </div>
            )}
            <button
              type="button"
              className="btn"
              onClick={async () => {
                const f = await pickFile('.glb,model/gltf-binary');
                if (!f) return;
                if (f.size > 25 * 1024 * 1024) return useUi.getState().toast(te.meshTooLarge, 'error');
                const head = new Uint8Array(await f.slice(0, 4).arrayBuffer());
                if (String.fromCharCode(...head) !== 'glTF') return useUi.getState().toast(te.meshInvalid, 'error');
                const id = await putAsset(f);
                setM({ ...m, mesh: { src: `asset:${id}`, rotationY: m.mesh?.rotationY ?? 0 } });
              }}
            >
              {m.mesh ? te.meshReplace : te.meshUpload}
            </button>
            {m.mesh && (
              <button type="button" className="btn" onClick={() => setM({ ...m, mesh: undefined })}>
                {te.meshRemove}
              </button>
            )}
          </div>
          <p className="text-[11px] leading-relaxed text-mute">
            {te.meshHint} {m.mesh?.src.startsWith('asset:') ? te.meshLocalNote : ''}
          </p>
        </div>
        <div className="sm:col-span-2">
          <Row stack label={te.notes}>
            <TextField multiline value={m.notes} onChange={(v) => set('notes', v)} />
          </Row>
        </div>
      </div>
    </Modal>
  );
}
