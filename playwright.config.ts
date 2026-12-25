import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.PORT ?? 4173), ci = !!process.env.CI;
const gpu = { launchOptions: { args: ['--ignore-gpu-blocklist', '--enable-gpu'] } };
export default defineConfig({
  testDir: 'tests/e2e', outputDir: `reports/e2e-output/${port}`, snapshotPathTemplate: 'tests/e2e/screens/{arg}-{projectName}{ext}',
  fullyParallel: true, workers: ci ? 2 : 4, retries: ci ? 1 : 0, forbidOnly: ci, timeout: 60_000, expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { outputFolder: `reports/e2e/${port}`, open: 'never' }]],
  use: { baseURL: `http://localhost:${port}`, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: { command: `node tools/serve.mjs ${port}`, url: `http://localhost:${port}`, reuseExistingServer: false },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], ...gpu, viewport: { width: 1440, height: 900 } } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] }, testIgnore: /visual|contrast/ },
    { name: 'webkit', timeout: 150_000, use: { ...devices['Desktop Safari'] }, testIgnore: /visual|contrast/ },
    { name: 'android', use: { ...devices['Pixel 7'], ...gpu } },
    { name: 'iphone', use: { ...devices['iPhone 14'] }, testIgnore: /visual|contrast/ },
  ],
});
