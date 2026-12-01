import { jsPDF } from 'jspdf';
import { strings } from '../i18n';
import { fmt } from '../i18n/format';
import type { Project } from '../model/schema';
import type { ModelResolver } from '../acoustics/sources';
import { speedOfSound } from '../acoustics/core';
import { viridis } from '../acoustics/colormap';
import { captureApi, type CaptureResult } from '../scene/captureApi';
import { heatmapRange, useResults } from '../store/results';
import { rasterLogo, type RasterLogo } from '../brand/logo';
import { arrayRows, equipmentList, listenerDelays, otherItems, pdfSafe, zoneSummaries } from './reportData';

const PAGE_W = 297;
const PAGE_H = 210;
const M = 14;
const INK: [number, number, number] = [24, 26, 30];
const DIM: [number, number, number] = [105, 112, 122];
const LINE: [number, number, number] = [214, 218, 224];
const ACCENT: [number, number, number] = [214, 140, 30];

/** Number for PDF: decimal comma, ASCII minus. */
const n = (v: number, d = 1, sign = false) => fmt(v, d, { ascii: true, sign });

interface Col {
  header: string;
  width: number;
  align?: 'left' | 'right';
}

class Report {
  doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
  y = M;
  constructor(private headerLeft: string, private headerRight: string) {
    this.doc.setFont('helvetica', 'normal');
  }
  text(s: string, x: number, y: number, opts: { size?: number; bold?: boolean; color?: [number, number, number]; align?: 'left' | 'right' | 'center'; maxWidth?: number } = {}) {
    const d = this.doc;
    d.setFont('helvetica', opts.bold ? 'bold' : 'normal');
    d.setFontSize(opts.size ?? 9);
    d.setTextColor(...(opts.color ?? INK));
    d.text(pdfSafe(s), x, y, { align: opts.align ?? 'left', maxWidth: opts.maxWidth, baseline: 'alphabetic' });
  }
  wrapped(s: string, x: number, y: number, width: number, size = 9, color = INK): number {
    this.doc.setFontSize(size);
    const lines = this.doc.splitTextToSize(pdfSafe(s), width) as string[];
    this.doc.setTextColor(...color);
    this.doc.setFont('helvetica', 'normal');
    this.doc.text(lines, x, y);
    return y + lines.length * size * 0.42;
  }
  newPage(title: string) {
    this.doc.addPage('a4', 'landscape');
    this.chrome();
    this.text(title, M, M + 13, { size: 15, bold: true });
    this.y = M + 20;
  }
  chrome() {
    const d = this.doc;
    d.setDrawColor(...ACCENT);
    d.setLineWidth(0.6);
    d.line(M, M + 4, PAGE_W - M, M + 4);
    this.text(this.headerLeft, M, M + 2, { size: 8, color: DIM });
    this.text(this.headerRight, PAGE_W - M, M + 2, { size: 8, color: DIM, align: 'right' });
  }
  ensure(h: number, title: string) {
    if (this.y + h > PAGE_H - M - 10) {
      this.doc.addPage('a4', 'landscape');
      this.chrome();
      this.text(title, M, M + 13, { size: 11, bold: true, color: DIM });
      this.y = M + 20;
    }
  }
  heading(s: string) {
    this.ensure(14, s);
    this.text(s, M, this.y + 4, { size: 11, bold: true });
    this.y += 8;
  }
  table(cols: Col[], rows: string[][], title: string, opts: { boldLast?: boolean } = {}) {
    const rowH = 5.6;
    const drawHeader = () => {
      let x = M;
      this.doc.setFillColor(242, 243, 245);
      this.doc.rect(M, this.y, cols.reduce((s, c) => s + c.width, 0), rowH, 'F');
      for (const c of cols) {
        this.text(c.header, c.align === 'right' ? x + c.width - 1.5 : x + 1.5, this.y + 3.9, { size: 7.5, bold: true, color: DIM, align: c.align === 'right' ? 'right' : 'left' });
        x += c.width;
      }
      this.y += rowH;
    };
    drawHeader();
    rows.forEach((r, i) => {
      if (this.y + rowH > PAGE_H - M - 10) {
        this.ensure(1000, title);
        drawHeader();
      }
      let x = M;
      const bold = opts.boldLast && i === rows.length - 1;
      cols.forEach((c, j) => {
        const cell = r[j] ?? '';
        const maxChars = Math.floor(c.width / 1.6);
        const txt = cell.length > maxChars ? `${cell.slice(0, maxChars - 1)}.` : cell;
        this.text(txt, c.align === 'right' ? x + c.width - 1.5 : x + 1.5, this.y + 3.9, { size: 8.2, bold, align: c.align === 'right' ? 'right' : 'left' });
        x += c.width;
      });
      this.doc.setDrawColor(...LINE);
      this.doc.setLineWidth(0.15);
      this.doc.line(M, this.y + rowH, M + cols.reduce((s, c) => s + c.width, 0), this.y + rowH);
      this.y += rowH;
    });
    this.y += 4;
  }
  image(cap: CaptureResult, x: number, y: number, w: number, h: number) {
    this.doc.addImage(cap.dataUrl, 'PNG', x, y, w, h, undefined, 'FAST');
    this.doc.setDrawColor(...LINE);
    this.doc.setLineWidth(0.2);
    this.doc.rect(x, y, w, h);
  }
  private placed: Array<[number, number, number, number]> = [];
  resetLabels() {
    this.placed = [];
  }
  label(s: string, x: number, y: number) {
    const d = this.doc;
    d.setFontSize(6.5);
    d.setFont('helvetica', 'normal');
    const tw = d.getTextWidth(pdfSafe(s));
    const rect: [number, number, number, number] = [x + 1.2, y - 2.6, x + 3.2 + tw, y + 1];
    if (this.placed.some((r) => rect[0] < r[2] && rect[2] > r[0] && rect[1] < r[3] && rect[3] > r[1])) {
      d.setFillColor(...ACCENT);
      d.circle(x, y, 0.6, 'F');
      return;
    }
    this.placed.push(rect);
    d.setFillColor(20, 23, 28);
    d.roundedRect(x + 1.2, y - 2.6, tw + 2, 3.6, 0.6, 0.6, 'F');
    d.setTextColor(235, 238, 242);
    d.text(pdfSafe(s), x + 2.2, y - 0.1);
    d.setFillColor(...ACCENT);
    d.circle(x, y, 0.6, 'F');
  }
  finish(disclaimer: string, logo: RasterLogo | null, logoDark: RasterLogo | null) {
    const total = this.doc.getNumberOfPages();
    const t = strings();
    for (let i = 1; i <= total; i++) {
      this.doc.setPage(i);
      if (logo) {
        // Faint, centred watermark on every page.
        const w = 170;
        const h = (w * logo.height) / logo.width;
        const d = this.doc as jsPDF & { GState: new (o: { opacity: number }) => unknown; setGState: (g: unknown) => void };
        d.setGState(new d.GState({ opacity: 0.07 }));
        d.addImage(logo.dataUrl, 'PNG', (PAGE_W - w) / 2, (PAGE_H - h) / 2 + 6, w, h, 'petors-wm', 'FAST');
        d.setGState(new d.GState({ opacity: 1 }));
      }
      if (logoDark) {
        const h = 4.2;
        const w = (h * logoDark.width) / logoDark.height;
        this.doc.addImage(logoDark.dataUrl, 'PNG', PAGE_W - M - w, PAGE_H - M + 2.9, w, h, 'petors-small', 'FAST');
      }
      this.doc.setDrawColor(...LINE);
      this.doc.setLineWidth(0.2);
      this.doc.line(M, PAGE_H - M + 2, PAGE_W - M, PAGE_H - M + 2);
      this.text(disclaimer, M, PAGE_H - M + 6, { size: 7.5, color: DIM });
      this.text(t.report.page(i, total), PAGE_W - M - (logoDark ? 26 : 0), PAGE_H - M + 6, { size: 7.5, color: DIM, align: 'right' });
    }
  }
}

