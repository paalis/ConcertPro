# ConcertPro – plan

Web-based 3D tool for designing loudspeaker systems for concerts and festivals.
Single user (sound engineer at Petors AS), desktop first, tablet usable.
Function and precision over breadth. No backend in v1.

## Stack

| Concern | Choice | Notes |
|---|---|---|
| Build | Vite 7 | static output in `dist/`, Vercel-ready |
| UI | React 19 + TypeScript (strict) | |
| 3D | three.js + @react-three/fiber 9 + @react-three/drei 10 | |
| State | Zustand 5 + Immer | own snapshot history for undo/redo |
| Schema | Zod 3 | project file validation + migrations |
| Persistence | idb-keyval (IndexedDB) | autosave + project list + user library |
| Styling | Tailwind CSS 4 (`@tailwindcss/vite`) | design tokens in `src/index.css` |
| Tests | Vitest | pure logic: acoustics, schema, geometry, store |
| Cloud (optional) | Firebase Auth (e-mail link) + Firestore | see docs/FIREBASE.md; lazy-loaded |
| PDF | jsPDF | built-in Helvetica covers æøå (WinAnsi) |
| Lint | ESLint 9 flat config + typescript-eslint | |

Deviations from the suggested stack: none in substance. Versions are pinned to
the latest *well-established* majors (TypeScript 5.9, Vite 7, Vitest 3, Zod 3,
ESLint 9) rather than the very newest releases, to avoid churn in tooling APIs.
Immer is added to make immutable updates and history snapshots cheap and safe.

## Architecture

```
src/
  i18n/            nb.ts (all UI strings, Norwegian bokmål), index.ts (useT)
  model/           types + zod schema, migrations, factories, defaults
    schema.ts        Project / SceneObject / SpeakerModel schemas (zod)
    migrate.ts       migrateProject(raw) → Project (schemaVersion based)
    factories.ts     createSpeaker(), createArray(), createZone() …
    library.ts       built-in generic speaker models
    example.ts       example festival project
  geometry/        pure math: vectors, orientation, array layout, mirroring, bounds
  acoustics/       pure acoustic estimation + web worker (see ACOUSTICS.md)
  store/
    project.ts     Zustand store: project, selection, history (undo/redo), actions
    ui.ts          view/tool/panel state (not persisted in project)
    persistence.ts IndexedDB: autosave, project index, user library
  scene/           R3F components: Viewport, CameraRig, Room, objects, cones, heatmap, gizmo
  ui/              panels: TopBar, ObjectList, Library, Properties, Results, ModelEditor, StartScreen
  export/          png.ts (capture), pdf.ts (report)
```

Data flow: UI and gizmo dispatch actions on the project store → store applies an
Immer recipe and pushes the previous snapshot on the undo stack (drags use
`beginTransient/endTransient` so a whole drag is one undo step) → React/R3F
re-render; a debounced subscriber autosaves to IndexedDB; an acoustics hook
posts the relevant subset of the project to the worker and stores the result.

## Data model (schemaVersion 1)

Units: m, degrees, dB SPL, ms. Y up. Origin at stage edge centre, floor level.
+Z towards audience, +X audience right.

