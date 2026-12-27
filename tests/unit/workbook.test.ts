import { Workbook } from "exceljs";
import { expect, test } from "vitest";
import { zipSync, strToU8, unzipSync, strFromU8 } from "fflate";
import { importFile } from "../../lib/imports";
const load = (data: ArrayBuffer, sheet = "") =>
  importFile(new File([data], "book.xlsx"), sheet, "utf8");
test("styled distant rows and columns, offset headers, Unicode, mixed data, dates and sparse cells", async () => {
  const b = new Workbook(),
    s = b.addWorksheet("Data");
  s.getCell("C4").value = "नाम";
  s.getCell("E4").value = "नाम";
  s.getCell("G4").value = "Date";
  s.getCell("C6").value = "李";
  s.getCell("E6").value = 0;
  s.getCell("G6").value = new Date("2025-03-02T00:00:00Z");
  s.getCell("C7").value = false;
  s.getCell("F7").value = "€";
  const parts = unzipSync(new Uint8Array(await b.xlsx.writeBuffer()));
  const path = "xl/worksheets/sheet1.xml";
  parts[path] = strToU8(
    strFromU8(parts[path])
      .replace(/<dimension[^>]+>/, '<dimension ref="A1:XFD1048576"/>')
      .replace(
        "</sheetData>",
        '<row r="1048576"><c r="XFD1048576" s="1"/></row></sheetData>',
      ),
  );
  const r = await load(zipSync(parts).buffer as ArrayBuffer);
  expect(r.table.columns).toEqual(["नाम", "नाम (2)", "Column 3", "Date"]);
  expect(r.table.rows).toEqual([
    ["李", 0, null, "2025-03-02"],
    [false, null, "€", null],
  ]);
});
test("a rejected first sheet offers another without running formulas", async () => {
  const b = new Workbook();
  b.addWorksheet("Formula").getCell("A1").value = { formula: "1+1", result: 2 };
  b.addWorksheet("Valid").addRows([["x"], [2]]);
  const file = await b.xlsx.writeBuffer();
  await expect(load(file)).rejects.toMatchObject({
    sheets: ["Formula", "Valid"],
  });
  expect((await load(file, "Valid")).table.rows).toEqual([[2]]);
});
test("real width overflow and corrupt archives fail", async () => {
  const b = new Workbook();
  b.addWorksheet("Wide").addRow(
    Array.from({ length: 81 }, (_, i) => String(i)),
  );
  await expect(load(await b.xlsx.writeBuffer())).rejects.toThrow(/80 fields/);
  await expect(load(new ArrayBuffer(32))).rejects.toThrow(/archive/);
});
test("CSV above 2 MiB is accepted within shape limits", async () => {
  const file = new File(
    ["a\n" + ("z".repeat(500) + "\n").repeat(5000)],
    "big.csv",
  );
  expect((await importFile(file, "", "utf8")).table.rows).toHaveLength(5000);
});
