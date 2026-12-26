import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  timeout: 45000,
  use: {
    baseURL:
      process.env.LIVE_PASSKEY_TEST === "1"
        ? "https://insighthub-mhdkaifkhan.vercel.app"
        : "http://localhost:3137",
    browserName: "chromium",
    channel: process.platform === "win32" ? "msedge" : undefined,
    viewport: { width: 1440, height: 1000 },
    trace: "off",
  },
  testMatch:
    process.env.LIVE_PASSKEY_TEST === "1"
      ? "**/passkey.spec.ts"
      : "**/*.spec.ts",
  webServer:
    process.env.LIVE_PASSKEY_TEST === "1"
      ? undefined
      : {
          command: "node scripts/test-server.mjs",
          url: "http://localhost:3137/api/health",
          reuseExistingServer: false,
          timeout: 90000,
        },
});
