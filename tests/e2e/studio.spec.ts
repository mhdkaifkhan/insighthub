import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir } from "node:fs/promises";
test("guest import, clean, explore, query and reload", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/studio/import");
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "orders.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        "Group,Amount\nNorth,0\nNorth,10\nNorth,10\nSouth,20",
      ),
    });
  await page.getByRole("button", { name: "Add to library" }).click();
  await expect(
    page.getByRole("heading", { name: "Field profile" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Cleaning studio" }).click();
  await page.getByRole("button", { name: "Apply transformation" }).click();
  await expect(
    page.getByRole("listitem").filter({ hasText: "Remove duplicates" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "SQL playground" }).click();
  await page
    .getByLabel("SQL statement")
    .fill('SELECT SUM("Amount") AS "Total" FROM dataset');
  await page.getByRole("button", { name: "Run query" }).click();
  await expect(
    page.getByRole("cell", { name: "30", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Active dataset")).toContainText("orders");
  expect(errors).toEqual([]);
});
test("dashboard persists, ML calculates, reports print, fallback is labelled", async ({
  page,
}) => {
  await page.goto("/studio/builder");
  await page.getByRole("button", { name: "Add widget" }).click();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Remove widget 3" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Machine learning" }).click();
  await page.getByRole("combobox", { name: "Model", exact: true }).selectOption("Forecast");
  await page.getByRole("button", { name: "Run model" }).click();
  await expect(page.getByText(/holdout MAE/)).toBeVisible();
  await page.getByRole("link", { name: "Reports", exact: true }).click();
  await page.getByRole("button", { name: "Generate report" }).click();
  await expect(
    page.getByRole("button", { name: "Print / save PDF" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Insight AI" }).click();
  await page.getByRole("button", { name: "Calculate", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Calculation · summary" }),
  ).toBeVisible();
});
test("desktop and mobile screenshots, accessibility and overflow", async ({
  page,
}) => {
  const issues: string[] = [];
  page.on("pageerror", (e) => issues.push(e.message));
  page.on("requestfailed", (r) => {
    if (!r.failure()?.errorText.includes("ABORTED"))
      issues.push(r.url().split("?")[0]);
  });
  await mkdir("docs/screenshots", { recursive: true });
  for (const [name, width, height] of [
    ["desktop", 1440, 960],
    ["mobile", 390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const [suffix, path] of [
      ["landing", "/"],
      ["studio", "/studio"],
    ] as const) {
      await page.goto(path);
      if (path === "/studio")
        await page.locator(".chart canvas").first().waitFor();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBeTruthy();
      await page.screenshot({
        path: "docs/screenshots/" + name + "-" + suffix + ".png",
        fullPage: true,
      });
      const a = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      expect(
        a.violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => n.target),
        })),
      ).toEqual([]);
    }
  }
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await page.getByRole("link", { name: "Data explorer" }).click();
  await expect(
    page.getByRole("heading", { name: "Field profile" }),
  ).toBeVisible();
  expect(issues).toEqual([]);
});

