import { SaxesParser } from "saxes";
import { LIMIT, validate, type Cell } from "./data";
type Files = Record<string, Uint8Array>;
type Attr = Record<string, string>;

// Never expand sheet dimensions, column spans or row numbers into arrays.
function read(
  bytes: Uint8Array,
  open: (name: string, a: Attr) => void,
  close?: (name: string) => void,
  characters?: (s: string) => void,
) {
  if (!bytes) throw Error("A required workbook part is missing.");
  const parser = new SaxesParser();
  let depth = 0;
  parser.on("doctype", () => {
    throw Error("Unsupported XML declaration.");
  });
  parser.on("opentag", (t) => {
    if (++depth > 64) throw Error("The worksheet XML is too deeply nested.");
    open(t.name.split(":").pop()!, t.attributes as Attr);
  });
  parser.on("closetag", (t) => {
    depth--;
    close?.(t.name.split(":").pop()!);
  });
  if (characters) {
    parser.on("text", characters);
    parser.on("cdata", characters);
  }
  const decoder = new TextDecoder("utf-8", { fatal: true });
  for (let i = 0; i < bytes.length; i += 65536)
    parser.write(
      decoder.decode(bytes.subarray(i, i + 65536), { stream: true }),
    );
  parser.write(decoder.decode()).close();
}

function formats(files: Files) {
  const styles: number[] = [],
    dates = new Set([
      14, 15, 16, 17, 22, 27, 28, 29, 30, 31, 34, 35, 36, 50, 51, 52, 53, 54,
      55, 56, 57, 58,
    ]);
  let inside = false;
  if (files["xl/styles.xml"])
    read(
      files["xl/styles.xml"],
      (name, a) => {
        if (
          name === "numFmt" &&
          /[yd]/i.test(
            (a.formatCode ?? "").replace(/"[^"]*"|\[[^\]]*\]|\\./g, ""),
          )
        )
          dates.add(Number(a.numFmtId));
        if (name === "cellXfs") inside = true;
        if (inside && name === "xf") styles.push(Number(a.numFmtId));
      },
      (n) => {
        if (n === "cellXfs") inside = false;
      },
    );
  return (index: number) => dates.has(styles[index]);
}
function sharedStrings(files: Files) {
  const result: string[] = [];
  let value = "",
    text = false,
    phonetic = false;
  if (files["xl/sharedStrings.xml"])
    read(
      files["xl/sharedStrings.xml"],
      (n) => {
        if (n === "si") value = "";
        if (n === "rPh") phonetic = true;
        if (n === "t" && !phonetic) text = true;
      },
      (n) => {
        if (n === "t") text = false;
        if (n === "rPh") phonetic = false;
        if (n === "si") {
          if (result.length >= 300000)
            throw Error("Too many shared strings in this workbook.");
          result.push(value);
        }
      },
      (s) => {
        if (text) {
          value += s;
          if (value.length > 32767)
            throw Error("Shared string exceeds Excel limits.");
        }
      },
    );
  return result;
}
function dateValue(n: number, mac: boolean) {
  if (n < 0 || n > 2958465 || (!mac && Math.floor(n) === 60))
    throw Error("Invalid Excel date. Convert it to ISO text.");
  const date = new Date(
    Math.round((n - (mac ? 24107 : n < 60 ? 25568 : 25569)) * 86400000),
  ).toISOString();
  return Number.isInteger(n) ? date.slice(0, 10) : date;
}

