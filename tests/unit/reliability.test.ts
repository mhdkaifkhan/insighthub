import { test, expect } from "vitest";
import { classify } from "../../lib/intent";
import { compareFields } from "../../lib/comparison";
import { anomalies, forecast } from "../../lib/models";
import { runSQL } from "../../lib/sql";
const t = {
  columns: ["Day", "Quantity", "Value"],
  rows: [
    ["2025-02-02", 3, 6],
    ["2025-02-01", 1, 2],
    ["2025-02-02", 2, 4],
    ["2025-02-03", null, 20],
  ],
};
test("grounded comparisons handle gaps and unsorted repeated dates", () => {
  expect(classify("What is the trend over time?")).toBe("trend");
  expect(classify("Are they correlated?")).toBe("correlation");
  expect(compareFields(t, 1, 0, "trend")).toContain("change 4");
  expect(compareFields(t, 1, 2, "correlation")).toContain("1.000 across 3");
  expect(compareFields(t, 0, 2, "correlation")).toContain("numeric fields");
  expect(compareFields({ ...t, rows: [] }, 0, 1, "trend")).toContain("Choose");
});
test("insufficient evidence and unsupported requests", () => {
  for (const q of [
    "",
    "predict tomorrow",
    "What caused the correlation?",
    "graph or SQL?",
    "what is the weather?",
  ])
    expect(classify(q)).toBeNull();
  expect(() => anomalies(t, 1)).toThrow(/four/);
});
test("held out observations do not enter the fitted evaluation line", () => {
  const rows = Array.from({ length: 10 }, (_, i) => [
    "2025-04-" + String(i + 1).padStart(2, "0"),
    i + (i >= 8 ? 100 : 0),
  ]);
  expect(forecast({ columns: ["Date", "Y"], rows }, 0, 1, 1).mae).toBeCloseTo(
    100,
  );
});
test("SQL groups filtered rows and preserves empty results", async () => {
  const result = await runSQL(
    t,
    "SELECT Day, SUM(Value) FROM dataset WHERE Quantity > 1 GROUP BY Day",
  );
  expect(result.rows).toEqual([["2025-02-02", 10]]);
  expect(
    (await runSQL(t, "SELECT * FROM dataset WHERE Quantity > 100")).rows,
  ).toEqual([]);
  await expect(runSQL(t, "SELECT * FROM ih_dataset")).rejects.toThrow();
});
