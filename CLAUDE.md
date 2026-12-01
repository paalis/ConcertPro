# ConcertPro – notes for Claude

3D web tool for designing PA systems (concerts/festivals). See `docs/PLAN.md`
(architecture, data model, milestones) and `docs/ACOUSTICS.md` (the estimate
model; keep it in sync with `src/acoustics/`).

## Commands

```bash
npm install
npm run dev         # Vite dev server
npm run typecheck   # tsc -b --noEmit equivalent
npm run lint        # eslint
npm test            # vitest run
npm run build       # typecheck + vite build → dist/
npm run test:rules  # Firestore rules tests in the emulator (needs Java)
```

Run `typecheck`, `lint`, `test` and `build` before every commit.

## Conventions

* Code, comments, commit messages: English. **All UI text: Norwegian bokmål, only
  in `src/i18n/nb.ts`** – never hard-code user-visible strings in components.
* Units: metres, degrees, dB SPL, milliseconds. Y up, origin at stage edge centre
  on the floor, +Z towards the audience, +X audience right.
* Rotation is `{ yaw, tilt, roll }` in degrees; three.js Euler is
  `new Euler(-tilt, yaw, roll, 'YXZ')` (see `src/geometry/orientation.ts`).
* Project file changes: bump `SCHEMA_VERSION`, add a migration step in
  `src/model/migrate.ts`, add a test.
* Pure logic (acoustics, geometry, schema) lives outside React and is unit tested.
* Store mutations go through actions in `src/store/project.ts` so undo/redo works.
  Continuous edits (gizmo drags, slider scrubs) use `beginTransient`/`endTransient`.
* Never invent manufacturer data. Built-in models are generic and labelled so.
* Always show the disclaimer «Veiledende beregning. Erstatter ikke produsentens
  prediksjonsprogram eller måling på stedet.» with acoustic results. No rigging
  or load-safety claims.
* Cloud access rules live in `firestore.rules`, `src/cloud/sharing.ts` and
  `src/cloud/memoryBackend.ts` – change all three together and run `test:rules`.
* TypeScript strict; no `any` unless justified in a comment.
