import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const alias = { '@': fileURLToPath(new URL('.', import.meta.url)).replace(/[\\/]$/, '') };
export default defineConfig({
  test: {
    coverage: { provider: 'v8', include: ['lib/**', 'components/**', 'app/**/*.tsx'], reporter: ['text', 'html'], reportsDirectory: 'reports/coverage', thresholds: { 'lib/engine/**': { statements: 95, branches: 85 } } },
    projects: [
      { resolve: { alias }, test: { name: 'unit', testTimeout: 30_000, environment: 'node', include: ['tests/unit/**/*.test.ts'] } },
      { resolve: { alias }, oxc: { jsx: { runtime: 'automatic' } }, test: { name: 'component', environment: 'jsdom', include: ['tests/component/**/*.test.tsx'], setupFiles: ['tests/component/setup.ts'] } },
    ],
  },
});
