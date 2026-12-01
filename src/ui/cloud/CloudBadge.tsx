import { useEffect, useRef, useState } from 'react';
import { Cloud, CloudAlert, CloudCheck, CloudOff, CloudUpload, LogOut, Share2, User } from 'lucide-react';
import { useT } from '../../i18n';
import { logout, useCloud } from '../../store/cloud';
import { IconButton } from '../controls';

/** Sync status + share button for the open project (top bar). */
export function CloudBadge() {
  const t = useT().cloud;
  const available = useCloud((s) => s.available);
  const sync = useCloud((s) => s.sync);
  if (!available) return null;
  const Icon = { local: Cloud, synced: CloudCheck, pending: CloudUpload, syncing: CloudUpload, offline: CloudOff, conflict: CloudAlert, error: CloudAlert, lost: CloudOff }[sync.status];
  const tone = sync.status === 'synced' ? 'text-ok' : sync.status === 'conflict' || sync.status === 'error' ? 'text-bad' : sync.status === 'local' ? 'text-mute' : 'text-warn';
  return (
    <div className="flex items-center gap-1">
      <span className={`hidden items-center gap-1 text-[11px] xl:flex ${tone}`} title={t.status[sync.status]}>
        <Icon size={14} /> {t.status[sync.status]}
      </span>
      <span className={`xl:hidden ${tone}`} title={t.status[sync.status]}>
        <Icon size={14} />
      </span>
      <button className="btn" onClick={() => useCloud.getState().setShareOpen(true)}>
        <Share2 size={13} /> {t.share}
      </button>
      <AccountButton />
    </div>
  );
}

export function AccountButton() {
  const t = useT().cloud;
  const user = useCloud((s) => s.user);
  const available = useCloud((s) => s.available);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener('pointerdown', h);
    return () => window.removeEventListener('pointerdown', h);
  }, [open]);
  if (!available) return null;
  if (!user)
    return (
      <button className="btn" onClick={() => useCloud.getState().setLogin({ mode: 'email' })}>
        <User size={13} /> {t.signIn}
      </button>
    );
  return (
    <div className="relative" ref={ref}>
      <IconButton title={t.signedInAs(user.email)} onClick={() => setOpen(!open)} active={open}>
        <span className="grid h-5 w-5 place-items-center rounded-full bg-accent text-[10px] font-bold text-accent-ink uppercase">{user.email[0]}</span>
      </IconButton>
      {open && (
        <div className="absolute top-8 right-0 z-40 w-64 rounded-md border border-line-strong bg-panel-2 py-1 shadow-2xl">
          <div className="truncate px-3 py-2 text-[12px] text-dim">{t.signedInAs(user.email)}</div>
          <div className="my-1 h-px bg-line" />
          <button
            className="flex h-8 w-full items-center gap-2.5 px-3 text-left text-[12px] hover:bg-raised"
            onClick={() => {
              setOpen(false);
              void logout();
            }}
          >
            <LogOut size={14} className="text-dim" /> {t.signOut}
          </button>
        </div>
      )}
    </div>
  );
}

/** Banner over the viewport for read-only (viewer) access. */
export function ReadOnlyBanner() {
  const t = useT().cloud;
  const readOnly = useCloud((s) => s.sync.role) === 'viewer';
  const owner = useCloud((s) => s.sync.ownerEmail);
  if (!readOnly) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 top-14 flex justify-center">
      <div className="rounded-[4px] border border-line-strong bg-panel/95 px-3 py-1.5 text-[12px] text-dim shadow-lg">{t.readOnly(owner)}</div>
    </div>
  );
}
