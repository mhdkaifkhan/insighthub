import { importFile } from "./imports";
import { runSQL } from "./sql";
self.onmessage = async ({ data }) => {
  try {
    const result =
      data.kind === "import"
        ? await importFile(data.file, data.sheet, data.encoding)
        : await runSQL(data.table, data.query, "/engine/sql-wasm.wasm");
    self.postMessage({ result });
  } catch (e) {
    self.postMessage({
      error: e instanceof Error ? e.message : "Worker failed.",
      sheets: e instanceof Error && "sheets" in e ? e.sheets : undefined,
    });
  }
};
