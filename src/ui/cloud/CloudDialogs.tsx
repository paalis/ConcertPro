import { useEffect, useState } from 'react';
import { Copy, Mail, Trash2, UserPlus, X } from 'lucide-react';
import { useT } from '../../i18n';
import { fromSharingLists, isValidEmail, normaliseEmail, shareLink, type ShareEntry } from '../../cloud/sharing';
import { confirmLogin, resolveConflict, saveSharing, sendLoginLink, unlinkCurrentProject, uploadCurrentProject, useCloud } from '../../store/cloud';
import { useProject } from '../../store/project';
import { useUi } from '../../store/ui';
import { Modal, Select } from '../controls';

export function LoginDialog() {
  const tt = useT();
  const t = tt.cloud;
  const login = useCloud((s) => s.login);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setError(null), [login]);
  if (!login) return null;
  const close = () => useCloud.getState().setLogin(null);

  if (login.mode === 'sent')
    return (
      <Modal title={t.loginTitle} onClose={close} width={420} footer={<button className="btn" onClick={close}>{tt.misc.close}</button>}>
        <p className="p-4 text-[12.5px] leading-relaxed text-dim">{t.linkSent(login.email)}</p>
      </Modal>
    );

  const confirm = login.mode === 'confirm';
  const submit = async () => {
    if (!isValidEmail(email)) return setError(t.invalidEmail);
    setBusy(true);
    try {
      if (confirm) await confirmLogin(email);
      else await sendLoginLink(email);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      title={confirm ? t.confirmTitle : t.loginTitle}
      onClose={close}
      width={420}
      footer={
        <>
          {error && <span className="mr-auto self-center text-[12px] text-bad">{error}</span>}
          <button className="btn btn-primary" disabled={busy} onClick={submit}>
            {busy ? t.sending : confirm ? t.confirm : t.sendLink}
          </button>
        </>
      }
    >
      <form
        className="flex flex-col gap-2 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <p className="text-[12px] leading-relaxed text-dim">{confirm ? t.confirmHint : t.loginHint}</p>
        <label className="label" htmlFor="cp-email">
          {t.email}
        </label>
        <input id="cp-email" className="field" type="email" autoComplete="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => e.stopPropagation()} />
      </form>
    </Modal>
  );
}

