import { defineConfig } from 'vitest/config';

// Firestore security rules tests. Run inside the emulator: `npm run test:rules`.
export default defineConfig({
  test: { environment: 'node', include: ['tests/rules/**/*.test.ts'], testTimeout: 20000, fileParallelism: false },
});
