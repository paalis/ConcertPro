/** Number formatting for Norwegian UI: decimal comma, true minus sign. */
export function fmt(n: number, decimals = 1, opts: { sign?: boolean; ascii?: boolean } = {}): string {
  if (!Number.isFinite(n)) return '–';
  const fixed = Math.abs(n).toFixed(decimals).replace('.', ',');
  const isZero = Number(Math.abs(n).toFixed(decimals)) === 0;
  const minus = opts.ascii ? '-' : '−';
  if (n < 0 && !isZero) return `${minus}${fixed}`;
  if (opts.sign && !isZero) return `+${fixed}`;
  if (opts.sign && isZero) return `±${fixed}`;
  return fixed;
}

/** Parse user input accepting comma or dot, true minus and spaces. Returns null if invalid. */
export function parseNum(s: string): number | null {
  const t = s.trim().replace(/\s/g, '').replace('−', '-').replace(',', '.');
  if (t === '' || t === '-' || t === '.') return null;
  const v = Number(t);
  return Number.isFinite(v) ? v : null;
}
