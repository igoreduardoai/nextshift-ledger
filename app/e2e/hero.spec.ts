import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const imageBase64 = readFileSync(new URL("../public/synthetic-gauge.jpg", import.meta.url)).toString("base64");

test("hero flow in mock mode keeps the image off the cloud path and downloads a text CSV", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "NextShift Ledger" })).toBeVisible();
  await expect(page.getByTestId("mode-banner")).toContainText("Mock mode");
  await expect(page.getByTestId("typed-line-airplane")).toHaveText("AHU-3 supply 52F, setpoint 55");
  await expect(page.getByTestId("typed-line-online")).toHaveText("AHU-3 supply 52F, setpoint 55");

  const airplaneImage = page.getByTestId("gauge-airplane");
  const onlineImage = page.getByTestId("gauge-online");
  await expect(airplaneImage).toBeVisible();
  await expect(onlineImage).toBeVisible();
  const widths = await Promise.all([
    airplaneImage.evaluate((img: HTMLImageElement) => img.naturalWidth),
    onlineImage.evaluate((img: HTMLImageElement) => img.naturalWidth),
  ]);
  expect(widths[0]).toBeGreaterThan(0);
  expect(widths[1]).toBe(widths[0]);

  await page.getByTestId("run-both").click();
  await expect(page.getByTestId("badge-airplane-photo")).toContainText("only_on_device");
  await expect(page.getByTestId("badge-online-photo")).toContainText("only_on_device");
  await expect(page.getByTestId("badge-airplane-text")).toContainText("not called");
  await expect(page.getByTestId("badge-online-text")).toContainText("only_in_cloud");
  await expect(page.getByTestId("proof-airplane")).toContainText("Image bytes sent to cloud: 0");
  await expect(page.getByTestId("proof-airplane")).toContainText("Cloud calls: 0");
  await expect(page.getByTestId("proof-airplane")).toContainText("Cloud request included the image: no");
  await expect(page.getByTestId("proof-online")).toContainText("Image bytes sent to cloud: 0");
  await expect(page.getByTestId("proof-online")).toContainText("Cloud calls: 1");
  await expect(page.getByTestId("proof-online")).toContainText("Cloud request included the image: no");
  await expect(page.getByTestId("excerpt-online")).not.toContainText("inlineData");
  await expect(page.getByTestId("excerpt-online")).toContainText("equipment_id: AHU-3");

  const preview = await page.getByTestId("csv-preview").innerText();
  expect(preview).toContain("equipment_id,reading,action,raw_observation,polished_sentence,image_stayed");
  expect(preview).toContain("AHU-3");
  expect(preview).not.toContain(imageBase64);
  expect(preview).not.toContain("inlineData");

  const downloadPromise = page.waitForEvent("download");
  await page.getByTestId("download-csv").click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("nextshift-handover.csv");
  const saved = test.info().outputPath("nextshift-handover.csv");
  await download.saveAs(saved);
  const csv = readFileSync(saved, "utf8");
  expect(csv).toBe(preview.endsWith("\n") ? preview : `${preview}\n`);
  expect(csv).not.toContain(imageBase64);

  await page.getByTestId("queue-offline").click();
  await expect(page.getByTestId("queue-count")).toHaveText("Queued for text rewrite: 1");
  const pending = await page.getByTestId("queue-list").innerText();
  expect(pending).toContain("pending_text_polish");
  expect(pending).not.toContain(imageBase64);

  await page.getByTestId("sync-queue").click();
  await expect(page.getByTestId("queue-count")).toHaveText("Queued for text rewrite: 0");
  const synced = await page.getByTestId("queue-list").innerText();
  expect(synced).toContain("synced");
  expect(synced).toContain("AHU-3");
  expect(synced).not.toContain(imageBase64);
});

test("hero remains usable on a narrow viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByTestId("run-both")).toBeVisible();
  await page.getByTestId("run-both").click();
  await expect(page.getByTestId("column-airplane")).toBeVisible();
  await expect(page.getByTestId("column-online")).toBeVisible();
  await expect(page.getByTestId("proof-online")).toContainText("Cloud request included the image: no");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
  expect(overflow).toBe(true);
});
