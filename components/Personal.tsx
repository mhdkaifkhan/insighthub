"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { del } from "idb-keyval";
import { api, Account, usePreference } from "@/lib/store";
import { snapshot } from "@/lib/snapshot";
import { type Dataset, profile, fmt, type Table } from "@/lib/data";
import { Columns, Field, Notice, TableView } from "./Common";
import type { ViewProps } from "./Studio";
type Cloud = {
  datasets: { id: string; name: string; version: number; updated: string }[];
  shares: { token: string; created: string }[];
};
function useCloud(account: Account) {
  const [cloud, setCloud] = useState<Cloud>({ datasets: [], shares: [] }),
    [error, setError] = useState("");
  async function refresh() {
    if (account.user)
      try {
        setCloud(await api("/api/library"));
        setError("");
      } catch (e) {
        setError((e as Error).message);
      }
  }
  useEffect(() => {
    if (account.user)
      api("/api/library")
        .then(setCloud)
        .catch((e) => setError(e.message));
  }, [account.user]);
  return { cloud, refresh, error };
}
export function Library({
  d,
  account,
  datasets,
  select,
  remove,
  save,
  notify,
}: ViewProps & {
  datasets: Dataset[];
  select: (id: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
}) {
  const router = useRouter(),
    [search, setSearch] = useState(""),
    [term, setTerm] = useState("");
  const { cloud, error, refresh } = useCloud(account);
  useEffect(() => {
    const timer = setTimeout(() => setTerm(search), 160);
    return () => clearTimeout(timer);
  }, [search]);
  async function run(f: () => Promise<void>) {
    try {
      await f();
    } catch (e) {
      notify((e as Error).message);
    }
  }
  return (
    <>
      <section className="panel">
        <div className="panelhead">
          <h2>On this device</h2>
          <Link href="/studio/import" className="btn primary">
            Import dataset
          </Link>
        </div>
        <Field label="Search library">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by dataset name"
          />
        </Field>
        {datasets
          .filter((x) => x.name.toLowerCase().includes(term.toLowerCase()))
          .map((x) => (
            <div className="listitem" key={x.id}>
              <div>
                <strong>{x.name}</strong>
                <br />
                <small className="muted">
                  {x.source} · {fmt(x.original.rows.length)} original rows
                </small>
              </div>
              <div className="actions">
                <button
                  className="btn outline"
                  onClick={() =>
                    run(async () => {
                      await select(x.id);
                      router.push("/studio/explore");
                    })
                  }
                >
                  Open
                </button>
                {x.id !== "sample-retail" && (
                  <button
                    className="btn outline danger"
                    onClick={() => {
                      if (
                        confirm(
                          "Delete this device copy and its transformations?",
                        )
                      )
                        run(() => remove(x.id));
                    }}
                  >
                    Delete
                  </button>
                )}
              </div>
            </div>
          ))}
        {!datasets.some((x) =>
          x.name.toLowerCase().includes(term.toLowerCase()),
        ) && <p className="empty">No datasets match your search.</p>}
      </section>
      <section className="panel">
        <div className="panelhead">
          <h2>Private account library</h2>
          {account.user && (
            <button
              className="btn outline"
              onClick={() =>
                run(async () => {
                  const payload = {
                    op: "save",
                    name: d.name,
                    data: { original: d.original, steps: d.steps },
                  };
                  if (new Blob([JSON.stringify(payload)]).size > 3000000)
                    throw Error(
                      "This copy exceeds the 3 MB account limit. It remains on this device.",
                    );
                  await api("/api/library", payload);
                  await refresh();
                  notify("Private copy saved.");
                })
              }
            >
              Save active dataset
            </button>
          )}
        </div>
        {!account.user ? (
          <p className="paneldesc">
            <Link className="textlink" href="/account">
              Sign in ↗
            </Link>{" "}
            to save private account copies.
          </p>
        ) : !cloud.datasets.length ? (
          <p className="muted">No private copies yet.</p>
        ) : (
          cloud.datasets.map((x) => (
            <div className="listitem" key={x.id}>
              <div>
                <strong>{x.name}</strong>
                <br />
                <small>
                  Saved {x.updated.slice(0, 10)} · version {x.version}
                </small>
              </div>
              <div className="actions">
                <button
                  className="btn outline"
                  onClick={() =>
                    run(async () => {
                      const r = await api(
                        "/api/library?id=" + encodeURIComponent(x.id),
                      );
                      if (
                        datasets.some((ds) => ds.id === x.id) &&
                        !confirm(
                          "Replace this device copy and its local edits with the saved version?",
                        )
                      )
                        return;
                      await save({ ...r.dataset, id: x.id });
                      notify("Private copy opened on this device.");
                    })
                  }
                >
                  Open copy
                </button>
                <button
                  className="btn outline danger"
                  onClick={() => {
                    if (
                      confirm(
                        "Delete the private dataset and its public snapshots?",
                      )
                    )
                      run(async () => {
                        await api("/api/library", { op: "delete", id: x.id });
                        await refresh();
                      });
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
        {error && <Notice>{error}</Notice>}
      </section>
    </>
  );
}
export function Sharing({ account, notify }: ViewProps) {
  const { cloud, refresh, error } = useCloud(account);
  const [selected, setSelected] = useState(""),
    [version, setVersion] = useState(0),
    [record, setRecord] = useState<Dataset | null>(null),
    [title, setTitle] = useState(""),
    [col, setCol] = useState(0),
    [review, setReview] = useState(false),
    [table, setTable] = useState<Table | null>(null);
  useEffect(() => {
    let live = true;
    setRecord(null);
    setTable(null);
    setReview(false);
    if (selected)
      api("/api/library?id=" + selected)
        .then(async (r) => {
          const { materialize } = await import("@/lib/data");
          if (live) {
            setVersion(r.version);
            setRecord(r.dataset);
            setTable(materialize(r.dataset));
            setTitle(r.dataset.name);
            setCol(0);
          }
        })
        .catch(() => {
          if (live) setSelected("");
        });
    return () => {
      live = false;
    };
  }, [selected]);
  const preview = table && title.trim() ? snapshot(table, col, title) : null;
  return (
    <>
      <section className="panel stack">
        <h2>Publish an aggregate snapshot</h2>
        <p className="muted">
          A public link includes the title, field name, total record count, and
          up to twelve category counts. Categories with fewer than three records
          are omitted. Label text can still identify people or organizations.
        </p>
        {!account.user ? (
          <Link className="textlink" href="/account">
            Sign in to share ↗
          </Link>
        ) : (
          <>
            <Field label="Private dataset">
              <select
                value={selected}
                onChange={(e) => setSelected(e.target.value)}
              >
                <option value="">Choose a saved copy</option>
                {cloud.datasets.map((x) => (
                  <option value={x.id} key={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </Field>
            {!cloud.datasets.length && (
              <Link className="textlink" href="/studio/library">
                Save a private copy in the library ↗
              </Link>
            )}
            {record && table && (
              <>
                <Field label="Public title">
                  <input
                    maxLength={100}
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      setReview(false);
                    }}
                  />
                </Field>
                <Columns
                  label="Public grouping field"
                  columns={table.columns}
                  value={col}
                  onChange={(v) => {
                    setCol(v);
                    setReview(false);
                  }}
                />
                {preview && (
                  <>
                    <h3>Public preview · {preview.title}</h3>
                    <p>{fmt(preview.records)} total records</p>
                    <TableView
                      table={{
                        columns: [preview.field, "Count"],
                        rows: preview.groups.map((g) => [g.label, g.count]),
                      }}
                    />
                    <label>
                      <input
                        type="checkbox"
                        checked={review}
                        onChange={(e) => setReview(e.target.checked)}
                      />{" "}
                      I reviewed the labels and want this snapshot to be public.
                    </label>
                    <button
                      className="btn primary"
                      disabled={!review}
                      onClick={async () => {
                        try {
                          await api("/api/library", {
                            op: "share",
                            version,
                            id: selected,
                            title,
                            col,
                          });
                          setReview(false);
                          await refresh();
                          notify("Snapshot published.");
                        } catch (e) {
                          notify((e as Error).message);
                        }
                      }}
                    >
                      Publish snapshot
                    </button>
                  </>
                )}
              </>
            )}
          </>
        )}
      </section>
      {error && <Notice>{error}</Notice>}
      {account.user && (
        <section className="panel">
          <h2>Active links</h2>
          {!cloud.shares.length && (
            <p className="empty">No public snapshots.</p>
          )}
          {cloud.shares.map((s) => (
            <div className="listitem" key={s.token}>
              <Link href={"/shared/" + s.token} className="textlink">
                View snapshot · {s.created.slice(0, 10)} ↗
              </Link>
              <div className="actions">
                <button
                  className="btn outline"
                  onClick={() =>
                    navigator.clipboard
                      .writeText(location.origin + "/shared/" + s.token)
                      .then(() => notify("Link copied."))
                      .catch(() =>
                        notify("Open the snapshot to copy its address."),
                      )
                  }
                >
                  Copy link
                </button>
                <button
                  className="btn outline danger"
                  onClick={async () => {
                    try {
                      await api("/api/library", { op: "revoke", id: s.token });
                      await refresh();
                    } catch (e) {
                      notify((e as Error).message);
                    }
                  }}
                >
                  Revoke
                </button>
              </div>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
type Report = {
  name: string;
  date: string;
  records: number;
  steps: number;
  fields: Table;
};
export function Reports({ d, t, scope, notify }: ViewProps) {
  const [reports, save] = usePreference<Report[]>(scope + ".reports", []),
    [index, setIndex] = useState(0);
  const r = reports[index];
  function capture() {
    const fields: Table = {
      columns: [
        "Field",
        "Type",
        "Missing",
        "Distinct",
        "Mean",
        "Median",
        "Minimum",
        "Maximum",
      ],
      rows: t.columns.map((_, i) => {
        const p = profile(t, i);
        return [
          p.name,
          p.type,
          p.missing,
          p.distinct,
          ...[p.stats?.mean, p.stats?.median, p.stats?.min, p.stats?.max].map(
            fmt,
          ),
        ];
      }),
    };
    save(
      [
        {
          name: d.name,
          date: new Date().toISOString(),
          records: t.rows.length,
          steps: d.steps.length,
          fields,
        },
        ...reports,
      ].slice(0, 20),
    );
    setIndex(0);
    notify("Report saved to this device.");
  }
  return (
    <>
      <section className="panel report-controls">
        <div className="panelhead">
          <h2>Report history</h2>
          <button className="btn primary" onClick={capture}>
            Generate report
          </button>
        </div>
        {reports.length ? (
          <Field label="Saved report">
            <select value={index} onChange={(e) => setIndex(+e.target.value)}>
              {reports.map((r, i) => (
                <option key={i} value={i}>
                  {r.name} · {new Date(r.date).toLocaleString()}
                </option>
              ))}
            </select>
          </Field>
        ) : (
          <p className="muted">
            Generate a report to save the current dataset statistics.
          </p>
        )}
      </section>
      {r && (
        <article className="panel report-sheet stack">
          <div className="kicker">INSIGHTHUB / ANALYTICAL REPORT</div>
          <h2>{r.name}</h2>
          <p>
            {r.date.slice(0, 10)} · {fmt(r.records)} records ·{" "}
            {r.fields.rows.length} fields · {r.steps} transformations
          </p>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  {r.fields.columns.map((c) => (
                    <th key={c}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {r.fields.rows.map((row, i) => (
                  <tr key={i}>
                    {row.map((v, j) => (
                      <td key={j}>{v}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted">
            Numeric summaries exclude missing values. Quantiles use linear
            interpolation between ordered observations.
          </p>
          <div className="actions">
            <button className="btn outline" onClick={() => window.print()}>
              Print / save PDF
            </button>
            <button
              className="btn outline danger"
              onClick={() => {
                save(reports.filter((_, i) => i !== index));
                setIndex(0);
              }}
            >
              Delete report
            </button>
          </div>
        </article>
      )}
    </>
  );
}
export function AccountView({ account, scope, notify }: ViewProps) {
  const [name, setName] = useState(account.user?.name ?? "");
  async function clearLocal() {
    await del(scope);
    for (const k of Object.keys(localStorage))
      if (k.startsWith(scope + ".")) localStorage.removeItem(k);
  }
  async function run(f: () => Promise<unknown>) {
    try {
      await f();
      location.reload();
    } catch (e) {
      notify((e as Error).message);
    }
  }
  return (
    <>
      <section className="panel stack">
        <h2>Profile and sessions</h2>
        {account.user ? (
          <>
            <p>{account.user.email}</p>
            <Field label="Display name">
              <input
                value={name}
                maxLength={100}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
            <div className="actions">
              <button
                className="btn outline"
                disabled={!name.trim()}
                onClick={() =>
                  run(() => api("/api/auth/update-user", { name: name.trim() }))
                }
              >
                Save name
              </button>
              <button
                className="btn outline"
                onClick={() =>
                  run(() => api("/api/auth/revoke-other-sessions", {}))
                }
              >
                Revoke other sessions
              </button>
              <button
                className="btn outline"
                onClick={() => run(() => api("/api/auth/sign-out", {}))}
              >
                Sign out
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="muted">
              You are using a guest workspace on this device.
            </p>
            <Link href="/account" className="textlink">
              Sign in or register ↗
            </Link>
          </>
        )}
      </section>
      <section className="panel stack">
        <h2>Data management</h2>
        <p className="muted">
          Device storage holds imported files as tables, layouts, report history
          and assistant calculations. Use a separate browser profile on shared
          devices. Account copies and public links can be removed in the
          library.
        </p>
        <div className="actions">
          <button
            className="btn outline danger"
            onClick={() => {
              if (
                confirm(
                  "Erase all local datasets, layouts, reports and conversations in this workspace?",
                )
              )
                run(clearLocal);
            }}
          >
            Erase device workspace
          </button>
          {account.user && (
            <button
              className="btn outline danger"
              onClick={() => {
                if (
                  confirm(
                    "Permanently delete your account, datasets and public links? A recent sign-in is required.",
                  )
                )
                  run(async () => {
                    await api("/api/auth/delete-user", {});
                    await clearLocal();
                  });
              }}
            >
              Delete account
            </button>
          )}
        </div>
      </section>
    </>
  );
}
export function Admin({ account }: { account: Account }) {
  const [msg, set] = useState("Loading…");
  useEffect(() => {
    if (account.user?.admin)
      api("/api/library?admin=1")
        .then((r) =>
          set(r.datasets + " private datasets in this installation."),
        )
        .catch((e) => set(e.message));
  }, [account]);
  return (
    <Notice>
      {account.user?.admin ? msg : "An administrator account is required."}
    </Notice>
  );
}
export function Help() {
  return (
    <article className="panel prose">
      <h2>Working with a dataset</h2>
      {[
        [
          "Import and inspect",
          "Choose a CSV, TSV, XLSX, flat Parquet, JSON array, or newline-delimited JSON file in Import studio. Choose its encoding or worksheet, review the preview, then add it to the library. Files can contain up to 10,000 rows, 80 columns and 160,000 cells. CSV, TSV and XLSX accept 5 MiB. JSON, NDJSON and Parquet accept 2 MiB.",
        ],
        [
          "Clean a working copy",
          "Select an operation and field in Cleaning studio. Compare the proposed preview with the original, then apply it. Undo removes the most recent step. Blank strings and nulls count as missing. Zero is an observed value.",
        ],
        [
          "Explore statistics",
          "The explorer classifies a numeric field only when every observed value parses as a finite number. It uses sample variance with n−1, linearly interpolated percentiles, pairwise-complete Pearson correlation and 1.5 × IQR outlier fences. An em dash indicates an undefined metric.",
        ],
        [
          "Configure a dashboard",
          "Choose a field and measure under Configure chart. Filter records before aggregation. Choose a template, duplicate the board, resize cards or move them with arrow buttons. Use the download control to save a PNG.",
        ],
        [
          "Write an analytical query",
          "The table is named dataset. Quote identifiers with double quotes and text with single quotes. Use SELECT, WHERE, GROUP BY, HAVING, ORDER BY, LIMIT and basic aggregate functions. The query worker stops after twelve seconds and returns at most 500 rows.",
        ],
        [
          "Interpret model results",
          "Forecasting sums observations by ISO date and fits a linear trend with chronological holdout. Clustering scales two numeric fields before K-means. Anomaly detection uses interquartile fences. Verify domain assumptions before making decisions.",
        ],
        [
          "Export and share",
          "Generate a report, then use the browser print dialog to save it as a PDF. Sign in and save a private copy to publish a reviewed aggregate snapshot. Revoking its link prevents subsequent reads. Previously downloaded copies stay with their recipients.",
        ],
        [
          "Privacy and the guest studio",
          "The guest studio keeps data on this browser profile. Account backup requires explicit saving. WebLLM downloads model assets on request and performs inference locally. Use Account & privacy to remove device data.",
        ],
      ].map(([title, desc], i) => (
        <details key={title} open={i === 0}>
          <summary>{title}</summary>
          <p>{desc}</p>
        </details>
      ))}
    </article>
  );
}
