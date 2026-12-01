import { lazy, Suspense } from 'react';
import { useT } from '../i18n';
import { useProject } from '../store/project';
import { useUi, type LeftTab, type RightTab } from '../store/ui';
import { useShortcuts } from './useShortcuts';
import { useAcousticsEngine } from '../store/acousticsEngine';
import { TopBar, ViewSwitcher } from './TopBar';
import { ObjectList } from './ObjectList';
import { LibraryPanel } from './LibraryPanel';
import { PropertiesPanel } from './PropertiesPanel';
import { EquipmentPanel } from './EquipmentPanel';
import { ProjectPanel } from './ProjectPanel';
import { ResultsPanel } from './ResultsPanel';
import { ModelEditor } from './ModelEditor';
import { ExportDialog } from './ExportDialog';
import { ShortcutsDialog } from './Overlays';
import { spawnObject } from './spawn';
import { PetorsLogo } from '../brand/PetorsLogo';
import { ConflictDialog, ShareDialog } from './cloud/CloudDialogs';
import { ReadOnlyBanner } from './cloud/CloudBadge';

const Viewport = lazy(() => import('../scene/Viewport').then((m) => ({ default: m.Viewport })));

function Tabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: ReadonlyArray<{ value: T; label: string }> }) {
  return (
    <div className="flex h-9 shrink-0 border-b border-line">
      {tabs.map((tb) => (
        <button
          key={tb.value}
          onClick={() => onChange(tb.value)}
          className={`relative flex-1 text-[12px] font-medium transition-colors ${value === tb.value ? 'text-fg' : 'text-mute hover:text-dim'}`}
        >
          {tb.label}
          {value === tb.value && <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-accent" />}
        </button>
      ))}
    </div>
  );
}

export function Editor() {
  const t = useT();
  useShortcuts();
  const mode = useUi((s) => s.mode);
  useAcousticsEngine(mode === 'advanced');
  const left = useUi((s) => s.leftTab);
  const leftOpen = useUi((s) => s.leftOpen);
  const rightOpen = useUi((s) => s.rightOpen);
  const right = useUi((s) => s.rightTab);
  const count = useProject((s) => s.project?.objects.length ?? 0);
  const selCount = useProject((s) => s.selection.length);
  const readOnly = useProject((s) => s.readOnly);

  return (
    <div className="flex h-full flex-col">
      <TopBar />
      <div className="flex min-h-0 flex-1">
        {leftOpen && (
        <aside className="flex w-[264px] shrink-0 flex-col border-r border-line bg-panel max-lg:w-[224px]">
          <Tabs<LeftTab>
            value={left}
            onChange={(v) => useUi.getState().setLeftTab(v)}
            tabs={[
              { value: 'objects', label: `${t.tabs.objects} (${count})` },
              { value: 'library', label: t.tabs.library },
            ]}
          />
          <fieldset disabled={readOnly} className={`flex min-h-0 min-w-0 flex-1 flex-col ${readOnly && left === 'library' ? 'opacity-50' : ''}`}>
            {left === 'objects' ? <ObjectList /> : <LibraryPanel />}
          </fieldset>
        </aside>
        )}

        <main className="relative min-w-0 flex-1 bg-bg">
          <Suspense fallback={<div className="grid h-full place-items-center text-mute">{t.misc.loading}</div>}>
            <Viewport />
          </Suspense>
          <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-center p-2">
            <ViewSwitcher />
          </div>
          {count === 0 && !readOnly && <EmptyViewport />}
          <ReadOnlyBanner />
        </main>

        {rightOpen && (
        <aside className="flex w-[312px] shrink-0 flex-col border-l border-line bg-panel max-lg:w-[272px]">
          <Tabs<RightTab>
            value={right}
            onChange={(v) => useUi.getState().setRightTab(v)}
            tabs={[
              { value: 'properties', label: t.tabs.properties },
              ...(mode === 'advanced' ? [{ value: 'results' as const, label: t.tabs.results }] : []),
              { value: 'equipment', label: t.tabs.equipment },
              { value: 'project', label: t.tabs.project },
            ]}
          />
          <div className="min-h-0 flex-1 overflow-y-auto">
            <fieldset disabled={readOnly && right !== 'results' && right !== 'equipment'} className="contents">
              {right === 'properties' ? <PropertiesPanel /> : right === 'results' && mode === 'advanced' ? <ResultsPanel /> : right === 'equipment' || right === 'results' ? <EquipmentPanel /> : <ProjectPanel />}
            </fieldset>
          </div>
        </aside>
        )}
      </div>
      <footer className="flex h-6 shrink-0 items-center gap-4 border-t border-line bg-panel px-3 text-[11px] text-mute">
        <span className="tabular-nums">{t.misc.objects(count)}</span>
        {selCount > 0 && <span className="text-dim tabular-nums">{t.misc.selected(selCount)}</span>}
        <span className="ml-auto truncate">{mode === 'advanced' ? t.disclaimer : ''}</span>
        <PetorsLogo height={13} className="shrink-0 text-[#b8bcc8]" />
      </footer>
      <ModelEditor />
      <ExportDialog />
      <ShortcutsDialog />
      <ShareDialog />
      <ConflictDialog />
    </div>
  );
}

function EmptyViewport() {
  const t = useT();
  return (
    <div className="pointer-events-none absolute inset-0 grid place-items-center">
      <div className="pointer-events-auto max-w-sm rounded-md border border-line bg-panel/90 p-5 text-center shadow-xl backdrop-blur">
        <div className="text-[13px] font-semibold">{t.viewport.emptyTitle}</div>
        <p className="mt-1.5 text-[12px] leading-relaxed text-dim">{t.viewport.emptyHint}</p>
        <div className="mt-4 flex justify-center gap-2">
          <button className="btn" onClick={() => spawnObject('platform', 'stage')}>
            {t.viewport.addStage}
          </button>
          <button className="btn btn-primary" onClick={() => useUi.getState().setLeftTab('library')}>
            {t.viewport.openLibrary}
          </button>
        </div>
      </div>
    </div>
  );
}
