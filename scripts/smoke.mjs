import { chromium } from "@playwright/test";
import { parquetWriteBuffer } from "hyparquet-writer";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const origin = new URL(process.argv[2]).origin;
const browser = await chromium.launch({
  channel: process.platform === "win32" ? "msedge" : undefined,
});
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message.slice(0, 120)));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text().slice(0, 120));
});
page.on("requestfailed", (r) => {
  if (!r.failure()?.errorText.includes("ABORTED"))
    errors.push(new URL(r.url()).pathname);
});
const shot = async (name) =>
  page.screenshot({
    path:
      (process.env.SHOT_DIR || "docs/screenshots") +
      "/production-" +
      name +
      ".png",
    fullPage: true,
  });
try {
  await mkdir("docs/screenshots", { recursive: true });
  const home = await page.goto(origin);
  console.log("Home", home.status(), home.headers()["content-encoding"]);
  assert.equal(home.status(), 200);
  await page.getByRole("link", { name: "Explore demo" }).waitFor();
  await shot("landing");
  await page.getByRole("link", { name: "Explore demo" }).click();
  await page.locator(".chart canvas").last().waitFor();
  await shot("workspace");
  for (const [route, name] of [
    ["explore", "explorer"],
    ["builder", "dashboard"],
    ["ml", "models"],
    ["assistant", "assistant"],
    ["reports", "reports"],
    ["sql", "sql"],
  ]) {
    await page.goto(origin + "/studio/" + route);
    await page.locator(".studio-main .panel").first().waitFor();
    if (route === "builder") {
      await page.locator(".chart canvas").first().waitFor();
      await page.getByRole("button", { name: "Add widget" }).click();
      await page.reload();
      await page.getByRole("button", { name: "Remove widget 3" }).waitFor();
    }
    if (route === "ml") {
      await page
        .getByRole("combobox", { name: "Model", exact: true })
        .selectOption("Forecast");
      await page.getByRole("button", { name: "Run model" }).click();
      await page.getByText(/holdout MAE/).waitFor();
      console.log(await page.getByText(/holdout MAE/).textContent());
    }
    if (route === "assistant") {
      await page.locator("textarea").fill("How many values are missing?");
      await page.getByText("Ask local model", { exact: true }).click();
      console.log(
        "CPU inference",
        await page
          .getByText(/missing cells in/)
          .first()
          .textContent(),
      );
      await page
        .getByRole("button", { name: "Calculate", exact: true })
        .click();
      await page.getByText("Calculation · summary").waitFor();
      console.log(
        "Model status",
        await page.getByRole("status").first().textContent(),
      );
    }
    if (route === "reports") {
      await page.getByRole("button", { name: "Generate report" }).click();
      await page.locator(".report-sheet").waitFor();
      console.log(
        "Report PDF bytes",
        (await page.pdf({ format: "A4" })).length,
      );
    }
    if (route === "sql") {
      await page
        .getByLabel("SQL statement")
        .fill('SELECT COUNT(*) AS "Orders" FROM dataset');
      await page.getByRole("button", { name: "Run query" }).click();
      await page.getByRole("cell", { name: "1605", exact: true }).waitFor();
    }
    await shot(name);
    console.log(route, "OK");
  }
  await page.goto(origin + "/studio/import");
  await page.locator("input[type=file]").setInputFiles({
    name: "example.parquet",
    mimeType: "application/octet-stream",
    buffer: Buffer.from(
      parquetWriteBuffer({
        columnData: [
          { name: "Item", data: ["A", "B", "B"] },
          { name: "Value", data: [0, 10, 10] },
        ],
      }),
    ),
  });
  await page.getByRole("button", { name: "Add to library" }).waitFor();
  await shot("import");
  await page.getByRole("button", { name: "Add to library" }).click();
  await page.getByRole("heading", { name: "Field profile" }).waitFor();
  await page.getByRole("link", { name: "Cleaning studio" }).click();
  await page.getByRole("button", { name: "Apply transformation" }).click();
  await page
    .getByRole("listitem")
    .filter({ hasText: "Remove duplicates" })
    .waitFor();
  await shot("cleaning");
  for (const name of ["Export CSV", "Export XLSX"]) {
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name }).click(),
    ]);
    assert.equal(await file.failure(), null);
    console.log(file.suggestedFilename());
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin);
  await shot("mobile");
  const times = [];
  for (let i = 0; i < 21; i++) {
    const start = performance.now();
    const r = await page.request.get(origin + "/api/account");
    assert.equal(r.status(), 200);
    await r.body();
    times.push(Math.round(performance.now() - start));
  }
  console.log(
    "Account first ms",
    times.shift(),
    "warm p95 ms",
    times.sort((a, b) => a - b)[18],
    "warm n",
    times.length,
  );
  console.log("Errors", errors);
  assert.equal(errors.length, 0);
} finally {
  await browser.close();
}
