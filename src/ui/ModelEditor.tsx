import { useEffect, useState } from 'react';
import { useT } from '../i18n';
import { DIRECTIVITY_TYPES, SPEAKER_CATEGORIES, SpeakerModelSchema, type SpeakerModel } from '../model/schema';
import { useLibrary } from '../store/library';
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
        <div className="sm:col-span-2">
          <Row stack label={te.notes}>
            <TextField multiline value={m.notes} onChange={(v) => set('notes', v)} />
          </Row>
        </div>
      </div>
    </Modal>
  );
}
