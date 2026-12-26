import { notFound } from "next/navigation";
import { available, platform } from "@/server/platform.mjs";
import { Brand } from "@/components/Brand";
import { type Snapshot } from "@/lib/snapshot";
export const dynamic = "force-dynamic";
export default async function Shared({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (!available || !/^[\da-f-]{36}$/i.test(token)) notFound();
  const row = (
    await platform().query("SELECT snapshot FROM ih_share WHERE token=?", [
      token,
    ] as never[])
  )[0];
  if (!row) notFound();
  const s: Snapshot = JSON.parse(row.snapshot);
  return (
    <>
      <header className="sitebar">
        <div className="wrap sitebarinner">
          <Brand />
          <span className="badge">Read-only snapshot</span>
        </div>
      </header>
      <main className="wrap studio-main stack">
        <span className="eyebrow">SHARED DASHBOARD</span>
        <h1>{s.title}</h1>
        <p>
          {s.records.toLocaleString("en-US")} records · grouped by {s.field}
        </p>
        <section className="panel">
          <h2>{s.field} distribution</h2>
          {s.groups.map((g, i) => (
            <div className="listitem" key={i}>
              <span>{g.label}</span>
              <div style={{ width: "45%" }}>
                <div
                  className="sharebar"
                  style={{ width: (g.count / s.groups[0].count) * 100 + "%" }}
                />
              </div>
              <strong>{g.count}</strong>
            </div>
          ))}
          {!s.groups.length && (
            <p>No groups meet the three-record threshold.</p>
          )}
        </section>
      </main>
    </>
  );
}