export function ShareDialog() {
  const tt = useT();
  const t = tt.cloud;
  const open = useCloud((s) => s.shareOpen);
  const user = useCloud((s) => s.user);
  const sync = useCloud((s) => s.sync);
  const project = useProject((s) => s.project);
  const [entries, setEntries] = useState<ShareEntry[]>([]);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'editor' | 'viewer'>('editor');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) setEntries(fromSharingLists(sync));
  }, [open, sync]);
  if (!open || !project) return null;
  const close = () => useCloud.getState().setShareOpen(false);
  const inCloud = sync.role !== null;
  const isOwner = sync.role === 'owner';
  const link = shareLink(window.location.origin, project.id);
  const changed = JSON.stringify(entries) !== JSON.stringify(fromSharingLists(sync));

  const add = () => {
    const e = normaliseEmail(email);
    if (!isValidEmail(e)) return useUi.getState().toast(t.invalidEmail, 'error');
    setEntries([...entries.filter((x) => x.email !== e), { email: e, role }]);
    setEmail('');
  };
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={`${t.shareTitle} – ${project.name}`}
      onClose={close}
      width={540}
      footer={
        isOwner ? (
          <>
            <button className="btn mr-auto text-bad" disabled={busy} onClick={() => confirm(t.confirmRemoveFromCloud) && void run(async () => { await unlinkCurrentProject(); close(); })}>
              <Trash2 size={13} /> {t.removeFromCloud}
            </button>
            <button className="btn btn-primary" disabled={busy || !changed} onClick={() => void run(() => saveSharing(entries))}>
              {t.saveSharing}
            </button>
          </>
        ) : inCloud ? (
          <button className="btn" disabled={busy} onClick={() => void run(async () => { await unlinkCurrentProject(); close(); })}>
            {t.leave}
          </button>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-3 p-4">
        {!inCloud ? (
          <>
            <p className="text-[12.5px] leading-relaxed text-dim">{t.notInCloud}</p>
            {user ? (
              <button className="btn btn-primary self-start" disabled={busy} onClick={() => void run(uploadCurrentProject)}>
                {busy ? t.uploading : t.upload}
              </button>
            ) : (
              <button className="btn btn-primary self-start" onClick={() => useCloud.getState().setLogin({ mode: 'email' })}>
                {t.loginFirst}
              </button>
            )}
          </>
        ) : (
          <>
            <div>
              <div className="section-title mb-1.5">{t.people}</div>
              <div className="rounded-[3px] border border-line">
                <Row email={sync.ownerEmail} you={sync.ownerEmail === user?.email} label={t.roles.owner} />
                {entries.length === 0 && <p className="px-3 py-2 text-[12px] text-mute">{t.nobody}</p>}
                {entries.map((e) => (
                  <div key={e.email} className="flex items-center gap-2 border-t border-line px-3 py-1.5">
                    <span className="min-w-0 flex-1 truncate text-[12.5px]">
                      {e.email}
                      {e.email === user?.email && <span className="text-mute"> ({t.you})</span>}
                    </span>
                    {isOwner ? (
                      <>
                        <div className="w-36">
                          <Select value={e.role} onChange={(r) => setEntries(entries.map((x) => (x.email === e.email ? { ...x, role: r } : x)))} options={[{ value: 'editor', label: t.roles.editor }, { value: 'viewer', label: t.roles.viewer }]} />
                        </div>
                        <button className="btn btn-ghost h-7 w-7 px-0" title={t.remove} aria-label={t.remove} onClick={() => setEntries(entries.filter((x) => x.email !== e.email))}>
                          <X size={13} />
                        </button>
                      </>
                    ) : (
                      <span className="text-[11.5px] text-dim">{t.roles[e.role]}</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
            {isOwner && (
              <form
                className="flex gap-1.5"
                onSubmit={(ev) => {
                  ev.preventDefault();
                  add();
                }}
              >
                <input className="field flex-1" type="email" placeholder={t.email} value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => e.stopPropagation()} />
                <div className="w-36">
                  <Select value={role} onChange={setRole} options={[{ value: 'editor', label: t.roles.editor }, { value: 'viewer', label: t.roles.viewer }]} />
                </div>
                <button className="btn" type="submit">
                  <UserPlus size={13} /> {t.addPerson}
                </button>
              </form>
            )}
            <div className="flex flex-wrap gap-1.5">
              <button
                className="btn"
                onClick={() => {
                  void navigator.clipboard?.writeText(link).then(() => useUi.getState().toast(t.linkCopied));
                }}
              >
                <Copy size={13} /> {t.copyLink}
              </button>
              {isOwner && (
                <a
                  className="btn"
                  href={`mailto:${entries.map((e) => e.email).join(',')}?subject=${encodeURIComponent(t.inviteSubject(project.name))}&body=${encodeURIComponent(t.inviteBody(project.name, link))}`}
                >
                  <Mail size={13} /> {t.mailInvite}
                </a>
              )}
            </div>
            <p className="text-[11.5px] leading-relaxed text-mute">{t.linkHint}</p>
          </>
        )}
      </div>
    </Modal>
  );
}

function Row({ email, you, label }: { email: string; you: boolean; label: string }) {
  const t = useT().cloud;
  return (
    <div className="flex items-center gap-2 px-3 py-1.5">
      <span className="min-w-0 flex-1 truncate text-[12.5px]">
        {email}
        {you && <span className="text-mute"> ({t.you})</span>}
      </span>
      <span className="text-[11.5px] text-dim">{label}</span>
    </div>
  );
}

export function ConflictDialog() {
  const t = useT().cloud;
  const conflict = useCloud((s) => s.sync.conflict);
  const [busy, setBusy] = useState(false);
  if (!conflict) return null;
  const run = (c: 'mine' | 'theirs' | 'copy') => async () => {
    setBusy(true);
    try {
      await resolveConflict(c);
    } finally {
      setBusy(false);
    }
  };
  const Option = ({ c, title, hint, primary }: { c: 'mine' | 'theirs' | 'copy'; title: string; hint: string; primary?: boolean }) => (
    <button disabled={busy} onClick={run(c)} className={`rounded-md border p-3 text-left transition-colors ${primary ? 'border-accent/50 bg-accent-soft hover:border-accent' : 'border-line bg-bg hover:border-line-strong'}`}>
      <div className="text-[12.5px] font-semibold">{title}</div>
      <div className="mt-0.5 text-[11.5px] text-dim">{hint}</div>
    </button>
  );
  return (
    <Modal title={t.conflictTitle} onClose={() => undefined} width={480}>
      <div className="flex flex-col gap-2 p-4">
        <p className="mb-1 text-[12.5px] leading-relaxed text-dim">{t.conflictText(conflict.updatedBy)}</p>
        <Option c="copy" title={t.saveCopy} hint={t.saveCopyHint} primary />
        <Option c="theirs" title={t.useTheirs} hint={t.useTheirsHint} />
        <Option c="mine" title={t.keepMine} hint={t.keepMineHint} />
      </div>
    </Modal>
  );
}
