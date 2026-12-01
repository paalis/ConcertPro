import { useState } from 'react';
import { useT } from '../i18n';
import { useProject } from '../store/project';
import { resolveModelNow } from '../store/library';
import { useUi } from '../store/ui';
import { projectFileName } from '../store/session';
import { captureApi, type CaptureView } from '../scene/captureApi';
import { Checkbox, Modal, Row, Select } from './controls';
import { downloadBlob } from './fileio';
import { watermarkPng } from '../brand/logo';

const RESOLUTIONS = [
  { value: '1920x1080', label: '1920 × 1080 (Full HD)' },
  { value: '2560x1440', label: '2560 × 1440 (QHD)' },
  { value: '3840x2160', label: '3840 × 2160 (4K)' },
  { value: '3508x2480', label: '3508 × 2480 (A4 300 dpi)' },
  { value: 'screen2', label: '' },
] as const;
type Res = (typeof RESOLUTIONS)[number]['value'];

export function ExportDialog() {
  const t = useT();
  const kind = useUi((s) => s.exportDialog);
  const view = useUi((s) => s.view);
  const mode = useUi((s) => s.mode);
  const [res, setRes] = useState<Res>('2560x1440');
  const [camView, setCamView] = useState<CaptureView>('current');
  const [transparent, setTransparent] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!kind) return null;
  const close = () => !busy && useUi.getState().setExportDialog(null);
  const te = t.exportDlg;

  const run = async () => {
    const p = useProject.getState().project;
    if (!p) return;
    setBusy(true);
    try {
      if (kind === 'png') {
        if (!captureApi.capture) throw new Error('no viewport');
        let w: number, h: number;
        if (res === 'screen2') {
          const c = document.querySelector('main canvas') as HTMLCanvasElement | null;
          w = (c?.clientWidth ?? 1280) * 2;
          h = (c?.clientHeight ?? 720) * 2;
        } else [w, h] = res.split('x').map(Number) as [number, number];
        const cap = await captureApi.capture({ view: camView, width: w, height: h, transparent });
        const marked = await watermarkPng(cap.dataUrl, cap.width, cap.height);
        const blob = await (await fetch(marked)).blob();
        downloadBlob(blob, projectFileName(p, 'png'));
      } else {
        const { buildPdfReport } = await import('../export/pdf');
        const blob = await buildPdfReport(p, resolveModelNow, { acoustics: mode === 'advanced' });
        downloadBlob(blob, projectFileName(p, 'pdf'));
      }
      useUi.getState().toast(te.done);
      useUi.getState().setExportDialog(null);
    } catch (e) {
      console.error(e);
      useUi.getState().toast(te.failed, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={kind === 'png' ? te.pngTitle : te.pdfTitle}
      onClose={close}
      width={440}
      footer={
        <>
          <button className="btn" onClick={close} disabled={busy}>
            {te.cancel}
          </button>
          <button className="btn btn-primary" onClick={run} disabled={busy}>
            {busy ? te.working : te.export}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-2.5 p-4">
        {kind === 'png' ? (
          <>
            <Row label={te.resolution}>
              <Select value={res} onChange={setRes} options={RESOLUTIONS.map((r) => ({ value: r.value, label: r.value === 'screen2' ? `${te.current} × 2` : r.label }))} />
            </Row>
            <Row label={te.view}>
              <Select
                value={camView}
                onChange={setCamView}
                options={[
                  { value: 'current', label: `${te.current} (${t.views[view]})` },
                  { value: 'perspective', label: t.views.perspective },
                  { value: 'top', label: t.views.top },
                  { value: 'side', label: t.views.side },
                  { value: 'front', label: t.views.front },
                ]}
              />
            </Row>
            <Checkbox checked={transparent} onChange={setTransparent} label={te.transparent} />
          </>
        ) : (
          <p className="text-[12px] leading-relaxed text-dim">{mode === 'advanced' ? te.pdfIncludes : te.pdfIncludesSimple}</p>
        )}
        {mode === 'advanced' && <p className="text-[11px] text-mute">{t.disclaimer}</p>}
      </div>
    </Modal>
  );
}
