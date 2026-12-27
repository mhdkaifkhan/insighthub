"use client";
import { useState, useRef, useEffect, useMemo } from "react";
import { FileUp, Undo2, Save } from "lucide-react";
import { Field, Columns, TableView, Export, Notice } from "./Common";
import {
  operations,
  type Step,
  type Table,
  profile,
  fmt,
  transform,
  correlation,
} from "@/lib/data";
import { job } from "@/lib/jobs";
import type { ViewProps } from "./Studio";
import { exportExcel } from "@/lib/download";
import dynamic from "next/dynamic";
const Chart = dynamic(() => import("./Chart"), { ssr: false });
export function ImportStudio({
  save,
  onDone,
  notify,
}: ViewProps & { onDone: () => void }) {
  const [file, setFile] = useState<File | null>(null),
    [name, setName] = useState(""),
    [encoding, setEncoding] = useState("utf-8"),
    [sheet, setSheet] = useState(""),
    [note, setNote] = useState(""),
    [sheets, setSheets] = useState<string[]>([]),
    [preview, setPreview] = useState<Table | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const ctrl = useRef<AbortController | null>(null);
  useEffect(() => {
    if (!file) return;
    const ac = new AbortController();
    ctrl.current = ac;
    setBusy(true);
    setPreview(null);
    setError("");
    job<{ table: Table; sheets: string[]; note?: string }>(
      { kind: "import", file, encoding, sheet },
      ac.signal,
    )
      .then((r) => {
        if (!ac.signal.aborted) {
          setNote(r.note ?? "");
          setPreview(r.table);
          setSheets(r.sheets);
        }
      })
      .catch((e) => {
        if (!ac.signal.aborted) {
          if (e.sheets) setSheets(e.sheets);
          setError(e.message);
        }
      })
      .finally(() => {
        if (!ac.signal.aborted) setBusy(false);
      });
    return () => ac.abort();
  }, [file, sheet, encoding]);
  function choose(f?: File) {
    if (!f) return;
    setPreview(null);
    setName(f.name.replace(/\.[^.]+$/, "").slice(0, 100));
    setSheet("");
    setSheets([]);
    setFile(f);
  }
  return (
    <>
      <section className="panel stack">
        <div
          className="drop"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            choose(e.dataTransfer.files[0]);
          }}
        >
          <FileUp size={34} strokeWidth={1.4} />
          <h2>Drop a dataset here</h2>
          <p className="muted">
            CSV, TSV or XLSX up to 5 MiB · JSON, NDJSON or Parquet up to 2 MiB
          </p>
          <label
            className="btn primary"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter")
                document.getElementById("sourcefile")?.click();
            }}
          >
            Choose file
            <input
              className="sr"
              id="sourcefile"
              type="file"
              accept=".csv,.tsv,.json,.ndjson,.jsonl,.xlsx,.parquet"
              onChange={(e) => {
                choose(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
        </div>
        <div className="controls">
          <Field label="Dataset name">
            <input
              value={name}
              maxLength={100}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field label="Text encoding">
            <select
              value={encoding}
              disabled={
                !!file && !/\.(?:csv|tsv|jsonl?|ndjson)$/i.test(file.name)
              }
              onChange={(e) => setEncoding(e.target.value)}
            >
              {["utf-8", "utf-16le", "utf-16be", "windows-1252"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </Field>
          {sheets.length > 0 && (
            <Field label="Worksheet">
              <select
                aria-label="Worksheet"
                value={sheet || sheets[0]}
                onChange={(e) => setSheet(e.target.value)}
              >
                {sheets.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>
          )}
        </div>
        {busy && (
          <div className="actions" role="status">
            <progress aria-label="Checking file" /> Reading and validating…{" "}
            <button
              className="btn outline"
              onClick={() => {
                ctrl.current?.abort();
                setBusy(false);
                setFile(null);
                setError("Import cancelled.");
              }}
            >
              Cancel
            </button>
          </div>
        )}
        {error && <Notice>{error}</Notice>}
      </section>
      {preview && note && <Notice>{note}</Notice>}
      {preview && (
        <section className="panel">
          <div className="panelhead">
            <div>
              <h2>Import preview</h2>
              <p className="paneldesc">
                {fmt(preview.rows.length)} records · {preview.columns.length}{" "}
                fields
              </p>
            </div>
            <button
              className="btn primary"
              disabled={!name.trim()}
              onClick={async () => {
                try {
                  await save({
                    id: crypto.randomUUID(),
                    name: name.trim(),
                    original: preview,
                    source: "Device import",
                    steps: [],
                    created: new Date().toISOString(),
                  });
                  notify("Dataset added to your library.");
                  onDone();
                } catch (e) {
                  setError((e as Error).message);
                }
              }}
            >
              <Save size={15} /> Add to library
            </button>
          </div>
          <TableView table={preview} limit={6} />
        </section>
      )}
    </>
  );
}
export function CleanStudio({ d, t, save, notify }: ViewProps) {
  const [op, setOp] = useState<Step["op"]>(operations[0]),
    [index, setIndex] = useState(0),
    [value, setValue] = useState(""),
    [replacement, setReplace] = useState(""),
    [error, setError] = useState(""),
    [before, setBefore] = useState(false);
  const col = Math.min(index, t.columns.length - 1);
  const step = useMemo(
    () => ({ op, col, value, replacement }),
    [op, col, value, replacement],
  );
  const preview = useMemo(() => {
    try {
      return { data: transform(t, step), issue: "" };
    } catch (e) {
      return { data: null, issue: (e as Error).message };
    }
  }, [t, step]);
  async function apply(undo = false) {
    try {
      setError("");
      if (d.steps.length >= 40 && !undo)
        throw Error(
          "This dataset has reached 40 steps. Export and reimport to continue.",
        );
      await save({
        ...d,
        steps: undo ? d.steps.slice(0, -1) : [...d.steps, step],
      });
      notify(undo ? "Last transformation undone." : "Transformation applied.");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <>
      <section className="panel">
        <h2>Transformation recipe</h2>
        <div className="controls">
          <Field label="Operation">
            <select
              value={op}
              onChange={(e) => setOp(e.target.value as Step["op"])}
            >
              {operations.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
          {op !== "Remove duplicates" && (
            <Columns
              label="Column"
              columns={t.columns}
              value={col}
              onChange={setIndex}
            />
          )}{" "}
          {[
            "Fill missing",
            "Find and replace",
            "Keep matching",
            "Rename column",
          ].includes(op) && (
            <Field label={op === "Rename column" ? "New column name" : "Value"}>
              <input value={value} onChange={(e) => setValue(e.target.value)} />
            </Field>
          )}
          {op === "Find and replace" && (
            <Field label="Replacement">
              <input
                value={replacement}
                onChange={(e) => setReplace(e.target.value)}
              />
            </Field>
          )}
        </div>
        <div className="actions">
          <button
            disabled={!preview.data}
            className="btn primary"
            onClick={() => apply()}
          >
            Apply transformation
          </button>
          <button
            disabled={!d.steps.length}
            className="btn outline"
            onClick={() => apply(true)}
          >
            <Undo2 size={14} /> Undo
          </button>
        </div>
        <p className="paneldesc">
          {preview.issue ||
            "Preview · " +
              fmt(t.rows.length) +
              " → " +
              fmt(preview.data!.rows.length) +
              " rows, " +
              t.columns.length +
              " → " +
              preview.data!.columns.length +
              " fields."}
        </p>
        {(op === "Convert to number" || op === "Normalize dates") && (
          <Notice>
            Unrecognized values become null. Dates must use ISO year-month-day
            format.
          </Notice>
        )}
        {error && <Notice>{error}</Notice>}
      </section>
      <section className="panel">
        <div className="panelhead">
          <h2>{before ? "Original data" : "Transformation preview"}</h2>
          <button className="btn outline" onClick={() => setBefore(!before)}>
            {before ? "View preview" : "View original"}
          </button>
        </div>
        <TableView table={before ? d.original : (preview.data ?? t)} />
      </section>
      <section className="panel">
        <div className="panelhead">
          <h2>Applied history</h2>
          <div className="actions">
            <Export table={t} name={d.name + "-cleaned"} />
            <button
              className="btn outline"
              onClick={() =>
                exportExcel(t, d.name).catch((e) => setError(e.message))
              }
            >
              Export XLSX
            </button>
          </div>
        </div>
        {d.steps.length ? (
          <ol>
            {d.steps.map((s, i) => (
              <li key={i}>{s.op}</li>
            ))}
          </ol>
        ) : (
          <p className="muted">The working copy matches the original.</p>
        )}
      </section>
    </>
  );
}
export function Explorer({ t }: ViewProps) {
  const [col, set] = useState(0),
    [other, setOther] = useState(0);
  const profiles = useMemo(() => t.columns.map((_, i) => profile(t, i)), [t]),
    p = profiles[col],
    s = p.stats;
  return (
    <>
      <section className="panel">
        <h2>Field profile</h2>
        <div className="controls">
          <Columns
            label="Inspect field"
            columns={t.columns}
            value={col}
            onChange={set}
          />
          {s && (
            <Columns
              label="Compare correlation with"
              columns={t.columns}
              value={other}
              onChange={setOther}
            />
          )}
        </div>
        <div className="kpis">
          {[
            ["Type", p.type],
            ["Missing", fmt(p.missing)],
            ["Distinct", fmt(p.distinct)],
            ["Mode", String(p.mode ?? "—")],
          ].map(([k, v]) => (
            <div className="kpi" key={k}>
              <span>{k}</span>
              <strong style={{ overflowWrap: "anywhere", fontSize: 24 }}>
                {v}
              </strong>
            </div>
          ))}
        </div>
        {s && (
          <>
            <p className="paneldesc">
              Pairwise Pearson r with {t.columns[other]} ·{" "}
              {fmt(profiles[other].stats ? correlation(t, col, other) : null)}
            </p>
            <TableView
              table={{
                columns: ["Statistic", "Value"],
                rows: [
                  ["Mean", s.mean],
                  ["Median", s.median],
                  ["Minimum", s.min],
                  ["Maximum", s.max],
                  ["Sample variance", s.variance],
                  ["Sample standard deviation", s.sd],
                  ["25th percentile", s.q1],
                  ["75th percentile", s.q3],
                  ["90th percentile", s.p90],
                  ["IQR outliers", s.outliers],
                ].map(([k, v]) => [String(k), fmt(v as number | null)]),
              }}
            />
          </>
        )}
      </section>
      <div className="twocol">
        <section className="panel">
          {s ? (
            <Chart table={t} spec={{ kind: "Histogram", x: col, y: col }} />
          ) : (
            <>
              <h2>Most frequent values</h2>
              <TableView
                table={{ columns: [p.name, "Count"], rows: p.frequencies }}
              />
            </>
          )}
        </section>
        <section className="panel">
          <div className="panelhead">
            <h2>Schema summary</h2>
          </div>
          <TableView
            table={{
              columns: ["Field", "Type", "Missing"],
              rows: profiles.map((p) => [p.name, p.type, p.missing]),
            }}
          />
        </section>
      </div>
    </>
  );
}
