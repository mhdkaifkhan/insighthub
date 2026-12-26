"use client";
import { useMemo, useState, useRef } from "react";
import {
  ArrowUp,
  ArrowDown,
  GripVertical,
  Copy,
  Maximize2,
  X,
  Plus,
} from "lucide-react";
import Chart, { kinds, type Spec, type Kind } from "./Chart";
import { Field, Columns, Notice } from "./Common";
import type { ViewProps } from "./Studio";
import { usePreference } from "@/lib/store";
import { profile, isoDate } from "@/lib/data";
type Board = { name: string; widgets: Spec[] };
export default function Builder({ t, d, scope, notify }: ViewProps) {
  const types = useMemo(() => t.columns.map((_, i) => profile(t, i).type), [t]),
    x = Math.max(0, types.indexOf("Text")),
    y = Math.max(0, types.lastIndexOf("Number")),
    date = types.indexOf("Date");
  const base: Board = {
    name: "Overview",
    widgets: [
      { kind: date >= 0 ? "Area" : "Bar", x: date >= 0 ? date : x, y },
      { kind: "Bar", x, y },
    ],
  };
  const [boards, setBoards, ready] = usePreference<Board[]>(
      scope + ".boards." + d.id,
      [base],
    ),
    [index, setIndex] = useState(0),
    [filter, setFilter] = useState(""),
    [fc, setFc] = useState(x),
    [start, setStart] = useState(""),
    [end, setEnd] = useState("");
  const drag = useRef(-1);
  const board = boards[index] ?? boards[0],
    widgets = board.widgets.map((s) => ({
      ...s,
      x: Math.min(s.x, t.columns.length - 1),
      y: Math.min(s.y, t.columns.length - 1),
    }));
  const filtered = useMemo(
    () => ({
      ...t,
      rows: t.rows.filter((r) => {
        const day = date >= 0 ? isoDate(r[date]) : null;
        return (
          (!filter ||
            String(r[fc] ?? "")
              .toLowerCase()
              .includes(filter.toLowerCase())) &&
          (!start || (!!day && day >= start)) &&
          (!end || (!!day && day <= end))
        );
      }),
    }),
    [t, fc, filter, start, end, date],
  );
  function write(list: Board[]) {
    try {
      setBoards(list);
    } catch {
      notify("Layout could not be saved. Check browser storage.");
    }
  }
  function change(s: Spec[]) {
    write(boards.map((b, i) => (i === index ? { ...b, widgets: s } : b)));
  }
  function edit(i: number, patch: Partial<Spec>) {
    change(widgets.map((v, j) => (j === i ? { ...v, ...patch } : v)));
  }
  function move(a: number, b: number) {
    if (a === b || a < 0 || b < 0 || b >= widgets.length) return;
    const next = [...widgets];
    next.splice(b, 0, next.splice(a, 1)[0]);
    change(next);
  }
  if (!ready) return <p>Loading layout…</p>;
  return (
    <>
      <section className="panel">
        <div className="panelhead">
          <h2>Dashboard layout</h2>
          <span className="badge">Device autosave</span>
        </div>
        <div className="controls">
          <Field label="Saved dashboard">
            <select value={index} onChange={(e) => setIndex(+e.target.value)}>
              {boards.map((b, i) => (
                <option value={i} key={i}>
                  {b.name}
                </option>
              ))}
            </select>
          </Field>
          <button
            className="btn outline"
            disabled={boards.length >= 8}
            onClick={() => {
              write([
                ...boards,
                { ...board, name: "Dashboard " + (boards.length + 1) },
              ]);
              setIndex(boards.length);
            }}
          >
            <Copy size={14} /> Duplicate
          </button>
          <Field label="Template">
            <select
              value=""
              onChange={(e) =>
                change(
                  e.target.value === "distribution"
                    ? [
                        { kind: "Histogram", x, y },
                        { kind: "Box plot", x, y },
                      ]
                    : base.widgets,
                )
              }
            >
              <option value="" disabled>
                Apply template…
              </option>
              <option value="overview">Overview</option>
              <option value="distribution" disabled={!types.includes("Number")}>
                Distribution
              </option>
            </select>
          </Field>
        </div>
        <div className="controls">
          <Columns
            label="Filter field"
            columns={t.columns}
            value={fc}
            onChange={setFc}
          />
          <Field label="Contains">
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="All values"
            />
          </Field>
          {date >= 0 && (
            <>
              <Field label="From date">
                <input
                  type="date"
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                />
              </Field>
              <Field label="Through date">
                <input
                  type="date"
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                />
              </Field>
            </>
          )}
        </div>
        <div className="row">
          <small className="muted">
            {filtered.rows.length} matching records
          </small>
          <button
            className="btn primary"
            disabled={widgets.length >= 8}
            onClick={() => change([...widgets, { kind: "KPI", x, y }])}
          >
            <Plus size={15} /> Add widget
          </button>
        </div>
      </section>
      {!widgets.length && (
        <Notice>Add a widget or apply a dashboard template.</Notice>
      )}
      <div className="boards">
        {widgets.map((s, i) => (
          <section
            className={"board " + (s.wide ? "wide" : "")}
            key={i}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              move(drag.current, i);
              drag.current = -1;
            }}
          >
            <div className="panelhead">
              <span
                draggable
                onDragStart={() => {
                  drag.current = i;
                }}
                className="badge"
              >
                <GripVertical size={15} /> {s.kind}
              </span>
              <div className="actions">
                {[
                  {
                    label: "Move up",
                    icon: ArrowUp,
                    act: () => move(i, i - 1),
                    disabled: i === 0,
                  },
                  {
                    label: "Move down",
                    icon: ArrowDown,
                    act: () => move(i, i + 1),
                    disabled: i === widgets.length - 1,
                  },
                  {
                    label: "Resize widget",
                    icon: Maximize2,
                    act: () => edit(i, { wide: !s.wide }),
                    disabled: false,
                  },
                  {
                    label: "Remove widget",
                    icon: X,
                    act: () => change(widgets.filter((_, j) => i !== j)),
                    disabled: false,
                  },
                ].map((c) => (
                  <button
                    key={c.label}
                    className="iconbtn"
                    aria-label={c.label + " " + (i + 1)}
                    disabled={c.disabled}
                    onClick={c.act}
                  >
                    <c.icon size={14} />
                  </button>
                ))}
              </div>
            </div>
            <Chart table={filtered} spec={s} />
            <details>
              <summary>Configure chart</summary>
              <div className="controls">
                <Field label="Chart type">
                  <select
                    value={s.kind}
                    onChange={(e) => edit(i, { kind: e.target.value as Kind })}
                  >
                    {kinds.map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                </Field>
                <Columns
                  label="Dimension"
                  columns={t.columns}
                  value={s.x}
                  onChange={(x) => edit(i, { x })}
                />
                <Columns
                  label="Measure"
                  columns={t.columns}
                  value={s.y}
                  onChange={(y) => edit(i, { y })}
                />
              </div>
            </details>
          </section>
        ))}
      </div>
    </>
  );
}
