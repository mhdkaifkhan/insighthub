import { correlation, fmt, isoDate, number, profile, type Table } from "./data";

export function compareFields(
  t: Table,
  first: number,
  second: number,
  kind: "trend" | "correlation",
) {
  const a = profile(t, first),
    b = profile(t, second);
  if (kind === "correlation") {
    if (first === second || !a.stats || !b.stats)
      return "Choose two different numeric fields for Pearson correlation.";
    const n = t.rows.filter(
      (r) => number(r[first]) !== null && number(r[second]) !== null,
    ).length;
    const r = correlation(t, first, second);
    return r === null
      ? "Correlation needs at least two complete pairs with variation in both fields."
      : a.name +
          " and " +
          b.name +
          " have Pearson r = " +
          r.toFixed(3) +
          " across " +
          n +
          " complete pairs. This does not establish causation.";
  }
  if (a.type === "Number" && b.type === "Date")
    return compareFields(t, second, first, "trend");
  if (a.type !== "Date" || !b.stats)
    return "Choose one date field and one numeric field to compare daily totals.";
  const totals = new Map<string, number>();
  for (const row of t.rows) {
    const d = isoDate(row[first]),
      v = number(row[second]);
    if (d && v !== null) totals.set(d, (totals.get(d) ?? 0) + v);
  }
  const dates = [...totals.keys()].sort();
  if (dates.length < 2)
    return "At least two distinct dates with numeric observations are required.";
  const start = dates[0],
    end = dates.at(-1)!,
    x = totals.get(start)!,
    y = totals.get(end)!;
  return (
    b.name +
    " daily totals went from " +
    fmt(x) +
    " on " +
    start +
    " to " +
    fmt(y) +
    " on " +
    end +
    " (change " +
    fmt(y - x) +
    "). This compares endpoints across " +
    dates.length +
    " observed dates and does not imply a steady trend."
  );
}
