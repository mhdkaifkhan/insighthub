"use client";
import Link from "next/link";
import { useState, useEffect, useMemo, useRef } from "react";
import dynamic from "next/dynamic";
import { get, update } from "idb-keyval";
import {
  Menu,
  ChevronRight,
  UserRound,
  Upload,
  ArrowUpRight,
  Layers3,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { ThemeSwitch } from "./ThemeSwitch";
import { Brand } from "./Brand";
import { sections, pages, href } from "@/lib/navigation";
import { sample } from "@/lib/sample";
import {
  materialize,
  profile,
  fmt,
  type Dataset,
  type Table,
} from "@/lib/data";
import { Account, api } from "@/lib/store";
import { TableView } from "./Common";
import { ImportStudio, CleanStudio, Explorer } from "./DataViews";
import {
  Library,
  AccountView,
  Sharing,
  Reports,
  Help,
  Admin,
} from "./Personal";
const Chart = dynamic(() => import("./Chart"), {
  ssr: false,
  loading: () => <p className="empty">Loading chart…</p>,
});
const Builder = dynamic(() => import("./Builder"), { ssr: false });
const Lab = dynamic(() => import("./Lab"), { ssr: false });
const Assistant = dynamic(() => import("./Assistant"), { ssr: false });
const descriptions: Record<string, string> = {
  overview: "A working view of your active dataset.",
  library: "Open local datasets and manage private account copies.",
  import: "Preview a file, inspect its fields, and add it to your library.",
  clean: "Apply reversible transformations to a working copy.",
  explore: "Inspect distributions, relationships, and data quality.",
  builder: "Arrange and configure charts from the active dataset.",
  sql: "Query the active dataset in an isolated browser worker.",
  ml: "Run explainable models and inspect their assumptions.",
  assistant:
    "Ask questions using local inference and computed dataset evidence.",
  reports: "Save a statistical report and export it for review.",
  sharing: "Review exactly what a public snapshot will contain.",
  settings: "Manage your profile, sessions, and browser storage.",
  help: "A field guide to the analytics workspace.",
  admin: "Inspect aggregate account-service activity.",
};
type Local = { datasets: Dataset[]; active: string };
const initial: Local = { datasets: [sample], active: sample.id };
export type ViewProps = {
  d: Dataset;
  t: Table;
  scope: string;
  account: Account;
  notify: (s: string) => void;
  save: (d: Dataset) => Promise<void>;
};
export function Studio({ page }: { page: string }) {
  const [account, setAccount] = useState<Account>({
      user: null,
      available: false,
      email: false,
      google: false,
    }),
    [local, setLocal] = useState(initial),
    [scope, setScope] = useState(""),
    [menu, setMenu] = useState(false),
    [notice, setNotice] = useState("");
  const router = useRouter();
  useEffect(() => {
    if (!menu) return;
    function close(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenu(false);
        document.querySelector<HTMLButtonElement>(".mobiletoggle")?.focus();
      }
    }
    document.addEventListener("keydown", close);
    document
      .querySelector<HTMLAnchorElement>(".sidebar a[aria-current]")
      ?.focus();
    return () => document.removeEventListener("keydown", close);
  }, [menu]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  function notify(s: string) {
    setNotice(s);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setNotice(""), 5000);
  }
  useEffect(() => {
    let live = true;
    (async () => {
      let a: Account;
      try {
        a = await api("/api/account");
      } catch {
        a = { available: false, user: null, email: false, google: false };
      }
      const key = "ih.workspace." + (a.user?.id ?? "guest");
      let state = initial;
      try {
        state = (await get<Local>(key)) ?? initial;
      } catch {
        if (live)
          setNotice(
            "Browser storage is unavailable. Enable site storage to save changes.",
          );
      }
      if (live) {
        setAccount(a);
        setLocal(state);
        setScope(key);
      }
    })();
    return () => {
      live = false;
    };
  }, []);
  async function commit(fn: (s: Local) => Local) {
    if (!scope) throw Error("Workspace is still loading.");
    let next = local;
    await update<Local>(scope, (old) => {
      next = fn(old ?? initial);
      return next;
    });
    setLocal(next);
  }
  async function save(d: Dataset) {
    await commit((s) => {
      if (!s.datasets.some((x) => x.id === d.id) && s.datasets.length >= 12)
        throw Error("The device library holds 12 datasets. Remove one first.");
      return {
        datasets: [...s.datasets.filter((x) => x.id !== d.id), d],
        active: d.id,
      };
    });
  }
  const select = async (id: string) => commit((s) => ({ ...s, active: id }));
  async function remove(id: string) {
    await commit((s) => {
      const datasets = s.datasets.filter((d) => d.id !== id);
      if (!datasets.length) datasets.push(sample);
      return { datasets, active: s.active === id ? datasets[0].id : s.active };
    });
  }
  const d = local.datasets.find((x) => x.id === local.active) ?? sample,
    t = useMemo(() => materialize(d), [d]),
    info = pages.find((p) => p.id === page)!;
  const props = { d, t, scope, account, notify, save };
  const context = sections.find((s) =>
    s.items.some((i) => i.id === page),
  )!.label;
  return (
    <div className="shell">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <aside id="studio-nav" className={"sidebar " + (menu ? "shown" : "")}>
        <Brand />
        <nav aria-label="Studio navigation">
          {sections.map((g) => (
            <div className="navgroup" key={g.label}>
              <span className="navlabel">{g.label}</span>
              {g.items
                .filter((i) => i.id !== "admin" || account.user?.admin)
                .map((i) => (
                  <Link
                    prefetch={false}
                    key={i.id}
                    className={"navitem " + (page === i.id ? "active" : "")}
                    aria-current={page === i.id ? "page" : undefined}
                    href={href(i.id)}
                    onClick={() => setMenu(false)}
                  >
                    <i.icon size={16} strokeWidth={1.65} />
                    {i.label}
                  </Link>
                ))}
            </div>
          ))}
        </nav>
        <div className="navfoot">InsightHub · Mohmmad Kaif</div>
      </aside>
      <div style={{ minWidth: 0 }}>
        <header className="studiohead">
          <button
            className="iconbtn mobiletoggle"
            aria-label="Toggle navigation"
            aria-controls="studio-nav"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            <Menu size={18} />
          </button>
          <div className="context">
            <Layers3 size={15} /> Studio <ChevronRight size={12} />
            <strong>{info.label}</strong>
          </div>
          <div className="actions">
            <select
              aria-label="Active dataset"
              className="toolbarselect"
              value={d.id}
              onChange={(e) =>
                select(e.target.value).catch((e) => notify(e.message))
              }
            >
              {local.datasets.map((x) => (
                <option value={x.id} key={x.id}>
                  {x.name}
                  {x.id === sample.id ? " · Synthetic" : ""}
                </option>
              ))}
            </select>
            <ThemeSwitch />
            <Link
              href={account.user ? "/studio/settings" : "/account"}
              className="iconbtn"
              aria-label={account.user ? "Account settings" : "Sign in"}
            >
              <UserRound size={16} />
            </Link>
          </div>
        </header>
        <main className="studio-main" id="main">
          <div className="viewintro">
            <span className="eyebrow">
              {context} / {account.user ? "Personal studio" : "Guest studio"}
            </span>
            <h1>{page === "overview" ? "Workspace overview" : info.label}</h1>
            <p>{descriptions[page]}</p>
          </div>
          {!scope ? (
            <p role="status">Opening workspace…</p>
          ) : (
            <div className="stack" key={scope + d.id + page}>
              {page === "overview" ? (
                <Overview {...props} />
              ) : page === "import" ? (
                <ImportStudio
                  {...props}
                  onDone={() => router.push("/studio/explore")}
                />
              ) : page === "clean" ? (
                <CleanStudio {...props} />
              ) : page === "explore" ? (
                <Explorer {...props} />
              ) : page === "library" ? (
                <Library
                  {...props}
                  datasets={local.datasets}
                  select={select}
                  remove={remove}
                />
              ) : page === "builder" ? (
                <Builder {...props} />
              ) : page === "sql" || page === "ml" ? (
                <Lab {...props} mode={page} />
              ) : page === "assistant" ? (
                <Assistant {...props} />
              ) : page === "reports" ? (
                <Reports {...props} />
              ) : page === "sharing" ? (
                <Sharing {...props} />
              ) : page === "settings" ? (
                <AccountView {...props} />
              ) : page === "admin" ? (
                <Admin account={account} />
              ) : (
                <Help />
              )}
            </div>
          )}
        </main>
      </div>
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
    </div>
  );
}
function Overview({ d, t }: ViewProps) {
  const profiles = useMemo(() => t.columns.map((_, i) => profile(t, i)), [t]),
    miss = profiles.reduce((s, p) => s + p.missing, 0),
    numeric = profiles.filter((p) => p.stats).length;
  const x = Math.max(
      0,
      profiles.findIndex((p) => p.type === "Date"),
    ),
    cat = Math.max(
      0,
      profiles.findIndex((p) => p.type === "Text"),
    ),
    y = Math.max(
      0,
      profiles.findLastIndex((p) => p.type === "Number"),
    );
  return (
    <div className="stack workspace-home">
      <div className="hero-small">
        <div>
          <span className="eyebrow">ACTIVE DATASET</span>
          <h2>{d.name}</h2>
          <p>{d.source}</p>
        </div>
        <Link href="/studio/import" className="btn primary">
          <Upload size={15} /> Import data
        </Link>
      </div>
      <div className="kpis">
        {[
          ["Records", fmt(t.rows.length), "After transformations"],
          ["Fields", fmt(t.columns.length), numeric + " numeric fields"],
          [
            "Completeness",
            t.rows.length
              ? fmt(100 * (1 - miss / (t.rows.length * t.columns.length))) + "%"
              : "—",
            fmt(miss) + " missing cells",
          ],
          ["Cleaning steps", fmt(d.steps.length), "Original preserved"],
        ].map(([a, b, c]) => (
          <div className="kpi" key={a}>
            <span>{a}</span>
            <strong>{b}</strong>
            <small>{c}</small>
          </div>
        ))}
      </div>
      <div className="boards">
        <div className="board">
          <Chart table={t} spec={{ kind: "Area", x, y }} />
        </div>
        <div className="board">
          <Chart table={t} spec={{ kind: "Bar", x: cat, y }} />
        </div>
      </div>
      <section className="panel">
        <div className="panelhead">
          <h2>Data preview</h2>
          <Link href="/studio/explore" className="textlink">
            Explore fields <ArrowUpRight size={15} />
          </Link>
        </div>
        <TableView table={t} limit={6} />
      </section>
    </div>
  );
}
