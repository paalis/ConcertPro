# Cloud sync and sharing (Firebase)

ConcertPro stays **local-first**: every project lives in IndexedDB and works
offline. When Firebase is configured and the user signs in, a project can be
stored in the cloud, synced between devices and shared with other people by
e-mail address.

## Model

* **Auth:** Firebase Authentication, *e-mail link* (passwordless). Only verified
  e-mail addresses get access (`email_verified` in the rules).
* **Firestore:** one document per project in `projects/{projectId}`:

  | field | |
  |---|---|
  | `json` | the project file (same format as the JSON export), < ~900 kB |
  | `name`, `location`, `updatedAt`, `updatedBy` | list metadata |
  | `ownerId`, `ownerEmail` | the owner (cannot be changed) |
  | `editors`, `viewers` | lower-cased e-mail addresses with access |
  | `rev` | revision, +1 per save (optimistic concurrency) |

* **Roles:** owner (everything, incl. sharing and delete), editor (save
  content), viewer (read only – the editor is locked). Mirrors
  `firestore.rules` ↔ `src/cloud/sharing.ts` (`roleFor`).
* **Sync** (`src/cloud/engine.ts`): local edits mark the project dirty and are
  pushed ~1 s after editing stops, in a transaction that requires the remote
  `rev` to be unchanged. Remote changes arrive live (`onSnapshot`) and are
  applied when there are no local unsynced edits; otherwise the user chooses
  *keep mine / use cloud version / save mine as a copy*. Offline edits are pushed
  when the browser comes back online. Sync bookkeeping (`rev`, `dirty`, `role`)
  is stored per project in IndexedDB (`cp:sync:<id>`), outside the project file,
  so the project schema is unchanged.
* **Sharing:** the owner adds e-mail addresses as editor/viewer. ConcertPro does
  not send e-mail itself; the dialog offers *copy link* (`/?p=<id>`) and a
  `mailto:` invitation. The recipient signs in with that address and opens the
  link (or finds it under *Skyprosjekter* on the start screen).

## Setup (one-off)

1. Create a project in the [Firebase console](https://console.firebase.google.com/).
2. **Authentication → Sign-in method:** enable *Email/Password* and turn on
   *Email link (passwordless sign-in)*.
3. **Authentication → Settings → Authorized domains:** add `concertpro.vercel.app`
   (and any custom domain).
4. **Firestore Database:** create a database (production mode, region e.g.
   `europe-north1`).
5. Deploy the rules from this repo:
   ```bash
   npx firebase deploy --only firestore:rules --project <firebase-project-id>
   ```
6. **Project settings → Your apps → Web app:** copy the config and set these
   environment variables in Vercel (Project → Settings → Environment Variables),
   then redeploy:
   `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`,
   `VITE_FIREBASE_APP_ID`. For local development put them in `.env.local`
   (see `.env.example`).

The web config is not a secret; the security rules protect the data. Without
the variables, all cloud UI is hidden and the app works exactly as before.

## Local development and tests

```bash
npm run emulators                                  # auth + firestore emulators (needs Java)
VITE_FIREBASE_EMULATOR=1 npm run dev               # app against the emulators
npm run test:rules                                 # security rules tests in the emulator
```

With the emulator, sign-in links are not e-mailed; read them from
`http://127.0.0.1:9099/emulator/v1/projects/demo-concertpro/oobCodes`.

Unit tests for the sync engine use an in-memory backend
(`src/cloud/memoryBackend.ts`) that enforces the same access rules.
