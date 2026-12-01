import { useMemo, useState } from 'react';
import { Eye, EyeOff, Lock, LockOpen } from 'lucide-react';
import type { ObjectKind, SceneObject } from '../model/schema';
import { useT } from '../i18n';
import { expandToGroups, useProject } from '../store/project';
import { useUi } from '../store/ui';
import { KIND_ICONS } from './icons';

const FAMILIES: Array<{ key: 'speakers' | 'arrays' | 'stage' | 'audience'; kinds: ObjectKind[] }> = [
  { key: 'arrays', kinds: ['array'] },
  { key: 'speakers', kinds: ['speaker'] },
  { key: 'stage', kinds: ['platform', 'truss', 'rigpoint', 'stand', 'foh', 'stagebox'] },
  { key: 'audience', kinds: ['audience', 'listener'] },
];

export function ObjectList() {
  const t = useT();
  const objects = useProject((s) => s.project?.objects ?? EMPTY);
  const groups = useProject((s) => s.project?.groups ?? EMPTY_G);
  const selection = useProject((s) => s.selection);
  const [filter, setFilter] = useState('');
  const simple = useUi((s) => s.mode === 'simple');
  const sel = useMemo(() => new Set(selection), [selection]);
  const groupName = useMemo(() => new Map(groups.map((g) => [g.id, g.name])), [groups]);

  const q = filter.trim().toLowerCase();
  const visibleObjects = q ? objects.filter((o) => o.name.toLowerCase().includes(q)) : objects;

  const onRowClick = (o: SceneObject, e: React.MouseEvent) => {
    const st = useProject.getState();
    const ids = e.altKey ? [o.id] : expandToGroups([o.id], objects);
    st.select(ids, e.shiftKey || e.metaKey || e.ctrlKey ? 'toggle' : 'replace');
    useUi.getState().setRightTab('properties');
  };

  if (objects.length === 0) return <p className="px-3 py-4 text-[12px] leading-relaxed text-mute">{t.objects.empty}</p>;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-b border-line p-2">
        <input className="field" placeholder={t.objects.filter} value={filter} onChange={(e) => setFilter(e.target.value)} onKeyDown={(e) => e.stopPropagation()} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pb-4">
        {FAMILIES.filter((f) => !(simple && f.key === 'audience')).map((f) => {
          const list = visibleObjects.filter((o) => f.kinds.includes(o.kind));
          if (list.length === 0) return null;
          return (
            <div key={f.key} className="pt-2">
              <div className="section-title flex items-center justify-between px-3 pb-1">
                <span>{t.objectGroups[f.key]}</span>
                <span className="tnum">{list.length}</span>
              </div>
              {list.map((o) => {
                const Icon = KIND_ICONS[o.kind];
                const isSel = sel.has(o.id);
                return (
                  <div
                    key={o.id}
                    onClick={(e) => onRowClick(o, e)}
                    className={`group flex h-7 cursor-default items-center gap-2 border-l-2 pr-1.5 pl-2.5 text-[12px] ${
                      isSel ? 'border-accent bg-accent-soft text-fg' : 'border-transparent text-dim hover:bg-panel-2 hover:text-fg'
                    } ${o.visible ? '' : 'opacity-45'}`}
                  >
                    <Icon size={13} className={isSel ? 'text-accent' : 'text-mute'} strokeWidth={1.75} />
                    <span className="min-w-0 flex-1 truncate">{o.name}</span>
                    {o.groupId && <span className="max-w-16 truncate rounded-sm bg-raised px-1 text-[10px] text-mute">{groupName.get(o.groupId) ?? t.objects.group}</span>}
                    <RowToggle
                      on={o.locked}
                      title={o.locked ? t.objects.unlock : t.objects.lock}
                      onClick={() => useProject.getState().updateObject(o.id, (d) => void (d.locked = !d.locked))}
                      icon={o.locked ? <Lock size={12} /> : <LockOpen size={12} />}
                    />
                    <RowToggle
                      on={!o.visible}
                      title={o.visible ? t.objects.hide : t.objects.show}
                      onClick={() => useProject.getState().updateObject(o.id, (d) => void (d.visible = !d.visible))}
                      icon={o.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                    />
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function RowToggle({ on, title, onClick, icon }: { on: boolean; title: string; onClick: () => void; icon: React.ReactNode }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`grid h-5 w-5 place-items-center rounded-sm hover:bg-raised ${on ? 'text-accent' : 'text-mute opacity-0 group-hover:opacity-100 focus:opacity-100 [@media(pointer:coarse)]:opacity-100'}`}
    >
      {icon}
    </button>
  );
}

const EMPTY: SceneObject[] = [];
const EMPTY_G: Array<{ id: string; name: string }> = [];
