import { test, expect } from "vitest";
import { parquetWriteBuffer } from "hyparquet-writer";
import { classify } from "../../lib/intent";
import { importFile } from "../../lib/imports";
test("inference on unseen questions", () => {
  for (const [q, label] of [
    ["How many observations are blank?", "missing"],
    ["Can you suggest a graph for this?", "chart"],
    ["What is the median here?", "summary"],
    ["What appears most often by frequency?", "distribution"],
    ["Give me a SQL statement", "sql"],
    ["Can I have a brief report?", "report"],
    ["What's the weather?", null],
  ])
    expect(classify(String(q)), String(q)).toBe(label);
});
test("Parquet import preserves flat columns, numbers and nulls", async () => {
  const buf = parquetWriteBuffer({
    columnData: [
      { name: "City", data: ["East", "West"] },
      { name: "Value", data: [5, null], type: "INT32" },
    ],
  });
  const { table } = await importFile(
    new File([buf], "sample.parquet"),
    "",
    "utf8",
  );
  expect(table.rows).toEqual([
    ["East", 5],
    ["West", null],
  ]);
  await expect(
    importFile(new File(["bad"], "bad.parquet"), "", "utf8"),
  ).rejects.toThrow();
});
