import { copyFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
await mkdir("public/engine", { recursive: true });
await copyFile(
  require.resolve("sql.js/dist/sql-wasm.wasm"),
  "public/engine/sql-wasm.wasm",
);
