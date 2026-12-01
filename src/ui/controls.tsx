import { useEffect, useRef, useState, type ReactNode } from 'react';
import { fmt, parseNum } from '../i18n/format';
import { useProject } from '../store/project';
import { strings } from '../i18n';

export function Section({ title, children, right }: { title: ReactNode; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="border-b border-line px-3 py-2.5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="section-title">{title}</h3>
        {right}
      </div>
      <div className="flex flex-col gap-1.5">{children}</div>
    </section>
  );
}

export function Row({ label, children, hint, stack }: { label: ReactNode; children: ReactNode; hint?: ReactNode; stack?: boolean }) {
  return (
    <label className={stack ? 'flex flex-col gap-1' : 'grid grid-cols-[104px_1fr] items-center gap-2'}>
      <span className="label truncate" title={typeof label === 'string' ? label : undefined}>
        {label}
      </span>
      <div className="min-w-0">
        {children}
        {hint && <div className="mt-1 text-[11px] text-mute">{hint}</div>}
      </div>
    </label>
  );
}

interface NumberFieldProps {
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
  decimals?: number;
  /** Short prefix shown inside the field (e.g. "X"); dragging it scrubs the value. */
  prefix?: string;
  suffix?: string;
  disabled?: boolean;
  title?: string;
  integer?: boolean;
}

/**
 * Precise numeric input: type a value (comma or dot), Enter/blur commits, ↑/↓ steps
 * (Shift ×10, Alt ×0.1), drag the prefix to scrub (one undo step per drag).
 */
export function NumberField({ value, onChange, step = 0.1, min, max, decimals = 2, prefix, suffix, disabled, title, integer }: NumberFieldProps) {
  const [text, setText] = useState(fmt(value, decimals));
  const [focused, setFocused] = useState(false);
  const scrub = useRef<{ x: number; v: number } | null>(null);

  useEffect(() => {
    if (!focused) setText(fmt(value, decimals));
  }, [value, decimals, focused]);

  const clamp = (v: number) => {
    let r = v;
    if (integer) r = Math.round(r);
    if (min !== undefined) r = Math.max(min, r);
    if (max !== undefined) r = Math.min(max, r);
    return Number(r.toFixed(6));
  };
  const commit = () => {
    const v = parseNum(text);
    if (v === null) setText(fmt(value, decimals));
    else if (clamp(v) !== value) onChange(clamp(v));
    else setText(fmt(value, decimals));
  };

  return (
    <div className={`field flex items-center gap-1 px-0 ${disabled ? 'opacity-50' : ''}`} title={title}>
      {prefix && (
        <span
          className={`flex h-full shrink-0 items-center pl-2 text-[11px] font-semibold text-mute select-none ${disabled ? '' : 'cursor-ew-resize hover:text-accent'}`}
          onPointerDown={(e) => {
            if (disabled) return;
            e.preventDefault();
            (e.target as HTMLElement).setPointerCapture(e.pointerId);
            scrub.current = { x: e.clientX, v: value };
            useProject.getState().beginTransient();
          }}
          onPointerMove={(e) => {
            if (!scrub.current) return;
            const mult = e.shiftKey ? 10 : e.altKey ? 0.1 : 1;
            const dv = Math.round((e.clientX - scrub.current.x) / 4) * step * mult;
            const v = clamp(scrub.current.v + dv);
            if (v !== value) onChange(v);
          }}
          onPointerUp={() => {
            if (!scrub.current) return;
            scrub.current = null;
            useProject.getState().endTransient();
          }}
        >
          {prefix}
        </span>
      )}
      <input
        className={`h-full w-full min-w-0 bg-transparent text-right tabular-nums outline-none ${prefix ? 'pr-2' : 'px-2'}`}
        value={text}
        disabled={disabled}
        inputMode="decimal"
        onFocus={(e) => {
          setFocused(true);
          e.target.select();
        }}
        onBlur={() => {
          setFocused(false);
          commit();
        }}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            commit();
            (e.target as HTMLInputElement).blur();
          } else if (e.key === 'Escape') {
            setText(fmt(value, decimals));
            (e.target as HTMLInputElement).blur();
          } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            const mult = e.shiftKey ? 10 : e.altKey ? 0.1 : 1;
            const base = parseNum(text) ?? value;
            const v = clamp(base + (e.key === 'ArrowUp' ? 1 : -1) * step * mult);
            setText(fmt(v, decimals));
            onChange(v);
          }
          e.stopPropagation();
        }}
      />
      {suffix && <span className="pr-2 text-[11px] text-mute select-none">{suffix}</span>}
    </div>
  );
}

