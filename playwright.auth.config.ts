import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "@playwright/test";

function readDotEnv(): Record<string, string> {
  const envPath = resolve(".env");
  if (!existsSync(envPath)) return {};
  const values: Record<string, string> = {};
  for (const line of readFileSync(envPath, "utf-8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    values[key] = value;
  }
  return values;
}

const dotEnv = readDotEnv();
const clerkSecretKey = process.env.CLERK_SECRET_KEY ?? dotEnv.CLERK_SECRET_KEY ?? "";
const clerkPublishableKey =
  process.env.CLERK_PUBLISHABLE_KEY ?? dotEnv.CLERK_PUBLISHABLE_KEY ?? "";
const viteClerkPublishableKey =
  process.env.VITE_CLERK_PUBLISHABLE_KEY ??
  dotEnv.VITE_CLERK_PUBLISHABLE_KEY ??
  clerkPublishableKey;
const mcpInternalSecret =
  process.env.MCP_INTERNAL_SECRET ?? dotEnv.MCP_INTERNAL_SECRET ?? "";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/rumbo-auth.spec.ts",
  timeout: 60_000,
  retries: 0,
  use: {
    baseURL: "http://127.0.0.1:5174",
    channel: "chrome",
    headless: true,
    viewport: { width: 1280, height: 800 },
  },
  webServer: [
    {
      command: "bun --no-env-file run apps/api/src/index.ts",
      url: "http://127.0.0.1:3002/api/v1/health",
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        PORT: "3002",
        AUTH_ENABLED: "true",
        CLERK_SECRET_KEY: clerkSecretKey,
        CLERK_PUBLISHABLE_KEY: clerkPublishableKey,
        MCP_INTERNAL_SECRET: mcpInternalSecret,
      },
    },
    {
      command: "bun run --cwd apps/web dev -- --host 127.0.0.1 --port 5174",
      url: "http://127.0.0.1:5174",
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        VITE_API_URL: "http://127.0.0.1:3002",
        VITE_AUTH_ENABLED: "true",
        VITE_CLERK_PUBLISHABLE_KEY: viteClerkPublishableKey,
      },
    },
  ],
});
