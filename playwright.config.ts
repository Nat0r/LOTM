import { defineConfig } from "@playwright/test";
import { randomUUID } from "node:crypto";
const baseURL = "http://127.0.0.1:4197";
process.env.TEST_TOKEN ??= randomUUID();
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  workers: 1,
  timeout: 30000,
  use: {
    baseURL,
    channel: process.env.PW_CHANNEL || "chrome",
    viewport: { width: 1366, height: 768 },
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node server/index.ts",
    url: baseURL,
    env: {
      PORT: "4197",
      HOST: "127.0.0.1",
      DB_PATH: ":memory:",
      ADMIN_TOKEN: process.env.TEST_TOKEN,
    },
    reuseExistingServer: false,
  },
});
