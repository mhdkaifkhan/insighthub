import Papa from "papaparse";
import { LIMIT, validate, type Cell, type Table } from "./data";

function scalar(v: unknown): Cell {
  if (v == null) return null;
  if (
    typeof v === "string" ||
    typeof v === "boolean" ||
    (typeof v === "number" && Number.isFinite(v))
  )
    return v as Cell;
  throw Error("Use flat records with text, numeric, boolean or null values.");
}
export function records(input: unknown): Table {
  if (!Array.isArray(input) || !input.length || input.length > LIMIT.rows)
    throw Error("Supply an array with 1–10,000 records.");
  const columns = new Set<string>();
  for (const r of input) {
    if (!r || typeof r !== "object" || Array.isArray(r))
      throw Error("Each record must be an object.");
    for (const key of Object.keys(r)) columns.add(key);
    if (columns.size > LIMIT.columns) throw Error("Too many columns.");
  }
  const names = [...columns];
  if (names.length * input.length > LIMIT.cells) throw Error("Too many cells.");
  return validate({
    columns: names,
    rows: input.map((r) =>
      names.map((c) => scalar(Object.hasOwn(r, c) ? r[c] : null)),
    ),
  });
}
export function parseText(text: string, format: string): Table {
  text = text.replace(/^\uFEFF/, "");
  if (text.length > LIMIT.bytes) throw Error("File exceeds 2 MiB.");
  if (format === "json") return records(JSON.parse(text));
  if (format === "ndjson" || format === "jsonl")
    return records(
      text
        .split(/\r?\n/)
        .filter((l) => l.trim())
        .map((l, i) => {
          try {
            return JSON.parse(l);
          } catch {
            throw Error("Invalid JSON on line " + (i + 1));
          }
        }),
    );
  if (!["csv", "tsv"].includes(format))
    throw Error("Choose CSV, TSV, JSON, NDJSON or XLSX.");
  const result = Papa.parse<string[]>(text, {
    delimiter: format === "tsv" ? "\t" : ",",
    skipEmptyLines: true,
    preview: LIMIT.rows + 2,
  });
  if (result.errors.length) throw Error(result.errors[0].message);
  const [header, ...raw] = result.data;
  return validate({
    columns: (header ?? []).map((s) => s.trim()),
    rows: raw.map((r) => r.map((v) => (v === "" ? null : v))),
  });
}
// Rebuild only bounded OOXML entries before passing bytes to the workbook library.
export async function boundedWorkbook(bytes: ArrayBuffer) {
  const data = new DataView(bytes),
    end = bytes.byteLength - 22;
  if (end < 0 || data.getUint32(end, true) !== 0x06054b50)
    throw Error("Unsupported or damaged XLSX archive.");
  let pos = data.getUint32(end + 16, true),
    expanded = 0;
  const entries = data.getUint16(end + 10, true);
  if (entries > 256) throw Error("Workbook has too many archive entries.");
  const parts: Record<string, Uint8Array> = Object.create(null);
  for (let i = 0; i < entries; i++) {
    if (data.getUint32(pos, true) !== 0x02014b50)
      throw Error("Invalid archive index.");
    const method = data.getUint16(pos + 10, true),
      size = data.getUint32(pos + 20, true),
      length = data.getUint32(pos + 24, true),
      n = data.getUint16(pos + 28, true),
      extra = data.getUint16(pos + 30, true),
      comment = data.getUint16(pos + 32, true),
      local = data.getUint32(pos + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(bytes, pos + 46, n));
    pos += 46 + n + extra + comment;
    if (
      !/^(?:\[Content_Types\]\.xml|_rels\/[\w.\/-]+|xl\/[\w.\/-]+)$/.test(
        name,
      ) ||
      name.includes("..") ||
      !/(\.xml|\.rels)$/.test(name)
    )
      continue;
    if (
      Object.hasOwn(parts, name) ||
      length > LIMIT.inflated - expanded ||
      ![0, 8].includes(method)
    )
      throw Error("Unsupported archive entry or expanded workbook size.");
    const start =
      local +
      30 +
      data.getUint16(local + 26, true) +
      data.getUint16(local + 28, true);
    if (start + size > bytes.byteLength) throw Error("Invalid archive bounds.");
    const stream = new Blob([bytes.slice(start, start + size)]).stream();
    const reader = (
      method === 8
        ? stream.pipeThrough(new DecompressionStream("deflate-raw"))
        : stream
    ).getReader();
    const out = new Uint8Array(length);
    let offset = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (offset + value.length > length) {
        await reader.cancel();
        throw Error("Expanded entry exceeds its declared size.");
      }
      out.set(value, offset);
      offset += value.length;
    }
    if (offset !== length) throw Error("Truncated archive entry.");
    const xml = new TextDecoder().decode(out);
    if (/<!DOCTYPE|<!ENTITY/i.test(xml))
      throw Error("External XML declarations are unsupported.");
    if (name.startsWith("xl/worksheets/")) {
      const cells = xml.match(/<c\b/g)?.length ?? 0;
      if (cells > LIMIT.cells) throw Error("Worksheet is too large.");
      for (const ref of xml.matchAll(/\br=["']([A-Z]+)(\d+)["']/g)) {
        const col = [...ref[1]].reduce(
          (a, c) => a * 26 + c.charCodeAt(0) - 64,
          0,
        );
        if (col > LIMIT.columns || Number(ref[2]) > LIMIT.rows + 1)
          throw Error("Worksheet range exceeds the import limits.");
      }
      for (const ref of xml.matchAll(/<row\b[^>]*\br=["'](\d+)["']/g))
        if (Number(ref[1]) > LIMIT.rows + 1)
          throw Error("Worksheet row exceeds the import limits.");
      if (/<mergeCell\b/.test(xml))
        throw Error("Unmerge cells before importing this worksheet.");
    }
    parts[name] = out;
    expanded += length;
  }
  const { zipSync } = await import("fflate");
  const { Workbook } = await import("exceljs");
  const book = new Workbook();
  await book.xlsx.load(
    zipSync(parts, { level: 0 }) as unknown as Parameters<
      typeof book.xlsx.load
    >[0],
  );
  return book;
}
export async function importFile(file: File, sheet: string, encoding: string) {
  if (file.size > LIMIT.bytes) throw Error("Files must be 2 MiB or smaller.");
  const format = file.name.split(".").at(-1)?.toLowerCase() ?? "",
    bytes = await file.arrayBuffer();
  if (format === "parquet") {
    const { parquetMetadata, parquetReadObjects } = await import("hyparquet");
    const metadata = parquetMetadata(bytes);
    const fields = metadata.schema.slice(1),
      columns = fields.map((f) => f.name),
      n = Number(metadata.num_rows);
    if (
      !n ||
      n < 0 ||
      n > LIMIT.rows ||
      !columns.length ||
      columns.length > LIMIT.columns ||
      n * columns.length > LIMIT.cells ||
      fields.some(
        (f) =>
          f.num_children ||
          f.repetition_type === "REPEATED" ||
          ["__proto__", "constructor", "prototype"].includes(f.name),
      ) ||
      new Set(columns).size !== columns.length
    )
      throw Error("Choose a small flat Parquet table with unique fields.");
    let total = 0,
      count = 0;
    for (const group of metadata.row_groups) {
      count += Number(group.num_rows);
      if (group.columns.length !== columns.length || group.num_rows < 0)
        throw Error("Invalid row group.");
      for (const chunk of group.columns) {
        const size = Number(chunk.meta_data?.total_uncompressed_size);
        if (chunk.file_path || !(size >= 0) || (total += size) > LIMIT.inflated)
          throw Error("Unsupported or oversized Parquet column.");
      }
    }
    if (count !== n) throw Error("Inconsistent Parquet row count.");
    const data = await parquetReadObjects({ file: bytes, metadata });
    const rows = data.map((row) =>
      columns.map((key) => {
        const value = row[key];
        if (value instanceof Date) return value.toISOString();
        if (typeof value === "bigint")
          return Number.isSafeInteger(Number(value))
            ? Number(value)
            : String(value);
        return scalar(value);
      }),
    );
    return { sheets: [] as string[], table: validate({ columns, rows }) };
  }
  if (format === "xlsx") {
    const book = await boundedWorkbook(bytes),
      ws = sheet ? book.getWorksheet(sheet) : book.worksheets[0];
    if (
      !ws ||
      ws.rowCount > LIMIT.rows + 1 ||
      ws.columnCount > LIMIT.columns ||
      ws.rowCount * ws.columnCount > LIMIT.cells + LIMIT.columns
    )
      throw Error("Choose a worksheet within the import limits.");
    const cell = (row: number, i: number): Cell => {
      const c = ws.getCell(row, i + 1);
      if (c.type === 6)
        throw Error("Convert formula cells to values before importing.");
      if (c.value instanceof Date) return c.value.toISOString().slice(0, 10);
      return typeof c.value === "object" && c.value !== null
        ? c.text
        : scalar(c.value);
    };
    const columns = Array.from({ length: ws.columnCount }, (_, i) =>
      String(cell(1, i) ?? "").trim(),
    );
    return {
      sheets: book.worksheets.map((w) => w.name),
      table: validate({
        columns,
        rows: Array.from({ length: Math.max(0, ws.rowCount - 1) }, (_, i) =>
          columns.map((_, j) => cell(i + 2, j)),
        ),
      }),
    };
  }
  let text;
  try {
    text = new TextDecoder(encoding, { fatal: true }).decode(bytes);
  } catch {
    throw Error("Text decoding failed. Change the encoding and try again.");
  }
  return { sheets: [] as string[], table: parseText(text, format) };
}
