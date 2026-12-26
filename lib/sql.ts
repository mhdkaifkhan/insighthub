import { type Table, number, profile } from "./data";
import initSqlJs from "sql.js";
export const quote = (s: string) => '"' + s.replaceAll('"', '""') + '"';
export function checkSQL(query: string, columns: string[]) {
  const sql = query.trim().replace(/;$/, "").trim();
  if (!sql || sql.length > 3000)
    throw Error("Use one SELECT statement under 3,000 characters.");
  const words = new Set(
    "SELECT FROM DATASET WHERE AND OR IS NULL GROUP BY ORDER ASC DESC LIMIT COUNT SUM AVG MIN MAX ROUND DISTINCT AS LIKE NOT HAVING".split(
      " ",
    ),
  );
  const tokens =
    sql.match(
      /"(?:[^"]|"")*"|'(?:[^']|'')*'|[a-z_][a-z_0-9]*|\d+(?:\.\d+)?|<>|!=|<=|>=|[()*,=<>+-]|\s+|./gi,
    ) ?? [];
  const significant = tokens.filter((s) => s.trim());
  const ids = new Set(columns.map((c) => c.toUpperCase()));
  let from = 0,
    select = 0,
    depth = 0;
  for (let i = 0; i < significant.length; i++) {
    const token = significant[i],
      u = token.toUpperCase(),
      next = significant[i + 1];
    if (u === "FROM") {
      from++;
      if (next?.toUpperCase() !== "DATASET")
        throw Error("Read only from dataset.");
    }
    if (u === "SELECT") select++;
    if (token === "(") depth++;
    if (token === ")") depth--;
    if (depth < 0 || depth > 8) throw Error("Unsupported query nesting.");
    if (
      next === "(" &&
      /^[a-z_"]/i.test(token) &&
      ![
        "COUNT",
        "SUM",
        "AVG",
        "MIN",
        "MAX",
        "ROUND",
        "WHERE",
        "AND",
        "OR",
        "HAVING",
      ].includes(u)
    )
      throw Error("Use a supported aggregate function.");
    if (
      words.has(u) ||
      (ids.has(u) && /^[A-Z_][A-Z_0-9]*$/.test(u)) ||
      /^"(?:[^"]|"")*"$/.test(token) ||
      /^'(?:[^']|'')*'$/.test(token) ||
      /^\d+(?:\.\d+)?$/.test(token) ||
      /^(?:[()*,=<>+-]|<>|!=|<=|>=)$/.test(token)
    )
      continue;
    throw Error("Unsupported SQL token. Quote column names and aliases.");
  }
  if (
    significant[0]?.toUpperCase() !== "SELECT" ||
    select !== 1 ||
    from !== 1 ||
    depth !== 0
  )
    throw Error("Use a single SELECT from dataset.");
  // Restrict the FROM clause to exactly one source, even if an input column is named JOIN.
  const at = significant.findIndex((s) => s.toUpperCase() === "FROM");
  const tail = significant[at + 2]?.toUpperCase();
  if (tail && !["WHERE", "GROUP", "ORDER", "LIMIT", "HAVING"].includes(tail))
    throw Error("Only one source table is supported.");
  return sql;
}
export async function runSQL(table: Table, query: string, wasmPath?: string) {
  const sql = checkSQL(query, table.columns);
  const engine = await initSqlJs(
      wasmPath ? { locateFile: () => wasmPath } : {},
    ),
    db = new engine.Database();
  try {
    const numeric = table.columns.map(
      (_, i) => profile(table, i).type === "Number",
    );
    db.run(
      "PRAGMA max_page_count=4096; PRAGMA temp_store=MEMORY; PRAGMA cache_size=-2048",
    );
    db.run(
      "CREATE TABLE dataset (" +
        table.columns
          .map((c, i) => quote(c) + (numeric[i] ? " REAL" : " TEXT"))
          .join(",") +
        ")",
    );
    const insert = db.prepare(
      "INSERT INTO dataset VALUES (" +
        table.columns.map(() => "?").join(",") +
        ")",
    );
    try {
      db.run("BEGIN");
      for (const r of table.rows)
        insert.run(
          r.map((v, i) =>
            v === null ? null : numeric[i] ? number(v) : String(v),
          ),
        );
      db.run("COMMIT");
    } finally {
      insert.free();
    }
    db.run("PRAGMA query_only=ON");
    const stmt = db.prepare("SELECT * FROM (" + sql + ") LIMIT 501");
    try {
      const columns = stmt.getColumnNames(),
        rows: Table["rows"] = [];
      let chars = 0;
      while (stmt.step()) {
        const row = stmt.get() as Table["rows"][0];
        chars += JSON.stringify(row).length;
        if (chars > 2000000)
          throw Error("Result exceeds 2 MB. Narrow the projection.");
        rows.push(row);
      }
      return {
        columns,
        rows: rows.slice(0, 500),
        truncated: rows.length > 500,
      };
    } finally {
      stmt.free();
    }
  } finally {
    db.close();
  }
}
