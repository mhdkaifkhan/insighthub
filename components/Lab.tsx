"use client";
import { useState, useEffect, useRef } from "react";
import { Columns, Field, Notice, TableView, Export } from "./Common";
import { profile, type Table, fmt } from "@/lib/data";
import { anomalies, clusters, forecast } from "@/lib/models";
import { job } from "@/lib/jobs";
import { usePreference } from "@/lib/store";
import type { ViewProps } from "./Studio";
import Chart from "./Chart";
export default function Lab({
  mode,
  d,
  t,
  scope,
}: ViewProps & { mode: "sql" | "ml" }) {
  const types = t.columns.map((_, i) => profile(t, i).type),
    numeric = types.flatMap((v, i) => (v === "Number" ? [i] : [])),
    date = types.indexOf("Date");
  const [model, setModel] = useState("Anomaly detection"),
    [a, setA] = useState(numeric.at(-1) ?? 0),
    [b, setB] = useState(numeric[0] ?? 0),
    [di, setDate] = useState(Math.max(0, date)),
    [param, setParam] = useState(1.5),
    [result, setResult] = useState<Table | null>(null),
    [note, setNote] = useState(""),
    [query, setQuery] = useState("SELECT * FROM dataset LIMIT 25"),
    [busy, setBusy] = useState(false),
    [visual, setVisual] = useState(false);
  const [history, setHistory] = usePreference<string[]>(
    scope + ".sql." + d.id,
    [],
  );
  const ctrl = useRef<AbortController | null>(null);
  useEffect(() => () => ctrl.current?.abort(), []);
  function execute() {
    setResult(null);
    setNote("");
    try {
      if (model === "Anomaly detection") {
        const r = anomalies(t, a, param);
        setResult({ columns: t.columns, rows: r.rows });
        setNote(
          "Tukey fences · " +
            fmt(r.low) +
            " to " +
            fmt(r.high) +
            ". " +
            fmt(r.rows.length) +
            " observations fall outside this interval.",
        );
      } else if (model === "Forecast") {
        const r = forecast(t, di, a, param);
        setResult({ columns: ["Date", "Forecast"], rows: r.rows });
        setNote(
          "Linear trend on observed daily sums. Training dates " +
            r.train +
            ", final holdout " +
            r.holdout +
            ", holdout MAE " +
            fmt(r.mae) +
            ". Future estimates use all observed dates.",
        );
      } else {
        setResult({
          columns: [
            "Cluster",
            "Records",
            t.columns[a] + " centroid",
            t.columns[b] + " centroid",
          ],
          rows: clusters(t, a, b, param),
        });
        setNote(
          "K-means on z-scored complete pairs. Centers are shown in original units. Deterministic farthest-first initialization, up to 50 iterations.",
        );
      }
    } catch (e) {
      setNote((e as Error).message);
    }
  }
  async function sql() {
    const ac = new AbortController();
    ctrl.current = ac;
    setBusy(true);
    setNote("");
    setResult(null);
    try {
      const out = await job<Table & { truncated: boolean }>(
        { kind: "sql", table: t, query },
        ac.signal,
      );
      setResult(out);
      setHistory([query, ...history.filter((h) => h !== query)].slice(0, 12));
      setNote(
        out.truncated
          ? "Showing the first 500 result rows."
          : fmt(out.rows.length) + " rows returned.",
      );
    } catch (e) {
      setNote((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <section className="panel">
        {mode === "ml" ? (
          <>
            <h2>Model configuration</h2>
            <div className="controls">
              <Field label="Model">
                <select
                  value={model}
                  onChange={(e) => {
                    setModel(e.target.value);
                    setParam(
                      e.target.value === "Forecast"
                        ? 7
                        : e.target.value === "Clustering"
                          ? 3
                          : 1.5,
                    );
                    setResult(null);
                    setNote("");
                  }}
                >
                  <option>Anomaly detection</option>
                  <option>Forecast</option>
                  <option>Clustering</option>
                </select>
              </Field>
              <Columns
                label="Numeric field"
                columns={t.columns}
                value={a}
                onChange={setA}
              />
              {model === "Clustering" && (
                <Columns
                  label="Second numeric field"
                  columns={t.columns}
                  value={b}
                  onChange={setB}
                />
              )}
              {model === "Forecast" && (
                <Columns
                  label="Date field"
                  columns={t.columns}
                  value={di}
                  onChange={setDate}
                />
              )}
              <Field
                label={
                  model === "Forecast"
                    ? "Horizon (days)"
                    : model === "Clustering"
                      ? "Clusters"
                      : "IQR multiplier"
                }
              >
                <input
                  type="number"
                  step={model === "Anomaly detection" ? 0.25 : 1}
                  value={param}
                  onChange={(e) => setParam(+e.target.value)}
                />
              </Field>
            </div>
            <button
              className="btn primary"
              disabled={
                !numeric.length ||
                (model === "Forecast" && date < 0) ||
                (model === "Clustering" && numeric.length < 2)
              }
              onClick={execute}
            >
              Run model
            </button>
            <p className="paneldesc">
              {model === "Forecast"
                ? "Requires ten observed dates. The last 20% of dates form the evaluation set."
                : model === "Clustering"
                  ? "Choose two nonconstant numeric fields. Cluster assignments describe similarity in this sample."
                  : "Explore unusually high or low observations using the interquartile range."}
            </p>
          </>
        ) : (
          <>
            <div className="panelhead">
              <h2>Query editor</h2>
              <span className="badge">Read-only SQLite</span>
            </div>
            <details>
              <summary>Dataset schema</summary>
              <p>
                {t.columns.map((c, i) => c + " (" + types[i] + ")").join(" · ")}
              </p>
            </details>
            <div className="controls">
              <Field label="Examples and recent queries">
                <select value="" onChange={(e) => setQuery(e.target.value)}>
                  <option value="" disabled>
                    Choose a query…
                  </option>
                  {[
                    ...new Set([
                      "SELECT * FROM dataset LIMIT 25",
                      'SELECT COUNT(*) AS "Records" FROM dataset',
                      ...history,
                    ]),
                  ].map((h, i) => (
                    <option key={i}>{h}</option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="SQL statement">
              <div className="sql-editor">
                <pre aria-hidden="true">
                  {query
                    .split(
                      /(\b(?:select|from|dataset|where|sum|avg|count|group|by|order|desc|asc|as|limit|distinct|max|min|having)\b|'[^']*'|"[^"]*")/gi,
                    )
                    .map((s, i) => (i % 2 ? <b key={i}>{s}</b> : s))}
                  {"\n"}
                </pre>
                <textarea
                  maxLength={3000}
                  onScroll={(e) => {
                    const mirror = e.currentTarget.previousElementSibling;
                    if (mirror) mirror.scrollTop = e.currentTarget.scrollTop;
                  }}
                  spellCheck={false}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !busy)
                      sql();
                  }}
                />
              </div>
            </Field>
            <div className="controls">
              <button className="btn primary" disabled={busy} onClick={sql}>
                {busy ? "Running…" : "Run query"}
              </button>
              {busy && (
                <button
                  className="btn outline"
                  onClick={() => ctrl.current?.abort()}
                >
                  Cancel
                </button>
              )}
            </div>
          </>
        )}
      </section>
      {note && <Notice>{note}</Notice>}
      {result && (
        <section className="panel">
          <div className="panelhead">
            <h2>Results</h2>
            <div className="actions">
              {result.columns.length > 1 && (
                <button
                  className="btn outline"
                  onClick={() => setVisual(!visual)}
                >
                  {visual ? "Show table" : "Show chart"}
                </button>
              )}
              <Export table={result} name={d.name + "-results"} />
            </div>
          </div>
          {visual && result.columns.length > 1 ? (
            <Chart table={result} spec={{ kind: "Bar", x: 0, y: 1 }} />
          ) : (
            <TableView table={result} />
          )}
        </section>
      )}
    </>
  );
}
