import { defineConfig, devices } from "@playwright/test";

const PORTA = process.env.E2E_PORT ?? "3200";

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global.setup.ts",
  workers: 1,
  use: { baseURL: `http://localhost:${PORTA}`, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npm run dev -- -p ${PORTA}`,
    url: `http://localhost:${PORTA}/entrar`,
    reuseExistingServer: false,
    stdout: "pipe",
    stderr: "pipe",
    timeout: 120_000,
  },
});
