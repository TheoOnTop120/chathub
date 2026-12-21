import process from "node:process";
import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL || "http://localhost:5173";
const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: "./e2e",
  // Les projets desktop et mobile tournent séquentiellement : chacun démarre
  // ses propres serveurs webServer (Vite + API sur ports dédiés). Le parallelisme
  // inter-projets provoquerait des conflits de ports.
  fullyParallel: false,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? "github" : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      // Appareil Chromium avec tactile : évite d'exiger WebKit en CI.
      name: "mobile",
      use: { ...devices["Pixel 5"] },
    },
  ],
  webServer: [
    {
      command: "node server/index.mjs",
      url: "http://127.0.0.1:3099/api/health",
      reuseExistingServer: true,
      timeout: 60_000,
      env: {
        PORT: "3099",
        HOST: "127.0.0.1",
        DATABASE_PATH: ":memory:",
        COOKIE_SECURE: "false",
        CORS_ORIGINS: "http://localhost:5173,http://127.0.0.1:3099",
        ADMIN_EMAIL: "admin@chathub.test",
        ADMIN_PASSWORD: "mot-de-passe-admin-de-test-2026",
        AUTH_RATE_LIMIT_MAX: "200",
        TEST_MODE: "true",
      },
    },
    {
      command: "npm run dev",
      url: baseURL,
      reuseExistingServer: true,
      timeout: 60_000,
      env: {
        VITE_API_PROXY_TARGET: "http://127.0.0.1:3099",
      },
    },
  ],
});
