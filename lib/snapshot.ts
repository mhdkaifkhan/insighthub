import { profile, type Table } from "./data";
export function snapshot(t: Table, column: number, title: string) {
  if (
    !Number.isInteger(column) ||
    column < 0 ||
    column >= t.columns.length ||
    !title.trim() ||
    title.length > 100
  )
    throw Error("Choose a column and a short public title.");
  const p = profile(t, column);
  return {
    title: title.trim(),
    field: p.name,
    records: t.rows.length,
    groups: p.frequencies
      .filter(([, n]) => n >= 3)
      .slice(0, 12)
      .map(([v, count]) => ({ label: String(v).slice(0, 80), count })),
  };
}
export type Snapshot = ReturnType<typeof snapshot>;
