import { useEffect, useRef, useState } from 'react';
import { PanelLeft, PanelRight, ChevronDown, Cone, FileDown, FileJson, FileText, FileUp, Image, Keyboard, Layers, Magnet, Maximize, Move3d, Plus, Redo2, Rotate3d, Undo2, X } from 'lucide-react';
import { useT } from '../i18n';
import { useProject } from '../store/project';
import { useUi } from '../store/ui';
import { closeProject, importProjectFile, newProject, projectFileName } from '../store/session';
import { downloadJson, pickFile } from './fileio';
import { IconButton, Segmented } from './controls';
import { CloudBadge } from './cloud/CloudBadge';

export function TopBar() {
  const t = useT();
  const name = useProject((s) => s.project?.name ?? '');
  const readOnly = useProject((s) => s.readOnly);
  const canUndo = useProject((s) => s.history.past.length > 0 && !s.readOnly);
  const canRedo = useProject((s) => s.history.future.length > 0 && !s.readOnly);
  const settings = useProject((s) => s.project?.settings);
  const mode = useUi((s) => s.transformMode);
  const appMode = useUi((s) => s.mode);
  const handles = useUi((s) => s.handles);
  const saveState = useUi((s) => s.saveState);
  if (!settings) return null;
  const st = useProject.getState;

  return (
    <header className="flex h-10 shrink-0 items-center gap-1 border-b border-line bg-panel px-2">
      <div className="flex items-center gap-2 pr-2">
        <Logo />
        <FileMenu />
      </div>
      <div className="mx-1 h-5 w-px bg-line" />
      <IconButton title={`${t.toolbar.undo} (Ctrl+Z)`} onClick={() => st().undo()} disabled={!canUndo}>
        <Undo2 size={15} />
      </IconButton>
      <IconButton title={`${t.toolbar.redo} (Ctrl+Shift+Z)`} onClick={() => st().redo()} disabled={!canRedo}>
        <Redo2 size={15} />
      </IconButton>
      <div className="mx-1 h-5 w-px bg-line" />
      {appMode === 'simple' && (
        <IconButton title={t.toolbar.handlesHint} active={handles} onClick={() => useUi.getState().setHandles(!handles)}>
          <Move3d size={14} /> <span className="hidden lg:inline">{t.toolbar.handles}</span>
        </IconButton>
      )}
      {(appMode === 'advanced' || handles) && (
        <>
      <Segmented
        value={mode}
        onChange={(m) => useUi.getState().setTransformMode(m)}
        options={[
          { value: 'translate', label: <><Move3d size={13} /> <span className="hidden xl:inline">{t.toolbar.move}</span></>, title: `${t.toolbar.move} (W)` },
          { value: 'rotate', label: <><Rotate3d size={13} /> <span className="hidden xl:inline">{t.toolbar.rotate}</span></>, title: `${t.toolbar.rotate} (E)` },
        ]}
      />
        </>
      )}
      <IconButton title={`${t.toolbar.snap} (S)`} disabled={readOnly} active={settings.snapEnabled} onClick={() => st().updateSettings({ snapEnabled: !settings.snapEnabled })}>
        <Magnet size={14} />
      </IconButton>
      <div className="mx-1 h-5 w-px bg-line" />
      <Segmented
        value={appMode}
        onChange={(m) => useUi.getState().setMode(m)}
        options={[
          { value: 'simple', label: t.mode.simple, title: t.mode.simpleHint },
          { value: 'advanced', label: t.mode.advanced, title: t.mode.advancedHint },
        ]}
      />
      {appMode === 'advanced' && (
        <>
      <div className="mx-1 h-5 w-px bg-line" />
      <span className="hidden items-center gap-1 text-[11px] text-mute lg:flex">
        <Cone size={13} /> {t.toolbar.cones}
      </span>
      <Segmented
        value={settings.coneMode}
        onChange={(v) => st().updateSettings({ coneMode: v })}
        options={[
          { value: 'off', label: t.toolbar.coneOff },
          { value: 'selected', label: t.toolbar.coneSelected },
          { value: 'all', label: t.toolbar.coneAll },
        ]}
      />
      <IconButton title={t.toolbar.heatmap} active={settings.heatmapVisible} onClick={() => st().updateSettings({ heatmapVisible: !settings.heatmapVisible })}>
        <Layers size={14} /> <span className="hidden lg:inline">{t.toolbar.heatmap}</span>
      </IconButton>
        </>
      )}

      <div className="flex min-w-0 flex-1 items-baseline justify-center gap-2 px-3 whitespace-nowrap">
        <span className="truncate text-[12px] font-medium text-dim">{name}</span>
        {saveState !== 'idle' && <span className={`hidden text-[11px] 2xl:inline ${saveState === 'error' ? 'text-bad' : 'text-mute'}`}>{t.save[saveState]}</span>}
      </div>

      <CloudBadge />
      <div className="mx-1 h-5 w-px bg-line" />
      <IconButton title={t.toolbar.leftPanel} onClick={() => useUi.getState().togglePanel('left')}>
        <PanelLeft size={15} />
      </IconButton>
      <IconButton title={t.toolbar.rightPanel} onClick={() => useUi.getState().togglePanel('right')}>
        <PanelRight size={15} />
      </IconButton>
      <IconButton title={`${t.menu.shortcuts} (?)`} onClick={() => useUi.getState().setShortcutsOpen(true)}>
        <Keyboard size={15} />
      </IconButton>
      <button className="btn" onClick={() => useUi.getState().setExportDialog('png')}>
        <Image size={13} /> PNG
      </button>
      <button className="btn btn-primary" onClick={() => useUi.getState().setExportDialog('pdf')}>
        <FileText size={13} /> {t.menu.exportPdf.replace('…', '')}
      </button>
    </header>
  );
}

