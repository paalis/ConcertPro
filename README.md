# ConcertPro

Nettbasert 3D-verktøy for å prosjektere høyttaleranlegg til konserter og festivaler.
Laget for lydteknikere: presise numeriske felt, line arrays med splay per modul,
dekningskjegler, SPL-heatmap over publikumsområder, delay-tabell og PDF-rapport.

> **Veiledende beregning. Erstatter ikke produsentens prediksjonsprogram eller måling på stedet.**
> Ingen belastnings- eller riggsikkerhetsberegninger.

![Editor med eksempelprosjekt](docs/screenshots/editor.jpg)

| Plan med heatmap | Startskjerm |
|---|---|
| ![Plan](docs/screenshots/plan.jpg) | ![Start](docs/screenshots/start.jpg) |

## Funksjoner

Appen har to moduser (bryter i toppmenyen, huskes per bruker):

- **Enkel** (standard): 3D-plassering av høyttalere og scene-elementer, og en utstyrsliste med antall og vekt som oppdateres mens du jobber – «hva må vi ta med». PDF med plantegning, sidevisning, 3D-bilde og utstyrsliste.
- **Avansert**: alt under, inkludert dekningskjegler, SPL-heatmap, resultater og delay-tabell.


- **Rom:** innendørs (bredde × dybde × høyde) eller utendørs flate; mål kan endres når som helst.
- **Scene-elementer:** scene/podier, truss, hengepunkter, stativ, FOH, stagebox, publikumsområder, lytteposisjoner.
- **Utstyrsbibliotek:** generiske innebygde modeller + egne modeller (editor, import/eksport som JSON). Egne modeller bygges inn i prosjektfilen. Hver modell kan ha en 3D-fil (GLB) som vises i stedet for boksen; uten fil vises en boks med riktige mål.
- **Redigering:** orbit/pan/zoom (mus og touch), perspektiv/topp/side/front, gizmo med snapping, egenskapspanel, objektliste, flervalg, grupper, dupliser, speilvend rundt senterlinjen, angre/gjør om, hurtigtaster (`?` i appen).
- **Line arrays:** hengt (trimpunkt) eller stacket, N moduler, splay per modul, samlet tilt, dekning per modul.
- **Akustikk (estimat):** punktkilder, H/V off-axis-demping, inkoherent sum, heatmap (Web Worker, viridis), min/snitt/maks/variasjon/avvik per sone, delay-tabell med forslag. Se [docs/ACOUSTICS.md](docs/ACOUSTICS.md).
- **Eksport:** PNG i valgfri oppløsning, PDF-rapport på norsk, prosjekt som JSON.
- **Lagring:** automatisk i nettleseren (IndexedDB), prosjektliste på startsiden.
- **Sky og deling (valgfritt):** innlogging med e-postlenke (Firebase), synk mellom enheter, deling med andre som redigerer eller leser. Fungerer også frakoblet. Oppsett: [docs/FIREBASE.md](docs/FIREBASE.md).

## Utvikling

```bash
npm install
npm run dev
```

```bash
npm run typecheck && npm run lint && npm test && npm run build
```

Stack: Vite, React 19, TypeScript (strict), three.js / React Three Fiber / drei, Zustand + Immer,
Zod, idb-keyval, Tailwind CSS 4, Vitest, jsPDF. Arkitektur og datamodell: [docs/PLAN.md](docs/PLAN.md).
Konvensjoner: [CLAUDE.md](CLAUDE.md). All UI-tekst ligger i `src/i18n/nb.ts`.

## Deploy

Statisk build (`dist/`). `vercel.json` er satt opp: koble repoet til Vercel, eller `npx vercel --prod`.

## Koordinater og enheter

Meter, grader, dB SPL, millisekunder. Y opp. Origo midt på scenekanten på gulvnivå,
+Z mot publikum, +X mot publikums høyre.
