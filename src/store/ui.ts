import { create } from 'zustand';
import type { SpeakerModel } from '../model/schema';

export type ViewMode = 'perspective' | 'top' | 'side' | 'front';
export type TransformMode = 'translate' | 'rotate';
export type LeftTab = 'objects' | 'library';
export type RightTab = 'properties' | 'results' | 'project';

export interface Toast {
  id: number;
  text: string;
  kind: 'info' | 'error';
}

interface UiState {
  view: ViewMode;
  /** Incremented to request a camera "frame all". */
  frameRequest: number;
  transformMode: TransformMode;
  leftTab: LeftTab;
  rightTab: RightTab;
  modelEditor: { model: SpeakerModel; isNew: boolean } | null;
  exportDialog: 'png' | 'pdf' | null;
  shortcutsOpen: boolean;
  toasts: Toast[];
  saveState: 'idle' | 'saving' | 'saved' | 'error';
  leftOpen: boolean;
  rightOpen: boolean;
  togglePanel(side: 'left' | 'right'): void;
  setView(v: ViewMode): void;
  requestFrame(): void;
  setTransformMode(m: TransformMode): void;
  setLeftTab(t: LeftTab): void;
  setRightTab(t: RightTab): void;
  openModelEditor(model: SpeakerModel, isNew: boolean): void;
  closeModelEditor(): void;
  setExportDialog(d: UiState['exportDialog']): void;
  setShortcutsOpen(v: boolean): void;
  toast(text: string, kind?: Toast['kind']): void;
  dismissToast(id: number): void;
  setSaveState(s: UiState['saveState']): void;
}

let toastId = 0;

export const useUi = create<UiState>()((set, get) => ({
  view: 'perspective',
  frameRequest: 0,
  transformMode: 'translate',
  leftTab: 'objects',
  rightTab: 'properties',
  modelEditor: null,
  exportDialog: null,
  shortcutsOpen: false,
  toasts: [],
  saveState: 'idle',
  leftOpen: true,
  rightOpen: true,
  togglePanel: (side) => (side === 'left' ? set({ leftOpen: !get().leftOpen }) : set({ rightOpen: !get().rightOpen })),
  setView: (view) => set({ view, frameRequest: get().frameRequest + 1 }),
  requestFrame: () => set({ frameRequest: get().frameRequest + 1 }),
  setTransformMode: (transformMode) => set({ transformMode }),
  setLeftTab: (leftTab) => set({ leftTab }),
  setRightTab: (rightTab) => set({ rightTab }),
  openModelEditor: (model, isNew) => set({ modelEditor: { model, isNew } }),
  closeModelEditor: () => set({ modelEditor: null }),
  setExportDialog: (exportDialog) => set({ exportDialog }),
  setShortcutsOpen: (shortcutsOpen) => set({ shortcutsOpen }),
  toast(text, kind = 'info') {
    const id = ++toastId;
    set({ toasts: [...get().toasts, { id, text, kind }] });
    setTimeout(() => get().dismissToast(id), kind === 'error' ? 6000 : 2800);
  },
  dismissToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
  setSaveState: (saveState) => set({ saveState }),
}));
