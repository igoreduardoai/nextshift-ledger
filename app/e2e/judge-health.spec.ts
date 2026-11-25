import { expect, test } from "@playwright/test";

test("judge mode opens the synthetic sample without a key or a second click", async ({ page }) => {
  await page.goto("/?judge=1");
  await expect(page.getByTestId("mode-banner")).toContainText("Mock mode");
  await expect(page.getByTestId("mode-banner")).toContainText("mock mode, no Firebase config");
  await expect(page.getByTestId("mode-banner")).toContainText("No key is required");
  await expect(page.getByTestId("health-report")).toContainText("mock mode, no Firebase config");
  await expect(page.getByTestId("route-airplane")).toContainText("Photo route: mock");
  await expect(page.getByTestId("route-airplane")).toContainText("Text route: offline-queue");
  await expect(page.getByTestId("route-online")).toContainText("Text route: mock");
  await expect(page.getByTestId("route-online")).not.toContainText("on-device");
  await expect(page.getByTestId("proof-airplane")).toContainText("Image bytes sent to cloud: 0");
  await expect(page.getByTestId("proof-airplane")).toContainText("Cloud calls: 0");
  await expect(page.getByTestId("proof-online")).toContainText("Image bytes sent to cloud: 0");
  await expect(page.getByTestId("proof-online")).toContainText("Cloud calls: 1");
  await expect(page.getByTestId("proof-online")).toContainText("Cloud request included the image: no");
  await expect(page.getByTestId("csv-preview")).toContainText("AHU-3");
  await expect(page.getByTestId("csv-preview")).not.toContainText("inlineData");
});

test("static /health responds without a key", async ({ request }) => {
  const response = await request.get("/health");
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({
    status: "ok",
    service: "nextshift-ledger",
    mode: "mock",
  });
});
