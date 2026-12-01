import { useT } from './i18n';

export function App() {
  const t = useT();
  return (
    <div className="grid h-full place-items-center">
      <div className="text-center">
        <div className="text-lg font-semibold">{t.app.name}</div>
        <div className="text-dim">{t.app.tagline}</div>
      </div>
    </div>
  );
}
