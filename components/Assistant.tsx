"use client";
import { useState, useRef, useEffect } from "react";
import type { WebWorkerMLCEngine } from "@mlc-ai/web-llm";
import { compareFields } from "@/lib/comparison";
import { classify } from "@/lib/intent";
import { profile, fmt } from "@/lib/data";
import { usePreference } from "@/lib/store";
import { Columns, Field, Notice } from "./Common";
import type { ViewProps } from "./Studio";
const actions = [
  "summary",
  "trend",
  "correlation",
  "missing",
  "distribution",
  "chart",
  "sql",
  "report",
] as const;
type Action = (typeof actions)[number];
async function bounded<T>(operation: Promise<T>, ms: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(Error("Model timeout")), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
export default function Assistant({ d, t, scope }: ViewProps) {
  const [col, setCol] = useState(0),
    [other, setOther] = useState(Math.max(0, t.columns.length - 1)),
    [question, setQuestion] = useState(""),
    [status, setStatus] = useState("Checking WebGPU…"),
    [supported, setSupported] = useState(false),
    [active, setActive] = useState(false),
    [busy, setBusy] = useState(false),
    [choice, setChoice] = useState<Action>("summary");
  const engine = useRef<WebWorkerMLCEngine | null>(null),
    worker = useRef<Worker | null>(null);
  const [history, save] = usePreference<{ q: string; a: string }[]>(
    scope + ".chat." + d.id,
    [],
  );
  useEffect(() => {
    let live = true;
    const gpu = (
      navigator as unknown as {
        gpu?: {
          requestAdapter: () => Promise<{ features: Set<string> } | null>;
        };
      }
    ).gpu;
    (async () => {
      try {
        const adapter = await gpu?.requestAdapter();
        const ok = !!adapter?.features.has("shader-f16");
        if (live) {
          setSupported(ok);
          setStatus(
            ok
              ? "Compatible WebGPU adapter detected."
              : "This device has no compatible WebGPU adapter. The CPU model is ready.",
          );
        }
      } catch {
        if (live)
          setStatus("WebGPU is unavailable. Calculation tools are ready.");
      }
    })();
    return () => {
      live = false;
      worker.current?.terminate();
    };
  }, []);
  async function load() {
    setBusy(true);
    try {
      const { CreateWebWorkerMLCEngine } = await import("@mlc-ai/web-llm");
      worker.current = new Worker(
        new URL("../lib/ai.worker.ts", import.meta.url),
      );
      engine.current = await bounded(
        CreateWebWorkerMLCEngine(
          worker.current,
          "Qwen2.5-0.5B-Instruct-q4f16_1-MLC",
          { initProgressCallback: (p) => setStatus(p.text) },
          { context_window_size: 1024 },
        ),
        300000,
      );
      setActive(true);
      setStatus("Local model ready.");
    } catch {
      worker.current?.terminate();
      setStatus("WebGPU could not load. The local CPU classifier is ready.");
    } finally {
      setBusy(false);
    }
  }
  function answer(action: Action): string {
    const p = profile(t, col),
      s = p.stats,
      name = p.name;
    if (!t.rows.length)
      return "This dataset has no rows. Select a populated table.";
    if (p.type === "Empty" && action !== "missing" && action !== "sql")
      return name + " has no observed values.";
    switch (action) {
      case "trend":
      case "correlation":
        return compareFields(t, col, other, action);
      case "missing":
        return (
          name +
          " has " +
          p.missing +
          " missing cells in " +
          t.rows.length +
          " records."
        );
      case "chart":
        return p.type === "Date"
          ? "Use a line chart with this date field and a numeric measure."
          : s
            ? "Use a histogram to inspect " +
              name +
              " and a box plot to compare its quartiles."
            : "Use a bar chart of counts by " + name + ".";
      case "sql":
        return (
          'SELECT "' +
          name.replaceAll('"', '""') +
          '", COUNT(*) AS "Records" FROM dataset GROUP BY "' +
          name.replaceAll('"', '""') +
          '" ORDER BY COUNT(*) DESC LIMIT 20'
        );
      case "distribution":
        return s
          ? "Quartiles of " +
              name +
              " are " +
              [s.q1, s.median, s.q3].map(fmt).join(", ") +
              ". " +
              s.outliers +
              " values lie outside the 1.5 × IQR fences."
          : "The most frequent values are " +
              p.frequencies
                .slice(0, 5)
                .map(([v, n]) => String(v) + " (" + n + ")")
                .join(", ") +
              ".";
      case "report":
        return (
          d.name +
          " contains " +
          t.rows.length +
          " records and " +
          t.columns.length +
          " fields after " +
          d.steps.length +
          " transformations. " +
          answer("summary") +
          " " +
          answer("missing")
        );
      default:
        return (
          name +
          " is a " +
          p.type.toLowerCase() +
          " field with " +
          p.distinct +
          " distinct observed values. " +
          (s
            ? "Mean " +
              fmt(s.mean) +
              ", median " +
              fmt(s.median) +
              ", range " +
              fmt(s.min) +
              " to " +
              fmt(s.max) +
              "."
            : "Its most frequent value is " +
              String(p.mode ?? "undefined") +
              ".")
        );
    }
  }
  async function ask() {
    if (!question.trim()) return;
    const local = classify(question);
    function record(intent: Action | null) {
      save(
        [
          ...history,
          {
            q: question,
            a: intent
              ? answer(intent)
              : "Please ask for one calculation. Try a summary, missing values, distribution, chart, SQL, report, trend or correlation.",
          },
        ].slice(-30),
      );
      setQuestion("");
    }
    if (
      !engine.current ||
      !active ||
      !local ||
      local === "trend" ||
      local === "correlation"
    ) {
      record(local);
      return;
    }
    setBusy(true);
    try {
      const output = await bounded(
        engine.current.chat.completions.create({
          messages: [
            {
              role: "system",
              content:
                "Classify the user question. Return exactly one word from summary, missing, distribution, chart, sql, report. Use summary for averages and range.",
            },
            { role: "user", content: question.slice(0, 600) },
          ],
          temperature: 0,
          max_tokens: 8,
        }),
        45000,
      );
      const intent = output.choices[0].message.content
        ?.toLowerCase()
        .trim()
        .replace(/[.]/g, "") as Action;
      record(actions.includes(intent) ? intent : local);
    } catch {
      worker.current?.terminate();
      engine.current = null;
      setActive(false);
      record(local);
      setStatus(
        "WebGPU stopped responding. The CPU classifier handled this question.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <section className="panel stack">
        <div className="panelhead">
          <h2>Ask about your data</h2>
          <span className="badge">
            {active ? "WebLLM" : "Local CPU classifier"}
          </span>
        </div>
        <p>
          Ask for statistics, missing values, frequencies, a chart suggestion,
          SQL or a report. A local classifier selects the calculation. Optional
          Qwen2.5 0.5B Instruct downloads roughly 300 MB plus runtime files. The
          model selects a calculation for the field you choose.
        </p>
        <Notice>{status}</Notice>
        {!active && supported && (
          <button className="btn primary" disabled={busy} onClick={load}>
            Download and load model
          </button>
        )}
        <Columns
          label="Ground answers in this field"
          columns={t.columns}
          value={col}
          onChange={setCol}
        />
        <Columns
          label="Second field for trends or correlation"
          columns={t.columns}
          value={other}
          onChange={setOther}
        />
        <p className="muted">
          Use a date and a measure for daily totals, or two numeric fields for
          correlation. Answers use the selections above.
        </p>
        <>
          <Field label="Ask about your dataset">
            <textarea
              value={question}
              maxLength={600}
              onChange={(e) => setQuestion(e.target.value)}
            />
          </Field>
          <button
            className="btn primary"
            disabled={!question.trim() || busy}
            onClick={ask}
          >
            Ask local model
          </button>
        </>
      </section>
      <section className="panel">
        <h2>Calculation tools</h2>
        <div className="controls">
          <Field label="Calculation">
            <select
              value={choice}
              onChange={(e) => setChoice(e.target.value as Action)}
            >
              {actions.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </Field>
          <button
            className="btn outline"
            onClick={() =>
              save(
                [
                  ...history,
                  { q: "Calculation · " + choice, a: answer(choice) },
                ].slice(-30),
              )
            }
          >
            Calculate
          </button>
        </div>
      </section>
      {history.length > 0 && (
        <section className="panel">
          <div className="panelhead">
            <h2>History</h2>
            <button className="btn outline" onClick={() => save([])}>
              Clear history
            </button>
          </div>
          {history.map((h, i) => (
            <div key={i} className="prose">
              <h3>{h.q}</h3>
              <p>{h.a}</p>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
