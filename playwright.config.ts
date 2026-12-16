import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  testIgnore: ["**/rumbo-auth.spec.ts"],
  timeout: 45_000,
  retries: 0,
  use: {
    baseURL: "http://127.0.0.1:5173",
    channel: "chrome",
    headless: true,
    viewport: { width: 1280, height: 800 },
  },
  webServer: [
    {
      command: "bun --no-env-file run apps/api/src/index.ts",
      url: "http://127.0.0.1:3001/api/v1/health",
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        PORT: "3001",
        AUTH_ENABLED: "false",
      },
    },
    {
      command: "bun run --cwd apps/web dev -- --host 127.0.0.1 --port 5173",
      url: "http://127.0.0.1:5173",
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        VITE_API_URL: "http://127.0.0.1:3001",
        VITE_AUTH_ENABLED: "false",
      },
    },
  ],
});
