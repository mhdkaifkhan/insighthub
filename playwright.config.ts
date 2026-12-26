import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  timeout: 45000,
  use: {
    baseURL: "http://localhost:3137",
    browserName: "chromium",
    channel: process.platform === "win32" ? "msedge" : undefined,
    viewport: { width: 1440, height: 1000 },
    trace: "off",
  },
  webServer: {
    command: "node scripts/test-server.mjs",
    url: "http://localhost:3137/api/health",
    reuseExistingServer: false,
    timeout: 90000,
  },
});