export function TextField({ value, onChange, placeholder, disabled, multiline }: { value: string; onChange: (v: string) => void; placeholder?: string; disabled?: boolean; multiline?: boolean }) {
  const [text, setText] = useState(value);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused) setText(value);
  }, [value, focused]);
  const common = {
    value: text,
    placeholder,
    disabled,
    onFocus: () => setFocused(true),
    onBlur: () => {
      setFocused(false);
      if (text !== value) onChange(text);
    },
    onChange: (e: { target: { value: string } }) => setText(e.target.value),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !multiline) (e.target as HTMLElement).blur();
      e.stopPropagation();
    },
  };
  return multiline ? <textarea className="field h-16 resize-y py-1 tabular-nums" {...common} /> : <input className="field" {...common} />;
}

export function Select<T extends string>({ value, onChange, options, disabled }: { value: T; onChange: (v: T) => void; options: ReadonlyArray<{ value: T; label: string }>; disabled?: boolean }) {
  return (
    <select className="field appearance-none bg-[length:10px] pr-6" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value as T)} style={{ backgroundImage: CHEVRON, backgroundRepeat: 'no-repeat', backgroundPosition: 'right 8px center' }}>
      {options.map((o) => (
        <option key={o.value} value={o.value} className="bg-panel">
          {o.label}
        </option>
      ))}
    </select>
  );
}
const CHEVRON = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' stroke='%239aa3b0' fill='none' stroke-width='1.5'/%3E%3C/svg%3E")`;

export function Checkbox({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; disabled?: boolean }) {
  return (
    <label className={`flex cursor-pointer items-center gap-2 text-[12px] select-none ${disabled ? 'opacity-50' : ''}`}>
      <span className={`grid h-3.5 w-3.5 place-items-center rounded-[2px] border ${checked ? 'border-accent bg-accent' : 'border-line-strong bg-bg'}`}>
        {checked && (
          <svg viewBox="0 0 10 10" className="h-2.5 w-2.5 text-accent-ink">
            <path d="M2 5.2l2 2 4-4.4" stroke="currentColor" strokeWidth="1.6" fill="none" />
          </svg>
        )}
      </span>
      <input type="checkbox" className="sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

export function Segmented<T extends string>({ value, onChange, options, size = 'sm' }: { value: T; onChange: (v: T) => void; options: ReadonlyArray<{ value: T; label: ReactNode; title?: string }>; size?: 'sm' | 'md' }) {
  return (
    <div className="inline-flex rounded-[4px] border border-line bg-bg p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          title={o.title}
          onClick={() => onChange(o.value)}
          className={`${size === 'md' ? 'h-7 px-3' : 'h-6 px-2'} inline-flex items-center gap-1.5 rounded-[3px] text-[12px] font-medium transition-colors ${
            value === o.value ? 'bg-raised text-fg shadow-[inset_0_0_0_1px_var(--color-line-strong)]' : 'text-dim hover:text-fg'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function IconButton({ title, onClick, children, active, disabled, className = '' }: { title: string; onClick: () => void; children: ReactNode; active?: boolean; disabled?: boolean; className?: string }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-7 min-w-7 items-center justify-center gap-1.5 rounded-[3px] px-1.5 text-[12px] transition-colors disabled:opacity-35 ${
        active ? 'bg-accent-soft text-accent' : 'text-dim hover:bg-raised hover:text-fg'
      } ${className}`}
    >
      {children}
    </button>
  );
}

export function Modal({ title, onClose, children, footer, width = 520 }: { title: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; width?: number }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="flex max-h-[90vh] w-full flex-col rounded-md border border-line-strong bg-panel shadow-2xl" style={{ maxWidth: width }} role="dialog" aria-modal>
        <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
          <h2 className="text-[13px] font-semibold">{title}</h2>
          <button className="btn btn-ghost h-6 px-1.5" onClick={onClose} aria-label={strings().misc.close}>
            ✕
          </button>
        </div>
        <div className="overflow-y-auto">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line px-4 py-2.5">{footer}</div>}
      </div>
    </div>
  );
}
