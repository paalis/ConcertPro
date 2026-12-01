/** Viridis – perceptually uniform, colour-blind friendly (matplotlib, CC0). */
const VIRIDIS = ['#440154', '#472c7a', '#3b518b', '#2c718e', '#21908d', '#27ad81', '#5cc863', '#aadc32', '#fde725'].map((h) => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
]) as Array<[number, number, number]>;

/** RGB (0–255) for t in [0, 1] (clamped). */
export function viridis(t: number): [number, number, number] {
  const x = Math.min(1, Math.max(0, Number.isFinite(t) ? t : 0)) * (VIRIDIS.length - 1);
  const i = Math.min(VIRIDIS.length - 2, Math.floor(x));
  const f = x - i;
  const a = VIRIDIS[i]!, b = VIRIDIS[i + 1]!;
  return [Math.round(a[0] + (b[0] - a[0]) * f), Math.round(a[1] + (b[1] - a[1]) * f), Math.round(a[2] + (b[2] - a[2]) * f)];
}

export function viridisCss(t: number): string {
  const [r, g, b] = viridis(t);
  return `rgb(${r} ${g} ${b})`;
}

/** Fill an RGBA buffer for a zone grid. Rows are flipped so row 0 (−Z side) ends up at the texture top. */
export function zoneToRgba(values: ArrayLike<number>, nx: number, nz: number, min: number, max: number, alpha = 235): Uint8Array {
  const out = new Uint8Array(nx * nz * 4);
  const span = Math.max(1e-6, max - min);
  for (let iz = 0; iz < nz; iz++) {
    const row = nz - 1 - iz;
    for (let ix = 0; ix < nx; ix++) {
      const v = values[iz * nx + ix]!;
      const o = (row * nx + ix) * 4;
      if (!Number.isFinite(v)) {
        out[o + 3] = 0;
        continue;
      }
      const [r, g, b] = viridis((v - min) / span);
      out[o] = r;
      out[o + 1] = g;
      out[o + 2] = b;
      out[o + 3] = alpha;
    }
  }
  return out;
}
