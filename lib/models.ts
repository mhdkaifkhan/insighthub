import { type Table, number, isoDate, profile } from "./data";
export function anomalies(t: Table, col: number, factor = 1.5) {
  const { stats: s, missing } = profile(t, col);
  if (
    !s ||
    t.rows.length - missing < 4 ||
    !Number.isFinite(factor) ||
    factor <= 0
  )
    throw Error(
      "Use a numeric field with at least four observations and a positive fence.",
    );
  const low = s.q1 - factor * (s.q3 - s.q1),
    high = s.q3 + factor * (s.q3 - s.q1);
  return {
    low,
    high,
    rows: t.rows.filter((r) => {
      const n = number(r[col]);
      return n !== null && (n < low || n > high);
    }),
  };
}
export function forecast(
  t: Table,
  date: number,
  metric: number,
  horizon: number,
) {
  if (!Number.isInteger(horizon) || horizon < 1 || horizon > 30)
    throw Error("Choose a horizon from 1 to 30 days.");
  const byDay = new Map<number, number>();
  for (const row of t.rows) {
    const d = isoDate(row[date]),
      v = number(row[metric]);
    if (d && v !== null) {
      const day = Date.parse(d) / 86400000;
      byDay.set(day, (byDay.get(day) ?? 0) + v);
    }
  }
  const days = [...byDay.entries()].sort((a, b) => a[0] - b[0]);
  if (days.length < 10)
    throw Error(
      "Forecasting needs at least ten distinct dates and a numeric measure.",
    );
  const fit = (points: number[][]) => {
    const n = points.length,
      mx = points.reduce((s, p) => s + p[0], 0) / n,
      my = points.reduce((s, p) => s + p[1], 0) / n;
    const slope =
      points.reduce((s, [x, y]) => s + (x - mx) * (y - my), 0) /
      points.reduce((s, [x]) => s + (x - mx) ** 2, 0);
    return (x: number) => my + slope * (x - mx);
  };
  const split = Math.floor(days.length * 0.8),
    train = days.slice(0, split),
    holdout = days.slice(split),
    test = fit(train),
    model = fit(days);
  const last = days.at(-1)![0],
    mae =
      holdout.reduce((s, [x, y]) => s + Math.abs(y - test(x)), 0) /
      holdout.length;
  return {
    mae,
    train: split,
    holdout: holdout.length,
    rows: Array.from({ length: horizon }, (_, i) => {
      const day = last + i + 1;
      return [
        new Date(day * 86400000).toISOString().slice(0, 10),
        +model(day).toFixed(2),
      ];
    }),
  };
}
export function clusters(t: Table, a: number, b: number, k: number) {
  if (a === b || !Number.isInteger(k) || k < 2 || k > 8)
    throw Error("Choose two different numeric fields and 2–8 clusters.");
  const points = t.rows
    .map((r) => [number(r[a]), number(r[b])])
    .filter((p): p is number[] => p.every((n) => n !== null));
  if (points.length < k || new Set(points.map((p) => p.join("|"))).size < k)
    throw Error("Too few distinct complete observations.");
  const mean = [0, 1].map(
    (i) => points.reduce((s, p) => s + p[i], 0) / points.length,
  );
  const sd = [0, 1].map((i) =>
    Math.sqrt(
      points.reduce((s, p) => s + (p[i] - mean[i]) ** 2, 0) / points.length,
    ),
  );
  if (sd.some((n) => !n)) throw Error("Both fields must vary.");
  const scaled = points.map((p) => p.map((x, i) => (x - mean[i]) / sd[i]));
  const dist = (p: number[], q: number[]) =>
    (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
  let centers = [scaled[0]];
  while (centers.length < k) {
    let best = -1,
      selected = scaled[0];
    for (const p of scaled) {
      const d = Math.min(...centers.map((c) => dist(p, c)));
      if (d > best) {
        best = d;
        selected = p;
      }
    }
    centers.push(selected);
  }
  let labels: number[] = [];
  for (let it = 0; it < 50; it++) {
    const next = scaled.map((p) => {
      const d = centers.map((c) => dist(p, c));
      return d.indexOf(Math.min(...d));
    });
    if (next.every((n, i) => n === labels[i])) break;
    labels = next;
    centers = centers.map((c, j) => {
      const group = scaled.filter((_, i) => labels[i] === j);
      return group.length
        ? [0, 1].map((i) => group.reduce((s, p) => s + p[i], 0) / group.length)
        : c;
    });
  }
  return centers.map((c, i) => [
    i + 1,
    labels.filter((n) => n === i).length,
    ...c.map((n, j) => +(n * sd[j] + mean[j]).toFixed(2)),
  ]);
}
