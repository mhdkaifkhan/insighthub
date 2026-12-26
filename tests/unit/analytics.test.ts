import { describe, it, expect } from "vitest";
import { Workbook } from "exceljs";
import { parseText, records, importFile } from "../../lib/imports";
import {
  profile,
  correlation,
  transform,
  csv,
  validate,
  isoDate,
  type Table,
  type Step,
  materialize,
} from "../../lib/data";
import { forecast, clusters, anomalies } from "../../lib/models";
import { checkSQL, runSQL } from "../../lib/sql";
import { snapshot } from "../../lib/snapshot";
import { sample } from "../../lib/sample";
const t: Table = {
  columns: ["v", "w"],
  rows: [
    [0, 0],
    [1, 2],
    [2, 4],
    [3, 6],
    [4, 8],
    [null, null],
  ],
};
describe("statistics", () => {
  it("keeps zero, excludes missing, and uses sample variance", () => {
    const p = profile(t, 0);
    expect(p.missing).toBe(1);
    expect(p.stats).toMatchObject({
      mean: 2,
      median: 2,
      min: 0,
      max: 4,
      variance: 2.5,
      q1: 1,
      q3: 3,
      p90: 3.6,
    });
  });
  it("handles empty and constant series", () => {
    expect(profile({ ...t, rows: [] }, 0).type).toBe("Empty");
    expect(
      correlation(
        {
          columns: t.columns,
          rows: [
            [2, 2],
            [2, 4],
          ],
        },
        0,
        1,
      ),
    ).toBeNull();
    expect(profile({ ...t, rows: [[1, 1]] }, 0).stats?.sd).toBeNull();
  });
  it("returns the pairwise correlation", () =>
    expect(correlation(t, 0, 1)).toBeCloseTo(1));
  it("rejects invalid calendar dates", () => {
    expect(isoDate("2025-02-30")).toBeNull();
    expect(isoDate("2024-02-29")).toBe("2024-02-29");
  });
});
describe("import and export", () => {
  it("reads quoted delimiters, embedded newlines, BOM and empty cells", () =>
    expect(
      parseText('\uFEFFa,b\r\n"x,y","one\ntwo"\r\n0,', "csv").rows,
    ).toEqual([
      ["x,y", "one\ntwo"],
      ["0", null],
    ]));
  it("preserves ragged JSON record keys and scalar types", () =>
    expect(records([{ a: 0 }, { b: false }])).toEqual({
      columns: ["a", "b"],
      rows: [
        [0, null],
        [null, false],
      ],
    }));
  it("reads TSV and NDJSON", () => {
    expect(parseText("a\tb\n1\t2", "tsv").columns).toEqual(["a", "b"]);
    expect(parseText('{"a":1}\n{"a":2}', "ndjson").rows).toEqual([[1], [2]]);
  });
  it.each([
    ["a,a\n1,2", "csv"],
    ["a,b\n1", "csv"],
    ['"broken', "csv"],
    ['[{"a":{}}]', "json"],
    ['{"a":true}\nx', "ndjson"],
  ])("rejects invalid file %s", (text, format) =>
    expect(() => parseText(text, format)).toThrow(),
  );
  it("rejects oversize datasets", () =>
    expect(() =>
      validate({ columns: ["a"], rows: Array(10001).fill([1]) }),
    ).toThrow());
  it("escapes spreadsheet formulas and embedded quotes", () =>
    expect(csv({ columns: ["v"], rows: [[" =1"], [-2], ['a"b']] })).toBe(
      '"v"\r\n"\' =1"\r\n"-2"\r\n"a""b"',
    ));
  it("reads both sheets in a real XLSX workbook", async () => {
    const book = new Workbook();
    book.addWorksheet("First").addRows([["a"], [1]]);
    book.addWorksheet("Second").addRows([["b"], [0], [3]]);
    const f = new File([await book.xlsx.writeBuffer()], "sample.xlsx");
    const r = await importFile(f, "Second", "utf-8");
    expect(r.sheets).toEqual(["First", "Second"]);
    expect(r.table.rows).toEqual([[0], [3]]);
  });
});
describe("transformations", () => {
  const input: Table = {
    columns: ["x", "y"],
    rows: [
      [" A ", 0],
      [" A ", 0],
      ["b", null],
    ],
  };
  const step = (op: Step["op"], col = 0, value = "", replacement = "") => ({
    op,
    col,
    value,
    replacement,
  });
  it.each<[Step, unknown]>([
    [
      step("Remove duplicates"),
      [
        [" A ", 0],
        ["b", null],
      ],
    ],
    [
      step("Trim text"),
      [
        ["A", 0],
        ["A", 0],
        ["b", null],
      ],
    ],
    [
      step("Drop missing", 1),
      [
        [" A ", 0],
        [" A ", 0],
      ],
    ],
    [
      step("Fill missing", 1, "5"),
      [
        [" A ", 0],
        [" A ", 0],
        ["b", "5"],
      ],
    ],
    [
      step("Find and replace", 0, "b", "c"),
      [
        [" A ", 0],
        [" A ", 0],
        ["c", null],
      ],
    ],
    [step("Keep matching", 0, "b"), [["b", null]]],
    [step("Remove column"), [[0], [0], [null]]],
  ])("applies %o without mutating the input", (s, expected) => {
    expect(transform(input, s).rows).toEqual(expected);
    expect(input.rows[0]).toEqual([" A ", 0]);
  });
  it("replays and undoes recipes", () => {
    const d = {
      ...sample,
      original: input,
      steps: [step("Remove duplicates"), step("Rename column", 0, "label")],
    };
    expect(materialize(d).columns[0]).toBe("label");
    expect(materialize({ ...d, steps: [] }).rows).toEqual(input.rows);
  });
  it("sorts numerics and caps outliers", () => {
    const skew = { columns: ["v"], rows: [[10], [0], [1], [2], [1], [99]] };
    expect(transform(skew, step("Sort ascending")).rows[0]).toEqual([0]);
    expect(transform(skew, step("Cap outliers")).rows.at(-1)![0]).toBeLessThan(
      99,
    );
  });
});
describe("models", () => {
  it("fits a known trend on chronological dates", () => {
    const series = {
      columns: ["date", "value"],
      rows: Array.from({ length: 20 }, (_, i) => [
        "2025-01-" + String(i + 1).padStart(2, "0"),
        2 * i + 1,
      ]),
    };
    const r = forecast(series, 0, 1, 2);
    expect(r).toMatchObject({
      mae: 0,
      train: 16,
      holdout: 4,
      rows: [
        ["2025-01-21", 41],
        ["2025-01-22", 43],
      ],
    });
  });
  it("finds two well-separated groups", () =>
    expect(
      clusters(
        {
          columns: ["x", "y"],
          rows: [
            [0, 0],
            [1, 1],
            [100, 99],
            [101, 100],
          ],
        },
        0,
        1,
        2,
      ).map((r) => r[1]),
    ).toEqual([2, 2]));
  it("detects an extreme observation", () =>
    expect(
      anomalies({ columns: ["v"], rows: [[1], [2], [3], [3], [4], [90]] }, 0)
        .rows,
    ).toEqual([[90]]));
  it("rejects unsuitable inputs", () => {
    expect(() => forecast(t, 0, 1, 3)).toThrow();
    expect(() => clusters(t, 0, 0, 2)).toThrow();
  });
});
describe("query and sharing boundaries", () => {
  it.each([
    "DELETE FROM dataset",
    "SELECT * FROM other",
    "PRAGMA table_list",
    "SELECT * FROM dataset; SELECT 1",
    "SELECT * FROM dataset, dataset",
  ])("rejects unsupported query %s", (q) =>
    expect(() => checkSQL(q, t.columns)).toThrow(),
  );
  it("aggregates in real SQLite WASM", async () =>
    expect(
      (
        await runSQL(
          t,
          'SELECT AVG("v") AS "Average", COUNT(*) AS "N" FROM dataset',
        )
      ).rows,
    ).toEqual([[2, 6]]));
  it("limits large result sets", async () => {
    const r = await runSQL(sample.original, "SELECT * FROM dataset");
    expect(r.rows.length).toBe(500);
    expect(r.truncated).toBe(true);
  });
  it("returns only intentionally selected aggregate fields", () =>
    expect(
      snapshot(
        {
          columns: ["region", "private"],
          rows: [
            ["East", 1],
            ["East", 2],
            ["East", 3],
            ["West", 4],
          ],
        },
        0,
        "Public",
      ),
    ).toEqual({
      title: "Public",
      field: "region",
      records: 4,
      groups: [{ label: "East", count: 3 }],
    }));
});
