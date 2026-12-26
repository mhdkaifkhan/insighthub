import { type Table, csv } from "./data";
export function download(blob: Blob, name: string) {
  const a = document.createElement("a"),
    url = URL.createObjectURL(blob);
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function exportCSV(t: Table, name: string) {
  download(
    new Blob(["\uFEFF", csv(t)], { type: "text/csv;charset=utf-8" }),
    name + ".csv",
  );
}
export async function exportExcel(t: Table, name: string) {
  const { Workbook } = await import("exceljs");
  const book = new Workbook();
  const sheet = book.addWorksheet("Data");
  sheet.addRows([t.columns, ...t.rows]);
  sheet.views = [{ state: "frozen", ySplit: 1 }];
  sheet.getRow(1).font = { bold: true };
  const buffer = await book.xlsx.writeBuffer();
  download(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    name + ".xlsx",
  );
}
