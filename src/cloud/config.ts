export interface FirebaseEnvConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  /** Use local emulators (dev/testing). */
  emulator: boolean;
}

/** Firebase web config from Vite env vars. Cloud features are hidden when missing. */
export function firebaseConfig(): FirebaseEnvConfig | null {
  const env = import.meta.env;
  const emulator = env.VITE_FIREBASE_EMULATOR === '1';
  const projectId = env.VITE_FIREBASE_PROJECT_ID ?? (emulator ? 'demo-concertpro' : undefined);
  const apiKey = env.VITE_FIREBASE_API_KEY ?? (emulator ? 'demo-key' : undefined);
  if (!projectId || !apiKey) return null;
  return {
    apiKey,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN ?? `${projectId}.firebaseapp.com`,
    projectId,
    appId: env.VITE_FIREBASE_APP_ID ?? '',
    emulator,
  };
}
