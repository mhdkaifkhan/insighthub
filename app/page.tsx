import Link from "next/link";
import {
  ArrowUpRight,
  ArrowRight,
  Database,
  SlidersHorizontal,
  ChartNoAxesColumnIncreasing,
  LockKeyhole,
} from "lucide-react";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { Brand } from "@/components/Brand";
import { Terrain } from "@/components/Terrain";
import { sample } from "@/lib/sample";
import { fmt } from "@/lib/data";
export default function Home() {
  return (
    <>
      <a href="#main" className="skip">
        Skip to content
      </a>
      <header className="sitebar">
        <div className="wrap sitebarinner">
          <Brand />
          <nav aria-label="Main">
            <a href="#workflow">Workflow</a>
            <Link href="/studio/help">Field guide</Link>
            <a
              className="external"
              href="https://github.com/mhdkaifkhan/insighthub"
            >
              GitHub <ArrowUpRight size={14} />
            </a>
          </nav>
          <div className="header-actions">
            <ThemeSwitch />
            <Link className="btn dark" href="/studio">
              Open workspace <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>
      </header>
      <main id="main" className="wrap landing">
        <section className="hero">
          <div className="hero-copy">
            <div className="kicker">
              <span className="line" /> DATA ANALYTICS STUDIO
            </div>
            <h1>
              Turn data into
              <br />
              <em>decisions.</em>
            </h1>
            <p>
              From the first spreadsheet to the final insight. Clean, explore,
              and visualize your data in one private workspace.
            </p>
            <div className="actions">
              <Link className="btn primary" href="/studio">
                Explore demo <ArrowRight size={17} />
              </Link>
              <Link className="btn subtle" href="/studio/import">
                Import your data <ArrowUpRight size={15} />
              </Link>
            </div>
          </div>
          <Terrain />
        </section>
        <section className="workflow" id="workflow">
          <div className="sectionhead">
            <div>
              <div className="kicker">
                <span className="line" /> THE WORKSPACE
              </div>
              <h2>From source to insight.</h2>
            </div>
            <Link className="textlink" href="/studio/help">
              Read the field guide <ArrowUpRight size={16} />
            </Link>
          </div>
          <div className="workflow-grid">
            {[
              {
                icon: Database,
                title: "Import your data",
                desc: "Preview spreadsheets and structured files before adding them to your library.",
                route: "import",
                label: "Open import studio",
              },
              {
                icon: SlidersHorizontal,
                title: "Prepare & explore",
                desc: "Trace missing values, clean columns, and inspect the shape of your data.",
                route: "explore",
                label: "Explore sample data",
              },
              {
                icon: ChartNoAxesColumnIncreasing,
                title: "Build a dashboard",
                desc: "Turn measures and dimensions into charts you can adjust and export.",
                route: "builder",
                label: "Open dashboard builder",
              },
            ].map((item, i) => (
              <Link
                key={item.route}
                className="workflow-card"
                href={"/studio/" + item.route}
              >
                <div className="cardcap">
                  <item.icon size={23} strokeWidth={1.5} />
                  <span className="mono">0{i + 1} / 03</span>
                </div>
                <h3>{item.title}</h3>
                <p>{item.desc}</p>
                <span className="cardlink">
                  {item.label}
                  <ArrowRight size={15} />
                </span>
              </Link>
            ))}
          </div>
        </section>
        <section className="demo-strip">
          <div>
            <div className="kicker">
              <span className="dot" /> SAMPLE DATASET
            </div>
            <h2>Retail sales</h2>
            <p>
              {fmt(sample.original.rows.length)} synthetic orders · 6 fields ·
              January–June 2025
            </p>
          </div>
          <Link href="/studio" className="btn outline">
            Open sample <ArrowRight size={16} />
          </Link>
        </section>
      </main>
      <footer className="wrap footer">
        <nav className="actions" aria-label="Information">
          <Link href="/about">About</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/contact">Contact</Link>
          <Link href="/delete-account">Account deletion</Link>
        </nav>
        <span>
          <LockKeyhole size={14} /> Browser-local guest workspace
        </span>
        <span>
          Built by{" "}
          <a href="https://www.linkedin.com/in/mohmmad-kaif-72904a314/">
            Mohmmad Kaif ↗
          </a>
        </span>
      </footer>
    </>
  );
}
