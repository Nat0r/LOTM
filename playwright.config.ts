import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:4197";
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
    },
    reuseExistingServer: false,
  },
});
