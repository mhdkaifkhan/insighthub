import { spawn } from "node:child_process";
const env = {
  ...process.env,
  NODE_ENV: "production",
  INSIGHTHUB_LOCAL: "1",
  INSIGHTHUB_TEST_MAIL: "1",
  BETTER_AUTH_URL: "http://localhost:3137",
  DATABASE_URL: "",
  RESEND_API_KEY: "",
  GOOGLE_CLIENT_ID: "local-only.apps.googleusercontent.com",
  GOOGLE_CLIENT_SECRET: "local-fixture",
  UPSTASH_REDIS_REST_URL: "",
  UPSTASH_REDIS_REST_TOKEN: "",
  NEXT_TELEMETRY_DISABLED: "1",
};
const run = (args) => spawn(process.execPath, args, { env, stdio: "inherit" });
const migration = run(["scripts/migrate.mjs"]);
migration.on("exit", (code) => {
  if (code) {
    process.exit(code);
    return;
  }
  const server = run([
    "node_modules/next/dist/bin/next",
    "start",
    "-H",
    "localhost",
    "-p",
    "3137",
  ]);
  process.on("SIGTERM", () => server.kill());
  server.on("exit", (code) => process.exit(code ?? 0));
});
