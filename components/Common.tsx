"use client";
import { useState } from "react";
import { ChevronRight, ChevronLeft, Download } from "lucide-react";
import { type Table, fmt } from "@/lib/data";
import { exportCSV } from "@/lib/download";
export function TableView({
  table,
  limit = 12,
}: {
  table: Table;
  limit?: number;
}) {
  const [offset, set] = useState(0);
  const page = Math.min(
    offset,
    Math.max(0, Math.ceil(table.rows.length / limit) - 1),
  );
  return (
    <div className="tablewrap">
      <div
        className="table-scroll"
        tabIndex={0}
        role="region"
        aria-label="Data table"
      >
        <table>
          <thead>
            <tr>
              {table.columns.map((c, i) => (
                <th key={i} scope="col">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.slice(page * limit, (page + 1) * limit).map((r, i) => (
              <tr key={i}>
                {r.map((v, j) => (
                  <td key={j}>
                    {v === null ? <i className="muted">null</i> : String(v)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="tablefoot">
        <span>
          {table.rows.length
            ? fmt(page * limit + 1) +
              "–" +
              fmt(Math.min((page + 1) * limit, table.rows.length))
            : "0"}{" "}
          of {fmt(table.rows.length)} rows
        </span>
        <div className="actions">
          <button
            className="iconbtn"
            aria-label="Previous rows"
            disabled={!page}
            onClick={() => set(page - 1)}
          >
            <ChevronLeft size={15} />
          </button>
          <button
            className="iconbtn"
            aria-label="Next rows"
            disabled={(page + 1) * limit >= table.rows.length}
            onClick={() => set(page + 1)}
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
export function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
export function Columns({
  label,
  columns,
  value,
  onChange,
}: {
  label: string;
  columns: string[];
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <Field label={label}>
      <select value={value} onChange={(e) => onChange(+e.target.value)}>
        {columns.map((c, i) => (
          <option key={i} value={i}>
            {c}
          </option>
        ))}
      </select>
    </Field>
  );
}
export function Export({ table, name }: { table: Table; name: string }) {
  return (
    <button className="btn outline" onClick={() => exportCSV(table, name)}>
      <Download size={15} /> Export CSV
    </button>
  );
}
export function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p className="notice" role="status">
      {children}
    </p>
  );
}