```ts
Project {
  schemaVersion: 1
  id, name, location, date (YYYY-MM-DD), notes, createdAt, updatedAt
  room: Room
  environment: { temperatureC }
  settings: { snapTranslate, snapRotate, gridVisible, coneLength,
              heatmapResolution, haasOffsetMs, sourceFilter,
              heatmapRange: { auto, min, max } }
  models: SpeakerModel[]        // user models used by this project (embedded copy)
  objects: SceneObject[]
  groups: { id, name }[]
  selectedListenerId?: string
}

Room =
  | { type: 'indoor',  width, depth, height, behindStage }   // box; behindStage = m from back wall to origin
  | { type: 'outdoor', width, depth, behindStage }           // open ground, size only for grid/display
  // backlog: { type: 'polygon', points: [x,z][], height } and { type: 'glb', assetId, transform }

ObjectBase { id, kind, name, position: [x,y,z], rotation: { yaw, tilt, roll },
             groupId: string | null, locked, visible }

SceneObject (discriminated on kind) =
  speaker   { modelId, gain, delayMs, role, muted }
  array     { modelId, count, splays: number[], mode: 'flown' | 'ground', gain, delayMs, role, muted }
  platform  { variant: 'stage' | 'riser', width, depth, height }
  truss     { length, section }                // horizontal truss span
  rigpoint  { }                                // hanging point marker
  stand     { height }
  foh       { width, depth, height }
  stagebox  { }
  audience  { width, depth, listenerHeight, targetSpl }
  listener  { earHeight }

SpeakerModel { id, name, manufacturer, category, shape: 'box' | 'trapezoid',
               width, height, depth, weightKg, coverageH, coverageV,
               spl1m, directivity: 'wide' | 'omni' | 'cardioid', notes, builtin }
category = 'top' | 'sub' | 'monitor' | 'sidefill' | 'frontfill' | 'delay' | 'lineArrayModule'
```

Model resolution order: built-in library → project `models` → global user
library. When a user model is placed, a copy is embedded into the project so the
project file is self-contained. Importing a project adds its embedded models to
the global user library if missing.

Migration: `migrateProject(raw)` reads `schemaVersion` (missing ⇒ 0), runs
step functions `v0→v1→…` and validates with Zod at the end. Every schema change
bumps the version and adds a step + test.

Persistence keys (IndexedDB via idb-keyval):
`cp:index` (list of {id, name, updatedAt}), `cp:project:<id>`, `cp:last`,
`cp:library` (user models).

## Milestones

| | Scope |
|---|---|
| M0 | Docs (this file, ACOUSTICS.md, CLAUDE.md), scaffolding, lint/test/CI, Vercel-ready build |
| M1 | 3D editor: camera + views, grid, room (indoor/outdoor), selection, gizmo + snapping, properties, undo/redo, autosave, JSON import/export |
| M2 | Speaker library + speaker objects, aiming, coverage cones, duplicate/mirror, user model editor (import/export JSON) |
| M3 | Line arrays (flown/ground stack), stage/risers, truss + rig points, stands, FOH, stagebox |
| M4 | Audience zones + listening positions, acoustics engine + tests, heatmap (worker), results panel, delay table |
| M5 | PNG export (selectable resolution), PDF report |
| M6 | Design pass, shortcuts, touch, performance, example project, README with screenshots, deploy config |

## Status / notes after v1

* Performance: `frameloop="demand"`, memoised object views, plain 1px edges for
  unselected objects (fat outlines only when selected/hovered), heatmap in a
  worker with latest-request-wins. ~300 objects stay interactive.
* Example project: `src/model/example.ts` (generic models only).
* The PDF uses jsPDF's built-in Helvetica (WinAnsi); text is sanitised by
  `pdfSafe()`. Embedding a TTF would allow full Unicode later.

* 3D display models (schemaVersion 2): `SpeakerModel.mesh = { src, rotationY }`, GLB fitted to the
  model's width × height × depth (display only). Uploaded files are stored in IndexedDB
  (`cp:asset:<sha256>`) and are not part of the project file or cloud sync yet – shared
  users see the box. Shipping files under `public/models/meshes/` works for everyone.

## Backlog (not built, but not blocked)

Polygon floor plan, GLB venue import (Room union is open for both), cable/power/
Dante topology (objects have ids + groups to hang connections on), frequency
dependent modelling and real directivity data (`SpeakerModel` can gain optional
`balloon` data; acoustics functions take a model, not raw numbers), Supabase sync
+ login – superseded: Firebase sync and sharing implemented, see docs/FIREBASE.md; iOS app.
