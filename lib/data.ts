export type Cell = string | number | boolean | null;
export type Table = { columns: string[]; rows: Cell[][] };
export type Dataset = {
  id: string;
  name: string;
  source: string;
  original: Table;
  steps: Step[];
  created: string;
};
export const LIMIT = {
  bytes: 5 * 1024 * 1024,
  rows: 10000,
  columns: 80,
  cells: 160000,
  chars: 4096,
  inflated: 12 * 1024 * 1024,
};
export const operations = [
  "Remove duplicates",
  "Drop missing",
  "Fill missing",
  "Trim text",
  "Lowercase",
  "Convert to number",
  "Normalize dates",
  "Rename column",
  "Remove column",
  "Keep matching",
  "Sort ascending",
  "Sort descending",
  "Find and replace",
  "Cap outliers",
] as const;
export type Step = {
  op: (typeof operations)[number];
  col: number;
  value: string;
  replacement: string;
};
export const missing = (v: Cell) =>
  v === null || (typeof v === "string" && !v.trim());
export function number(v: Cell): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (
    typeof v !== "string" ||
    !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(v.trim())
  )
    return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
export function isoDate(v: Cell): string | null {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}(?:T[\d:.+-]+Z?)?$/.test(v))
    return null;
  const n = Date.parse(v);
  if (
    !Number.isFinite(n) ||
    new Date(Date.parse(v.slice(0, 10))).toISOString().slice(0, 10) !==
      v.slice(0, 10)
  )
    return null;
  return new Date(n).toISOString().slice(0, 10);
}
export function validate(t: Table): Table {
  if (
    !Array.isArray(t.columns) ||
    !t.columns.length ||
    t.columns.length > LIMIT.columns ||
    !t.columns.every(
      (c) =>
        typeof c === "string" &&
        c.trim() &&
        c.length <= 120 &&
        !/[\u0000-\u001f]/.test(c),
    ) ||
    new Set(t.columns.map((c) => c.toLowerCase())).size !== t.columns.length
  )
    throw Error("Use 1–80 unique, nonempty column names.");
  if (
    !Array.isArray(t.rows) ||
    t.rows.length > LIMIT.rows ||
    t.rows.length * t.columns.length > LIMIT.cells
  )
    throw Error("Limit the file to 10,000 rows and 160,000 cells.");
  if (
    t.rows.some(
      (r) =>
        !Array.isArray(r) ||
        r.length !== t.columns.length ||
        r.some(
          (v) =>
            !(
              v === null ||
              typeof v === "boolean" ||
              (typeof v === "number" && Number.isFinite(v)) ||
              (typeof v === "string" && v.length <= LIMIT.chars)
            ),
        ),
    )
  )
    throw Error(
      "Rows must have matching widths and scalar values of at most 4,096 characters.",
    );
  return t;
}
export function quantile(sorted: number[], p: number) {
  const i = (sorted.length - 1) * p,
    lo = Math.floor(i);
  return sorted[lo] + (sorted[Math.ceil(i)] - sorted[lo]) * (i - lo);
}
export function profile(t: Table, i: number) {
  const values = t.rows.map((row) => row[i]).filter((v) => !missing(v));
  const nums = values
    .map(number)
    .filter((n): n is number => n !== null)
    .sort((a, b) => a - b);
  const counts = new Map<Cell, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  const frequencies = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const type =
    values.length === 0
      ? "Empty"
      : nums.length === values.length
        ? "Number"
        : values.every((v) => !!isoDate(v))
          ? "Date"
          : values.every((v) => typeof v === "boolean")
            ? "Boolean"
            : "Text";
  let stats = null;
  if (type === "Number") {
    const sum = nums.reduce((a, b) => a + b, 0),
      mean = sum / nums.length;
    const variance =
      nums.length > 1
        ? nums.reduce((s, n) => s + (n - mean) ** 2, 0) / (nums.length - 1)
        : null;
    const q1 = quantile(nums, 0.25),
      q3 = quantile(nums, 0.75),
      iqr = q3 - q1,
      low = q1 - 1.5 * iqr,
      high = q3 + 1.5 * iqr;
    stats = {
      sum,
      mean,
      variance,
      sd: variance === null ? null : Math.sqrt(variance),
      min: nums[0],
      max: nums.at(-1)!,
      median: quantile(nums, 0.5),
      q1,
      q3,
      p90: quantile(nums, 0.9),
      low,
      high,
      outliers: nums.filter((n) => n < low || n > high).length,
    };
  }
  return {
    name: t.columns[i],
    type,
    missing: t.rows.length - values.length,
    distinct: counts.size,
    mode: frequencies[0]?.[0] ?? null,
    frequencies: frequencies.slice(0, 40),
    stats,
  };
}
export function correlation(t: Table, a: number, b: number) {
  const pairs = t.rows
    .map((r) => [number(r[a]), number(r[b])])
    .filter((p): p is number[] => p[0] !== null && p[1] !== null);
  if (pairs.length < 2) return null;
  const mx = pairs.reduce((s, p) => s + p[0], 0) / pairs.length,
    my = pairs.reduce((s, p) => s + p[1], 0) / pairs.length;
  let xx = 0,
    yy = 0,
    xy = 0;
  for (const [x, y] of pairs) {
    xx += (x - mx) ** 2;
    yy += (y - my) ** 2;
    xy += (x - mx) * (y - my);
  }
  const r = xy / Math.sqrt(xx * yy);
  return Number.isFinite(r) ? Math.max(-1, Math.min(1, r)) : null;
}
export function transform(t: Table, step: Step): Table {
  const { col, op, value, replacement } = step;
  if (
    !operations.includes(op) ||
    !Number.isInteger(col) ||
    col < 0 ||
    col >= t.columns.length
  )
    throw Error("Choose a valid operation and column.");
  const columns = [...t.columns];
  let rows = t.rows;
  if (op === "Remove duplicates") {
    const seen = new Set<string>();
    rows = rows.filter((r) => {
      const k = JSON.stringify(r);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  } else if (op === "Drop missing") rows = rows.filter((r) => !missing(r[col]));
  else if (op === "Keep matching")
    rows = rows.filter((r) => String(r[col] ?? "") === value);
  else if (op === "Rename column") columns[col] = value.trim();
  else if (op === "Remove column") {
    columns.splice(col, 1);
    rows = rows.map((r) => r.filter((_, i) => i !== col));
  } else if (op.startsWith("Sort")) {
    const numeric = profile(t, col).type === "Number";
    rows = [...rows].sort((a, b) => {
      if (missing(a[col]) || missing(b[col]))
        return Number(missing(a[col])) - Number(missing(b[col]));
      const d = numeric
        ? number(a[col])! - number(b[col])!
        : String(a[col]).localeCompare(String(b[col]));
      return op === "Sort ascending" ? d : -d;
    });
  } else {
    const bounds = op === "Cap outliers" ? profile(t, col).stats : null;
    if (op === "Cap outliers" && !bounds)
      throw Error("Select a numeric field to cap outliers.");
    rows = rows.map((r) => {
      const out = [...r],
        v = r[col];
      switch (op) {
        case "Fill missing":
          if (missing(v)) out[col] = value;
          break;
        case "Trim text":
          if (typeof v === "string") out[col] = v.trim();
          break;
        case "Lowercase":
          if (typeof v === "string") out[col] = v.toLowerCase();
          break;
        case "Convert to number":
          out[col] = number(v);
          break;
        case "Normalize dates":
          out[col] = isoDate(v);
          break;
        case "Find and replace":
          if (String(v ?? "") === value) out[col] = replacement;
          break;
        case "Cap outliers":
          if (!missing(v))
            out[col] = Math.min(
              bounds!.high,
              Math.max(bounds!.low, number(v)!),
            );
          break;
      }
      return out;
    });
  }
  return validate({ columns, rows });
}
export const materialize = (d: Dataset) =>
  d.steps.reduce(transform, d.original);
export function csv(t: Table) {
  const field = (v: Cell) => {
    let s = String(v ?? "");
    if (typeof v === "string" && /^(?:\s*[=+@-]|[\t\r\n])/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  return [t.columns, ...t.rows].map((r) => r.map(field).join(",")).join("\r\n");
}
const formatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
export const fmt = (n: number | null | undefined) =>
  n == null || !Number.isFinite(n) ? "—" : formatter.format(n);