async function capture(view: 'perspective' | 'top' | 'side' | 'front', w: number, h: number): Promise<CaptureResult | null> {
  if (!captureApi.capture) return null;
  return captureApi.capture({ view, width: w, height: h });
}

/** Build the project PDF report. Requires the 3D viewport to be mounted (for images). */
/** `acoustics: false` (simple mode) leaves out acoustic results, the colour legend and the disclaimer. */
export async function buildPdfReport(p: Project, resolve: ModelResolver, opts: { acoustics: boolean } = { acoustics: true }): Promise<Blob> {
  const t = strings();
  const r = t.report;
  const R = new Report(`${p.name}${p.location ? ` - ${p.location}` : ''}`, `ConcertPro - ${r.title}`);
  const imgW = PAGE_W - 2 * M;

  // Images first (one capture at a time).
  const persp = await capture('perspective', 2000, 1250);
  const plan = await capture('top', 2400, Math.round((2400 * 150) / imgW));
  const side = await capture('side', 2400, Math.round((2400 * 120) / imgW));

  // ---- Cover ----
  R.chrome();
  R.text(r.title.toUpperCase(), M, M + 16, { size: 9, bold: true, color: ACCENT });
  R.text(p.name || t.start.untitled, M, M + 28, { size: 22, bold: true });
  const info: Array<[string, string]> = [
    [r.project, p.name],
    [r.location, p.location || '-'],
    [r.date, p.date ? new Date(`${p.date}T12:00:00`).toLocaleDateString('nb-NO', { day: 'numeric', month: 'long', year: 'numeric' }) : '-'],
    [r.room, p.room.type === 'indoor' ? r.indoorRoom(p.room.width, p.room.depth, p.room.height) : `${r.outdoorRoom} (${n(p.room.width, 0)} x ${n(p.room.depth, 0)} m)`],
    [r.temperature, `${n(p.environment.temperatureC, 1)} °C  (c = ${n(speedOfSound(p.environment.temperatureC), 1)} m/s)`],
    [r.generated, new Date().toLocaleString('nb-NO', { dateStyle: 'medium', timeStyle: 'short' })],
  ];
  let y = M + 42;
  for (const [k, v] of info) {
    R.text(k, M, y, { size: 8, color: DIM });
    y = R.wrapped(v, M + 26, y, 80, 9.5) + 2.4;
  }
  if (p.notes) {
    y += 3;
    R.text(r.notesTitle, M, y, { size: 8, color: DIM });
    y = R.wrapped(p.notes, M + 26, y, 80, 9);
  }
  // Disclaimer box
  if (opts.acoustics) {
  R.doc.setFillColor(253, 246, 232);
  R.doc.setDrawColor(...ACCENT);
  R.doc.setLineWidth(0.3);
  R.doc.roundedRect(M, PAGE_H - M - 30, 110, 16, 1, 1, 'FD');
  R.wrapped(t.disclaimer, M + 4, PAGE_H - M - 23.5, 102, 9, [90, 60, 10]);
  }
  if (persp) R.image(persp, M + 118, M + 10, PAGE_W - 2 * M - 118, (PAGE_W - 2 * M - 118) / 1.6);

  // ---- Plan ----
  if (plan) {
    R.newPage(r.plan);
    const h = (imgW * plan.height) / plan.width;
    R.image(plan, M, R.y, imgW, h);
    const sx = imgW / plan.width;
    R.resetLabels();
    const prio = ['array', 'audience', 'listener', 'foh', 'speaker'];
    const labelled = p.objects.filter((o) => o.visible && prio.includes(o.kind)).sort((a, b) => prio.indexOf(a.kind) - prio.indexOf(b.kind));
    for (const o of labelled) {
      const pt = plan.project(o.position);
      if (!pt) continue;
      R.label(o.name, M + pt[0] * sx, R.y + pt[1] * sx);
    }
    R.y += h + 4;
    if (opts.acoustics) drawLegend(R, p);
  }

  // ---- Side ----
  if (side) {
    R.newPage(r.side);
    const h = (imgW * side.height) / side.width;
    R.image(side, M, R.y, imgW, h);
    const sx = imgW / side.width;
    R.resetLabels();
    for (const o of p.objects) {
      if (!o.visible || (o.kind !== 'array' && o.kind !== 'speaker' && o.kind !== 'listener')) continue;
      const pt = side.project(o.position);
      if (pt) R.label(o.name, M + pt[0] * sx, R.y + pt[1] * sx);
    }
    R.y += h + 4;
  }

  // ---- Equipment ----
  R.newPage(r.equipment);
  const eq = equipmentList(p, resolve);
  R.table(
    [
      { header: r.model, width: 92 },
      { header: r.category, width: 46 },
      { header: r.qty, width: 22, align: 'right' },
      { header: r.unitWeight, width: 30, align: 'right' },
      { header: r.totalWeight, width: 34, align: 'right' },
    ],
    [
      ...eq.rows.map((row) => [row.model ? `${row.model.manufacturer ? `${row.model.manufacturer} ` : ''}${row.model.name}` : row.modelId, row.model ? t.categories[row.model.category] : '-', String(row.qty), `${n(row.unitWeight, 1)} kg`, `${n(row.totalWeight, 1)} kg`]),
      [r.sum, '', String(eq.totalQty), '', `${n(eq.totalWeight, 1)} kg`],
    ],
    r.equipment,
    { boldLast: true },
  );
  R.wrapped(r.noWeightNote, M, R.y, 220, 8, DIM);
  R.y += 6;

  const arrays = arrayRows(p, resolve);
  if (arrays.length) {
    R.heading(r.arrays);
    R.table(
      [
        { header: r.item, width: 34 },
        { header: r.model, width: 52 },
        { header: r.qty, width: 16, align: 'right' },
        { header: t.props.mode, width: 18 },
        { header: 'X / Z (m)', width: 26, align: 'right' },
        { header: 'Y (m)', width: 14, align: 'right' },
        { header: t.props.bottomHeight, width: 20, align: 'right' },
        { header: `${t.props.yaw} / ${t.props.tilt}`, width: 26, align: 'right' },
        { header: t.props.splays, width: 63 },
      ],
      arrays.map((a) => [
        a.name,
        a.model,
        String(a.count),
        a.mode === 'flown' ? t.props.flown : t.props.ground,
        `${n(a.position[0], 2)} / ${n(a.position[2], 2)}`,
        n(a.position[1], 2),
        n(a.bottom, 2),
        `${n(a.yaw, 1)}° / ${n(a.topTilt, 1)}°`,
        a.splays.map((s) => n(s, 1)).join(' '),
      ]),
      r.arrays,
    );
  }

  const others = otherItems(p);
  if (others.length) {
    R.heading(r.otherItems);
    R.table(
      [
        { header: r.item, width: 50 },
        { header: r.qty, width: 18, align: 'right' },
        { header: t.props.name, width: 201 },
      ],
      others.map((o) => [t.kinds[o.kind], String(o.names.length), o.names.join(', ')]),
      r.otherItems,
    );
  }

  // ---- Acoustics ----
  if (opts.acoustics) {
  R.newPage(r.acoustics);
  R.wrapped(t.disclaimer, M, R.y, 240, 9, [140, 90, 10]);
  R.y += 6;
  R.text(`${r.filterNote(t.results.filter[p.settings.sourceFilter])} · ${t.project.resolution}: ${n(p.settings.heatmapResolution, 1)} m · c = ${n(speedOfSound(p.environment.temperatureC), 1)} m/s`, M, R.y, { size: 8.5, color: DIM });
  R.y += 6;
  const zs = zoneSummaries(p, resolve);
  if (zs.length) {
    R.heading(t.results.zones);
    R.table(
      [
        { header: r.zone, width: 60 },
        { header: `${t.results.target} (dB)`, width: 26, align: 'right' },
        { header: `${t.results.min} (dB)`, width: 26, align: 'right' },
        { header: `${t.results.mean} (dB)`, width: 26, align: 'right' },
        { header: `${t.results.max} (dB)`, width: 26, align: 'right' },
        { header: `${t.results.spread} (dB)`, width: 30, align: 'right' },
        { header: `${t.results.deviation} (dB)`, width: 28, align: 'right' },
        { header: t.results.within, width: 30, align: 'right' },
      ],
      zs.map((z) =>
        z.stats
          ? [z.name, n(z.target, 0), n(z.stats.min, 1), n(z.stats.mean, 1), n(z.stats.max, 1), `±${n(z.stats.spread, 1)}`, n(z.stats.deviation, 1, true), `${n(z.stats.withinTarget * 100, 0)} %`]
          : [z.name, n(z.target, 0), '-', '-', '-', '-', '-', '-'],
      ),
      r.acoustics,
    );
  }

  const delays = listenerDelays(p, resolve);
  for (const d of delays) {
    R.heading(`${r.delay}: ${d.name}  (${t.results.atListener.toLowerCase()} ${n(d.total, 1)} dB)`);
    R.table(
      [
        { header: t.results.source, width: 62 },
        { header: t.props.role, width: 32 },
        { header: `${t.results.distance} (m)`, width: 26, align: 'right' },
        { header: `${t.results.arrival} (ms)`, width: 30, align: 'right' },
        { header: `${t.results.level} (dB)`, width: 26, align: 'right' },
        { header: `${t.results.current} (ms)`, width: 28, align: 'right' },
        { header: `${t.results.suggested} (ms)`, width: 30, align: 'right' },
      ],
      d.rows.map((row) => [row.name, t.roles[row.role], n(row.distance, 2), n(row.arrivalMs, 2), n(row.level, 1), n(row.currentDelayMs, 2), row.suggestedDelayMs === null ? '-' : n(row.suggestedDelayMs, 2)]),
      r.delay,
    );
  }
  if (delays.length) R.wrapped(t.results.suggestionHint, M, R.y, 240, 8, DIM);
  }

  const [logo, logoDark] = await Promise.all([rasterLogo(200).catch(() => null), rasterLogo(80, '#5d6472').catch(() => null)]);
  R.finish(opts.acoustics ? t.disclaimer : '', logo, logoDark);
  return R.doc.output('blob');
}

function drawLegend(R: Report, p: Project) {
  if (!p.objects.some((o) => o.kind === 'audience')) return;
  const range = heatmapRange(useResults.getState().zones, p.settings.heatmapRange);
  const x = M, y = R.y, w = 80, h = 3.5;
  const steps = 40;
  for (let i = 0; i < steps; i++) {
    const [r, g, b] = viridis(i / (steps - 1));
    R.doc.setFillColor(r, g, b);
    R.doc.rect(x + (w * i) / steps, y, w / steps + 0.05, h, 'F');
  }
  R.text(`${strings().results.legend}`, x + w + 4, y + 3, { size: 8, color: DIM });
  R.text(n(range.min, 0), x, y + h + 3.5, { size: 7.5, color: DIM });
  R.text(n(range.max, 0), x + w, y + h + 3.5, { size: 7.5, color: DIM, align: 'right' });
  R.y += 12;
}
