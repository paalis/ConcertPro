import { Html } from '@react-three/drei';
import { useShallow } from 'zustand/react/shallow';
import { useProject } from '../store/project';
import { objectBounds } from './bounds';
import { useUi } from '../store/ui';

/** Name label above the selected objects (max a handful, to stay cheap). */
function SelectionLabels() {
  const objs = useProject(useShallow((s) => (s.project?.objects ?? []).filter((o) => s.selection.includes(o.id)).slice(0, 6)));
  if (!objs?.length) return null;
  return (
    <>
      {objs.map((o) => {
        const b = objectBounds(o);
        return (
          <Html key={o.id} position={[(b.min.x + b.max.x) / 2, b.max.y + 0.35, (b.min.z + b.max.z) / 2]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
            <div className="rounded-[3px] border border-accent/50 bg-panel/90 px-1.5 py-0.5 text-[11px] whitespace-nowrap text-fg shadow">{o.name}</div>
          </Html>
        );
      })}
    </>
  );
}

/** Overlays that depend on several objects (labels, heatmap, listener lines). */
export function SceneExtras() {
  const simple = useUi((s) => s.mode === 'simple');
  return simple ? null : <SelectionLabels />;
}
