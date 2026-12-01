/**
 * Petors AS logo (from the paalis/anleggsregister app): "Pet" + ring-o + "rs as".
 * Text colour is configurable so it works on dark (app) and light (PDF) backgrounds.
 */
export function petorsLogoSvg(textColor = '#b8bcc8', ringColor = '#47b8ff'): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 66" width="780" height="132">
<style>.lt{font-family:'Trebuchet MS',Arial,Helvetica,sans-serif;font-size:58px;font-weight:300;fill:${textColor}}</style>
<text class="lt" x="0" y="54">Pet</text>
<circle cx="104" cy="39" r="15" fill="none" stroke="${ringColor}" stroke-width="5"/>
<circle cx="104" cy="39" r="5" fill="${ringColor}"/>
<text class="lt" x="122" y="54">rs as</text>
</svg>`;
}

export interface RasterLogo {
  image: HTMLCanvasElement;
  dataUrl: string;
  width: number;
  height: number;
}

const cache = new Map<string, Promise<RasterLogo>>();

/** Rasterise the logo at a given pixel height, cropped to its painted area. */
export function rasterLogo(heightPx: number, textColor?: string, ringColor?: string): Promise<RasterLogo> {
  const key = `${heightPx}|${textColor}|${ringColor}`;
  let p = cache.get(key);
  if (!p) {
    p = new Promise<RasterLogo>((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const scale = heightPx / 66;
        const c = document.createElement('canvas');
        c.width = Math.ceil(390 * scale);
        c.height = Math.ceil(66 * scale);
        const ctx = c.getContext('2d')!;
        ctx.drawImage(img, 0, 0, c.width, c.height);
        // crop transparent right-hand margin
        const data = ctx.getImageData(0, 0, c.width, c.height).data;
        let maxX = 0;
        for (let y = 0; y < c.height; y++) for (let x = c.width - 1; x > maxX; x--) if (data[(y * c.width + x) * 4 + 3]! > 8) maxX = x;
        const w = Math.min(c.width, maxX + Math.ceil(4 * scale));
        const out = document.createElement('canvas');
        out.width = w;
        out.height = c.height;
        out.getContext('2d')!.drawImage(c, 0, 0);
        resolve({ image: out, dataUrl: out.toDataURL('image/png'), width: w, height: c.height });
      };
      img.onerror = reject;
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(petorsLogoSvg(textColor, ringColor))}`;
    });
    cache.set(key, p);
  }
  return p;
}

/** Draw the logo watermark in the bottom-right corner of a PNG data URL. */
export async function watermarkPng(dataUrl: string, width: number, height: number): Promise<string> {
  const base = new Image();
  await new Promise<void>((res, rej) => {
    base.onload = () => res();
    base.onerror = rej;
    base.src = dataUrl;
  });
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(base, 0, 0);
  const logo = await rasterLogo(Math.max(24, Math.round(height * 0.045)));
  const pad = Math.round(height * 0.025);
  ctx.globalAlpha = 0.6;
  ctx.drawImage(logo.image, width - logo.width - pad, height - logo.height - pad);
  ctx.globalAlpha = 1;
  return c.toDataURL('image/png');
}
