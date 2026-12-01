import { useT } from '../i18n';
import { useUi } from '../store/ui';
import { Modal } from './controls';

export function Toasts() {
  const toasts = useUi((s) => s.toasts);
  return (
    <div className="pointer-events-none fixed bottom-10 left-1/2 z-[60] flex -translate-x-1/2 flex-col items-center gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto rounded-md border px-3 py-2 text-[12px] shadow-xl ${t.kind === 'error' ? 'border-bad/50 bg-[#2a1614] text-[#ffb4ac]' : 'border-line-strong bg-panel-2 text-fg'}`}
          onClick={() => useUi.getState().dismissToast(t.id)}
        >
          {t.text}
        </div>
      ))}
    </div>
  );
}

export function ShortcutsDialog() {
  const t = useT();
  const open = useUi((s) => s.shortcutsOpen);
  if (!open) return null;
  return (
    <Modal title={t.shortcuts.title} onClose={() => useUi.getState().setShortcutsOpen(false)} width={460}>
      <table className="w-full text-[12px]">
        <tbody>
          {t.shortcuts.list.map(([k, v]) => (
            <tr key={k} className="border-b border-line last:border-0">
              <td className="px-4 py-1.5">
                <kbd className="rounded-[3px] border border-line-strong bg-bg px-1.5 py-0.5 font-mono text-[11px] text-dim">{k}</kbd>
              </td>
              <td className="px-4 py-1.5 text-dim">{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Modal>
  );
}
