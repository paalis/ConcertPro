import { useEffect, useState } from 'react';
import { Building2, FileUp, Sparkles, Trash2, Trees } from 'lucide-react';
import { useT } from '../i18n';
import { listProjects, type ProjectIndexEntry } from '../store/persistence';
import { importProjectFile, newProject, openStoredProject, removeStoredProject } from '../store/session';
import { pickFile } from './fileio';
import { openExample } from './example';
import { PetorsLogo } from '../brand/PetorsLogo';
import { AccountButton } from './cloud/CloudBadge';
import { openCloudProject, useCloud } from '../store/cloud';
import { Cloud, Users } from 'lucide-react';

export function StartScreen() {
  const t = useT();
  const [recent, setRecent] = useState<ProjectIndexEntry[] | null>(null);
  const refresh = () => void listProjects().then(setRecent, () => setRecent([]));
  useEffect(refresh, []);

  return (
    <div className="relative flex h-full flex-col overflow-y-auto">
      <div className="absolute top-3 right-4">
        <AccountButton />
      </div>
      <div className="m-auto grid w-full max-w-5xl gap-10 px-6 py-12 md:grid-cols-[1.1fr_1fr]">
        <div>
          <div className="mb-8 flex items-center gap-3">
            <svg viewBox="0 0 32 32" className="h-9 w-9">
              <rect width="32" height="32" rx="6" fill="var(--color-raised)" />
              <path d="M7 11h5l6-5v20l-6-5H7z" fill="var(--color-accent)" />
              <path d="M22 11c2 2 2 8 0 10M25.5 8c3.6 4 3.6 12 0 16" stroke="var(--color-accent)" strokeWidth="2" fill="none" strokeLinecap="round" />
            </svg>
            <div>
              <h1 className="text-xl font-semibold tracking-tight">{t.app.name}</h1>
              <p className="text-dim">{t.app.tagline}</p>
            </div>
          </div>

          <h2 className="section-title mb-2">{t.start.newProject}</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            <StartCard icon={<Building2 size={20} />} title={t.start.indoor} hint={t.start.indoorHint} onClick={() => void newProject('indoor')} />
            <StartCard icon={<Trees size={20} />} title={t.start.outdoor} hint={t.start.outdoorHint} onClick={() => void newProject('outdoor')} />
          </div>
          <div className="mt-2 grid gap-2">
            <StartCard icon={<Sparkles size={20} />} title={t.start.example} hint={t.start.exampleHint} onClick={() => void openExample()} accent />
            <button
              className="btn h-9 justify-start px-3"
              onClick={async () => {
                const f = await pickFile('.json,application/json');
                if (f) await importProjectFile(f);
              }}
            >
              <FileUp size={14} /> {t.start.import}
            </button>
          </div>
          <p className="mt-6 text-[11.5px] text-mute">{t.start.storageNote}</p>
        </div>

        <div>
          <CloudProjects />
          <h2 className="section-title mb-2">{t.start.recent}</h2>
          <div className="rounded-md border border-line bg-panel">
            {recent === null ? null : recent.length === 0 ? (
              <p className="px-4 py-6 text-[12px] leading-relaxed text-mute">{t.start.noRecent}</p>
            ) : (
              recent.map((r) => (
                <div key={r.id} className="group flex items-center gap-3 border-b border-line px-3 py-2.5 last:border-b-0 hover:bg-panel-2">
                  <button className="min-w-0 flex-1 text-left" onClick={() => void openStoredProject(r.id)}>
                    <div className="truncate text-[13px] font-medium text-fg">{r.name || t.start.untitled}</div>
                    <div className="truncate text-[11.5px] text-mute tabular-nums">
                      {r.roomType === 'indoor' ? t.start.indoor : t.start.outdoor}
                      {r.location ? ` · ${r.location}` : ''} · {new Date(r.updatedAt).toLocaleString('nb-NO', { dateStyle: 'short', timeStyle: 'short' })}
                    </div>
                  </button>
                  <button
                    className="btn btn-ghost h-7 w-7 px-0 opacity-0 group-hover:opacity-100 focus:opacity-100 [@media(pointer:coarse)]:opacity-100"
                    title={t.start.delete}
                    aria-label={t.start.delete}
                    onClick={async () => {
                      if (!confirm(t.start.confirmDelete(r.name))) return;
                      await removeStoredProject(r.id);
                      refresh();
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                  <button className="btn" onClick={() => void openStoredProject(r.id)}>
                    {t.start.open}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
      <footer className="flex justify-center pt-2 pb-6">
        <PetorsLogo height={22} className="text-[#b8bcc8]" />
      </footer>
    </div>
  );
}

function StartCard({ icon, title, hint, onClick, accent }: { icon: React.ReactNode; title: string; hint: string; onClick: () => void; accent?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-start gap-3 rounded-md border p-3.5 text-left transition-colors ${
        accent ? 'border-accent/40 bg-accent-soft hover:border-accent' : 'border-line bg-panel hover:border-line-strong hover:bg-panel-2'
      }`}
    >
      <span className={accent ? 'text-accent' : 'text-dim'}>{icon}</span>
      <span>
        <span className="block text-[13px] font-semibold">{title}</span>
        <span className="mt-0.5 block text-[11.5px] text-dim">{hint}</span>
      </span>
    </button>
  );
}

function CloudProjects() {
  const t = useT();
  const user = useCloud((s) => s.user);
  const projects = useCloud((s) => s.projects);
  if (!user) return null;
  return (
    <div className="mb-6">
      <h2 className="section-title mb-2 flex items-center gap-1.5">
        <Cloud size={12} /> {t.cloud.cloudProjects}
      </h2>
      <div className="rounded-md border border-line bg-panel">
        {projects === null ? (
          <p className="px-4 py-4 text-[12px] text-mute">{t.misc.loading}</p>
        ) : projects.length === 0 ? (
          <p className="px-4 py-4 text-[12px] leading-relaxed text-mute">{t.cloud.noCloudProjects}</p>
        ) : (
          projects.map((p) => {
            const mine = p.ownerId === user.uid;
            return (
              <button key={p.id} className="flex w-full items-center gap-3 border-b border-line px-3 py-2.5 text-left last:border-b-0 hover:bg-panel-2" onClick={() => void openCloudProject(p.id)}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium">{p.name || t.start.untitled}</span>
                  <span className="block truncate text-[11.5px] text-mute tabular-nums">
                    {mine ? t.cloud.mine : t.cloud.sharedBy(p.ownerEmail)}
                    {p.location ? ` · ${p.location}` : ''} · {new Date(p.updatedAt).toLocaleString('nb-NO', { dateStyle: 'short', timeStyle: 'short' })}
                  </span>
                </span>
                {!mine && <Users size={14} className="text-dim" />}
                {(p.editors.length > 0 || p.viewers.length > 0) && mine && <Users size={14} className="text-accent" />}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
