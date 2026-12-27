import { metadataCache } from "@/lib/cache";
import { z } from "zod";
import { available, platform, origin } from "@/server/platform.mjs";
import { materialize, operations, validate, type Dataset } from "@/lib/data";
import { snapshot } from "@/lib/snapshot";
const schema = z.object({
  op: z.enum(["save", "delete", "share", "revoke"]),
  id: z.string().uuid().optional(),
  version: z.number().int().positive().optional(),
  name: z.string().trim().min(1).max(100).optional(),
  data: z.unknown().optional(),
  col: z.number().int().optional(),
  title: z.string().max(100).optional(),
});
const step = z.object({
  op: z.enum(operations),
  col: z.number().int().min(0).max(79),
  value: z.string().max(4096),
  replacement: z.string().max(4096),
});
async function body(req: Request) {
  const reader = req.body?.getReader();
  if (!reader) throw Error("body");
  let size = 0;
  const parts: Uint8Array<ArrayBuffer>[] = [];
  for (;;) {
    const r = await reader.read();
    if (r.done) break;
    size += r.value.length;
    if (size > 3000000) {
      await reader.cancel();
      throw Error("size");
    }
    parts.push(new Uint8Array(r.value));
  }
  return JSON.parse(await new Blob(parts).text());
}
const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Request-Id": crypto.randomUUID(),
    },
  });
async function handle(req: Request) {
  if (!available) return reply({ error: "Account services unavailable." }, 503);
  const { query, auth } = platform();
  const session = await auth.api.getSession({ headers: req.headers });
  if (
    !session ||
    (!session.user.emailVerified &&
      !(
        session.user.email.endsWith("@passkey.invalid") &&
        (
          await query('SELECT 1 FROM passkey WHERE "userId"=? LIMIT 1', [
            session.user.id,
          ] as never[])
        ).length
      ))
  )
    return reply({ error: "A verified account is required." }, 401);
  const owner = session.user.id,
    params = new URL(req.url).searchParams;
  const sql = (s: string, args: (string | number)[] = []) =>
    query(s, args as never[]);
  if (req.method === "GET") {
    if (params.has("admin")) {
      if (owner !== process.env.ADMIN_USER_ID)
        return reply({ error: "Forbidden." }, 403);
      return reply(
        (await sql("SELECT count(*) AS datasets FROM ih_dataset"))[0],
      );
    }
    const id = params.get("id");
    if (id) {
      const row = (
        await sql(
          "SELECT body,version FROM ih_dataset WHERE owner=? AND id=?",
          [owner, id],
        )
      )[0];
      return row
        ? reply({ dataset: JSON.parse(row.body), version: row.version })
        : reply({ error: "Dataset unavailable." }, 404);
    }
    const offset = Math.max(
      0,
      Math.min(10000, Number(params.get("offset")) || 0),
    );
    const cached = offset === 0 ? await metadataCache(owner, "GET") : undefined;
    const datasets =
      cached ??
      (await sql(
        "SELECT id,name,updated,version FROM ih_dataset WHERE owner=? ORDER BY updated DESC LIMIT 25 OFFSET ?",
        [owner, Math.floor(offset)],
      ));
    if (!cached && offset === 0) await metadataCache(owner, "SET", datasets);
    return reply({
      datasets,
      shares: await sql(
        "SELECT token,created FROM ih_share WHERE owner=? ORDER BY created DESC LIMIT 50",
        [owner],
      ),
    });
  }
  if (
    req.headers.get("origin") !== new URL(origin).origin ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return reply({ error: "Invalid request origin or format." }, 403);
  const bucket = Math.floor(Date.now() / 60000);
  const rate = (
    await sql(
      "INSERT INTO ih_quota(owner,bucket,hits) VALUES(?,?,1) ON CONFLICT(owner) DO UPDATE SET hits=CASE WHEN ih_quota.bucket=excluded.bucket THEN ih_quota.hits+1 ELSE 1 END, bucket=excluded.bucket RETURNING hits",
      [owner, bucket],
    )
  )[0];
  if (rate.hits > 45) return reply({ error: "Try again in one minute." }, 429);
  const input = schema.parse(await body(req)),
    now = new Date().toISOString();
  if (input.op === "save") {
    if (!input.name) throw Error("name");
    const payload = z
      .object({
        original: z.object({
          columns: z.array(z.string()).max(80),
          rows: z
            .array(
              z.array(z.union([z.string(), z.number(), z.boolean(), z.null()])),
            )
            .max(10000),
        }),
        steps: z.array(step).max(40),
      })
      .parse(input.data);
    validate(payload.original);
    const id = input.id ?? crypto.randomUUID(),
      d: Dataset = {
        ...payload,
        id,
        name: input.name,
        created: now,
        source: "Private account copy",
      };
    materialize(d);
    const rows = input.id
      ? await sql(
          "UPDATE ih_dataset SET name=?,body=?,updated=?,version=version+1 WHERE owner=? AND id=? AND version=? RETURNING version",
          [d.name, JSON.stringify(d), now, owner, id, input.version ?? 0],
        )
      : await sql(
          "INSERT INTO ih_dataset(id,owner,name,body,updated) SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM ih_dataset WHERE owner=?)<20 RETURNING version",
          [id, owner, d.name, JSON.stringify(d), now, owner],
        );
    if (rows.length) await metadataCache(owner, "DEL");
    return rows.length
      ? reply({ id, version: rows[0].version })
      : reply({ error: "Version conflict or library limit reached." }, 409);
  }
  if (!input.id) throw Error("id");
  if (input.op === "share") {
    const row = (
      await sql("SELECT body,version FROM ih_dataset WHERE owner=? AND id=?", [
        owner,
        input.id,
      ])
    )[0];
    if (!row) return reply({ error: "Dataset unavailable." }, 404);
    if (input.version !== row.version)
      return reply(
        {
          error:
            "The private copy changed. Select it again and review the latest snapshot.",
        },
        409,
      );
    const summary = snapshot(
        materialize(JSON.parse(row.body)),
        input.col ?? -1,
        input.title ?? "",
      ),
      token = crypto.randomUUID();
    const rows = await sql(
      "INSERT INTO ih_share(token,dataset,owner,snapshot,created) SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM ih_share WHERE owner=?)<50 RETURNING token",
      [token, input.id, owner, JSON.stringify(summary), now, owner],
    );
    return rows.length
      ? reply({ token })
      : reply({ error: "Revoke an existing link first." }, 409);
  }
  const rows =
    input.op === "revoke"
      ? await sql(
          "DELETE FROM ih_share WHERE owner=? AND token=? RETURNING token",
          [owner, input.id],
        )
      : await sql(
          "DELETE FROM ih_dataset WHERE owner=? AND id=? RETURNING id",
          [owner, input.id],
        );
  if (rows.length && input.op === "delete") await metadataCache(owner, "DEL");
  return rows.length
    ? reply({ ok: true })
    : reply({ error: "Item unavailable." }, 404);
}
async function route(req: Request) {
  const start = performance.now();
  let result;
  try {
    result = await handle(req);
  } catch {
    result = reply(
      {
        error:
          "Request could not be processed. Check the data and account configuration.",
      },
      400,
    );
  }
  console.info(
    JSON.stringify({
      route: "library",
      requestId: result.headers.get("X-Request-Id"),
      status: result.status,
      ms: Math.round(performance.now() - start),
    }),
  );
  return result;
}
export { route as GET, route as POST };