function Logo() {
  return (
    <div className="flex items-center gap-1.5 select-none">
      <svg viewBox="0 0 32 32" className="h-5 w-5">
        <path d="M7 11h5l6-5v20l-6-5H7z" fill="var(--color-accent)" />
        <path d="M22 11c2 2 2 8 0 10M25.5 8c3.6 4 3.6 12 0 16" stroke="var(--color-accent)" strokeWidth="2" fill="none" strokeLinecap="round" />
      </svg>
      <span className="text-[13px] font-semibold tracking-tight">ConcertPro</span>
    </div>
  );
}

function FileMenu() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener('pointerdown', h);
    return () => window.removeEventListener('pointerdown', h);
  }, [open]);
  const run = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };
  const items: Array<{ icon: React.ReactNode; label: string; fn: () => void } | 'sep'> = [
    { icon: <Plus size={14} />, label: `${t.start.newProject} – ${t.start.indoor}`, fn: () => void newProject('indoor') },
    { icon: <Plus size={14} />, label: `${t.start.newProject} – ${t.start.outdoor}`, fn: () => void newProject('outdoor') },
    'sep',
    {
      icon: <FileJson size={14} />,
      label: t.menu.exportJson,
      fn: () => {
        const p = useProject.getState().project;
        if (p) downloadJson(p, projectFileName(p, 'json'));
      },
    },
    {
      icon: <FileUp size={14} />,
      label: t.menu.importJson,
      fn: async () => {
        const f = await pickFile('.json,application/json');
        if (f) await importProjectFile(f);
      },
    },
    'sep',
    { icon: <Image size={14} />, label: t.menu.exportPng, fn: () => useUi.getState().setExportDialog('png') },
    { icon: <FileDown size={14} />, label: t.menu.exportPdf, fn: () => useUi.getState().setExportDialog('pdf') },
    'sep',
    { icon: <X size={14} />, label: t.menu.close, fn: () => void closeProject() },
  ];
  return (
    <div className="relative" ref={ref}>
      <button className="btn btn-ghost h-7 px-2" onClick={() => setOpen(!open)} aria-expanded={open}>
        {t.menu.file} <ChevronDown size={12} />
      </button>
      {open && (
        <div className="absolute top-8 left-0 z-40 w-72 rounded-md border border-line-strong bg-panel-2 py-1 shadow-2xl">
          {items.map((it, i) =>
            it === 'sep' ? (
              <div key={i} className="my-1 h-px bg-line" />
            ) : (
              <button key={i} className="flex h-8 w-full items-center gap-2.5 px-3 text-left text-[12px] text-fg hover:bg-raised" onClick={run(it.fn)}>
                <span className="text-dim">{it.icon}</span>
                {it.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}

export function ViewSwitcher() {
  const t = useT();
  const view = useUi((s) => s.view);
  return (
    <div className="pointer-events-auto flex items-center gap-1 rounded-[5px] border border-line bg-panel/90 p-1 shadow-lg backdrop-blur">
      <Segmented
        value={view}
        onChange={(v) => useUi.getState().setView(v)}
        options={(['perspective', 'top', 'side', 'front'] as const).map((v, i) => ({ value: v, label: t.views[v], title: `${t.views[v]} (${i + 1})` }))}
      />
      <IconButton title={`${t.toolbar.frame} (F)`} onClick={() => useUi.getState().requestFrame()}>
        <Maximize size={14} />
      </IconButton>
    </div>
  );
}
