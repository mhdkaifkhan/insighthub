import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { Workbook } from "exceljs";

test("black theme, keyboard navigation, public information and responsive studio routes", async ({
  page,
}) => {
  test.setTimeout(110000);
  const issues: string[] = [];
  page.on("pageerror", (e) => issues.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") issues.push(m.text().slice(0, 100));
  });
  await page.goto("/");
  const switcher = page.getByRole("button", { name: "Switch color theme" });
  await switcher.focus();
  await page.keyboard.press("Enter");
  await page.reload();
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(9, 9, 9)",
  );
  const paths = [
    "/",
    "/account",
    "/about",
    "/privacy",
    "/contact",
    "/delete-account",
    "/terms",
    "/studio",
    ...[
      "library",
      "import",
      "clean",
      "explore",
      "builder",
      "sql",
      "ml",
      "assistant",
      "reports",
      "sharing",
      "settings",
      "help",
    ].map((x) => "/studio/" + x),
  ];
  for (const path of paths) {
    const res = await page.goto(path);
    expect(res?.status(), path).toEqual(200);
    if (path.startsWith("/studio"))
      await page
        .locator(".studio-main > .stack")
        .first()
        .waitFor({ timeout: 5000 });
    if (path === "/account")
      await page.getByText("Create a passkey account").waitFor();
    if (path === "/studio")
      await page.locator(".chart canvas").first().waitFor();
    for (const width of [1440, 820, 390]) {
      await page.setViewportSize({ width, height: 900 });
      if (path === "/studio" || path === "/studio/builder") {
        await page.locator(".chart canvas").first().waitFor();
        await expect
          .poll(() =>
            page.locator(".chart").evaluateAll((plots) =>
              plots.every((plot) => {
                const canvas = plot.querySelector("canvas");
                return (
                  !!canvas &&
                  Math.abs(canvas.clientWidth - plot.clientWidth) < 2
                );
              }),
            ),
          )
          .toBe(true);
      }
      const overflow = await page.evaluate(async () => {
        await new Promise(requestAnimationFrame);
        return document.documentElement.scrollWidth - window.innerWidth;
      });
      if (overflow > 1)
        issues.push(path + " at " + width + " exceeds width by " + overflow);
    }
    if (
      ["/", "/studio", "/account", "/privacy", "/studio/import"].includes(path)
    ) {
      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      for (const v of result.violations)
        issues.push(
          path +
            " " +
            v.id +
            " " +
            v.nodes.map((n) => n.target.join(",")).join(" "),
        );
    }
  }
  const menu = page.getByRole("button", { name: "Toggle navigation" });
  await menu.click();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await page.getByRole("button", { name: "Switch color theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(issues).toEqual([]);
});

test("invalid first sheet cannot be saved and a second sheet can be selected", async ({
  page,
}) => {
  const book = new Workbook();
  book.addWorksheet("Cover").mergeCells("A1:B1");
  book.addWorksheet("Data").addRows([
    ["x", "y"],
    [0, 5],
    [4, 10],
  ]);
  await page.goto("/studio/import");
  await page.locator("input[type=file]").setInputFiles({
    name: "sample.xlsx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: Buffer.from(await book.xlsx.writeBuffer()),
  });
  await expect(page.getByText(/Unmerge cells/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Add to library" }),
  ).toHaveCount(0);
  await page
    .getByRole("combobox", { name: "Worksheet", exact: true })
    .selectOption("Data");
  await expect(page.getByText(/2 records/)).toBeVisible();
  await page.getByRole("button", { name: "Add to library" }).click();
  await expect(
    page.getByRole("heading", { name: "Field profile" }),
  ).toBeVisible();
});

test("CPU questions use selected fields and abstain on unsupported prompts", async ({
  page,
}) => {
  await page.goto("/studio/assistant");
  const ask = async (q: string, answer: RegExp) => {
    await page.getByLabel("Ask about your dataset").fill(q);
    await page.getByRole("button", { name: "Ask local model" }).click();
    await expect(page.locator(".prose p").last()).toHaveText(answer);
  };
  await ask("How did the trend change?", /observed dates/);
  await page
    .getByLabel("Ground answers in this field")
    .selectOption({ label: "Units" });
  await ask("Are these fields correlated?", /Pearson r/);
  await ask("What caused that correlation?", /Please ask/);
});
