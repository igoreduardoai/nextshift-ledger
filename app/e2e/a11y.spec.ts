import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function expectClean(page: Page, label: string): Promise<void> {
  const results = await new AxeBuilder({ page }).analyze();
  const summary = results.violations
    .map((violation) => {
      const node = violation.nodes[0];
      return `${violation.id}: ${violation.help} — ${node?.html ?? ""}`;
    })
    .join("\n");
  expect(results.violations, `${label}\n${summary}`).toEqual([]);
}

test("axe finds no violations on the hero, in judge mode, or on a narrow screen", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "NextShift Ledger" })).toBeVisible();
  await expectClean(page, "initial hero");

  await page.goto("/?judge=1");
  await expect(page.getByTestId("proof-online")).toContainText("Cloud request included the image: no");
  await expectClean(page, "judge mode");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?judge=1");
  await expect(page.getByTestId("proof-airplane")).toContainText("Cloud calls: 0");
  await expectClean(page, "narrow judge mode");
});