export function worksheet(files: Files, requested: string) {
  const ids = new Map<string, string>(),
    paths = new Map<string, string>();
  let mac = false;
  read(files["xl/workbook.xml"], (n, a) => {
    if (n === "sheet") ids.set(a.name, a["r:id"]);
    if (n === "workbookPr") mac = ["1", "true"].includes(a.date1904);
  });
  read(files["xl/_rels/workbook.xml.rels"], (n, a) => {
    if (
      n === "Relationship" &&
      a.TargetMode !== "External" &&
      /^(?:\/xl\/)?worksheets\/[\w.-]+\.xml$/.test(a.Target)
    )
      paths.set(
        a.Id,
        a.Target.startsWith("/") ? a.Target.slice(1) : "xl/" + a.Target,
      );
  });
  const sheets = [...ids.keys()].filter((s) => paths.has(ids.get(s)!));
  if (!sheets.length) throw Error("No supported worksheets found.");
  const sheet = requested || sheets[0];
  try {
    const strings = sharedStrings(files),
      isDate = formats(files);
    const rows = new Map<number, Map<number, Cell>>(),
      used = new Set<number>();
    let row = 0,
      col = 0,
      attr: Attr | undefined,
      value = "",
      collect = false,
      inside = false,
      total = 0;
    read(
      files[paths.get(ids.get(sheet)!)!],
      (n, a) => {
        if (n === "mergeCell")
          throw Error("Unmerge cells or select another worksheet.");
        if (n === "sheetData") inside = true;
        if (!inside) return;
        if (n === "row") {
          row = a.r ? Number(a.r) : row + 1;
          col = 0;
        }
        if (n === "c") {
          attr = a;
          value = "";
          if (a.r) {
            const ref = /^([A-Z]{1,3})(\d{1,7})$/.exec(a.r);
            if (!ref || Number(ref[2]) !== row)
              throw Error("Invalid cell address.");
            col = [...ref[1]].reduce(
              (x, c) => 26 * x + c.charCodeAt(0) - 64,
              0,
            );
          } else col++;
          if (
            !Number.isSafeInteger(row) ||
            row < 1 ||
            row > 1048576 ||
            col > 16384
          )
            throw Error("Invalid Excel coordinate.");
        }
        if (attr && n === "f")
          throw Error(
            "Convert formulas to values on this sheet before importing.",
          );
        if (attr && (n === "v" || (n === "t" && attr.t === "inlineStr")))
          collect = true;
      },
      (n) => {
        if (n === "sheetData") inside = false;
        if (n === "v" || n === "t") collect = false;
        if (n !== "c" || !attr) return;
        const { t, s } = attr;
        attr = undefined;
        if (!value.trim()) return;
        let v: Cell = value;
        if (t === "s") {
          v = strings[Number(value)];
          if (typeof v !== "string")
            throw Error("Invalid Excel string reference.");
        } else if (t === "b") {
          if (!/^[01]$/.test(value)) throw Error("Invalid boolean.");
          v = value === "1";
        } else if (!t || t === "n") {
          const num = Number(value);
          if (!Number.isFinite(num)) throw Error("Invalid numeric cell.");
          v = isDate(Number(s ?? 0)) ? dateValue(num, mac) : num;
        } else if (t === "e")
          throw Error("Resolve Excel error cells before importing.");
        else if (!["d", "inlineStr", "str"].includes(t))
          throw Error("Unsupported Excel cell type.");
        if (typeof v === "string" && !v.trim()) return;
        if (
          String(v).length > LIMIT.chars ||
          (total += String(v).length) > LIMIT.inflated
        )
          throw Error("Expanded cell text exceeds import limits.");
        const line = rows.get(row) ?? new Map<number, Cell>();
        if (line.has(col)) throw Error("Duplicate cell coordinates.");
        line.set(col, v);
        rows.set(row, line);
        used.add(col);
        if (
          rows.size > LIMIT.rows + 1 ||
          used.size > LIMIT.columns ||
          (rows.size - 1) * used.size > LIMIT.cells
        )
          throw Error(
            "Populated table exceeds 10,000 data rows, 80 fields or 160,000 cells. Split this worksheet or choose another.",
          );
      },
      (s) => {
        if (collect) value += s;
      },
    );
    if (!rows.size)
      throw Error("No populated cells. Choose another worksheet.");
    const order = [...used].sort((a, b) => a - b);
    const [header, ...body] = [...rows.keys()].sort((a, b) => a - b);
    const names = new Set<string>();
    let renamed = false;
    const columns = order.map((c, i) => {
      const original = String(rows.get(header)!.get(c) ?? "").trim();
      const base = original || "Column " + (i + 1);
      let label = base,
        j = 2;
      while (names.has(label.toLowerCase())) label = base + " (" + j++ + ")";
      names.add(label.toLowerCase());
      if (label !== original) renamed = true;
      return label;
    });
    return {
      sheets,
      table: validate({
        columns,
        rows: body.map((i) => order.map((c) => rows.get(i)!.get(c) ?? null)),
      }),
      note:
        "Header from Excel row " +
        header +
        ". Fully blank rows and columns omitted." +
        (renamed
          ? " Blank or duplicate headers were renamed. Review the preview."
          : ""),
    };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Invalid worksheet.";
    throw Object.assign(Error("Sheet " + sheet + ": " + message), { sheets });
  }
}
