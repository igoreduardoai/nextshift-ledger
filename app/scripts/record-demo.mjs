/**
 * Records a mock-mode walkthrough of the local preview.
 * Synthetic gauge only. No Firebase project, no key, no spoken audio.
 */
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const appDir = fileURLToPath(new URL("..", import.meta.url));
const packageDir = fileURLToPath(new URL("../..", import.meta.url));
const demoDir = path.join(packageDir, "docs", "demo");
const videoPath = path.join(demoDir, "walkthrough.webm");
const shotlistPath = path.join(demoDir, "SHOTLIST.md");
const videoEvidencePath = path.join(packageDir, "evidence", "video.yaml");
const previewUrl = "http://127.0.0.1:4173/";
const limitSec = 180;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForPreview() {
  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${previewUrl}health`);
      if (response.ok) return;
    } catch {
      // preview is still starting
    }
    await sleep(400);
  }
  throw new Error("vite preview did not serve /health");
}

function startPreview() {
  const child = spawn(
    "npm",
    ["run", "preview", "--", "--host", "127.0.0.1", "--port", "4173", "--strictPort"],
    { cwd: appDir, stdio: "ignore", detached: true },
  );
  return child;
}

function stopPreview(child) {
  if (!child?.pid) return;
  try {
    process.kill(-child.pid, "SIGTERM");
  } catch {
    try {
      child.kill("SIGTERM");
    } catch {
      // already gone
    }
  }
}

function roundSec(ms) {
  return Math.round(ms / 100) / 10;
}

const built = spawnSync("npm", ["run", "build"], { cwd: appDir, stdio: "inherit" });
if (built.status !== 0) {
  process.exit(built.status ?? 1);
}

function containerSeconds(file) {
  const probe = spawnSync(
    "ffprobe",
    ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file],
    { encoding: "utf8" },
  );
  if (probe.status !== 0) return null;
  const value = Number(probe.stdout.trim());
  return Number.isFinite(value) ? value : null;
}

const preview = startPreview();
let browser;
try {
  await waitForPreview();
  mkdirSync(demoDir, { recursive: true });
  browser = await chromium.launch();
  const videoScratch = mkdtempSync(path.join(tmpdir(), "nextshift-demo-"));
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    recordVideo: { dir: videoScratch, size: { width: 1280, height: 720 } },
  });
  const page = await context.newPage();
  const started = Date.now();
  const marks = [];
  const mark = (id, caption) => {
    const sec = roundSec(Date.now() - started);
    marks.push({ id, sec, caption });
    return sec;
  };

  await page.goto(previewUrl);
  await page.getByRole("heading", { name: "NextShift Ledger" }).waitFor();
  await page.getByTestId("mode-banner").waitFor();
  const banner = await page.getByTestId("mode-banner").innerText();
  if (!banner.includes("Mock mode") || !banner.includes("mock mode, no Firebase config")) {
    throw new Error(`expected the mock-mode banner, got: ${banner}`);
  }
  await sleep(1000);
  mark(
    "scale",
    "The product page is on screen. The lede names the night-shift handover. The banner says mock mode, no Firebase config. The first encoded frame can be blank while the page paints.",
  );
  await sleep(1000);

  await page.getByTestId("hero-columns").scrollIntoViewIfNeeded();
  await page.getByTestId("gauge-airplane").waitFor();
  await page.getByTestId("gauge-online").waitFor();
  await sleep(800);
  mark(
    "hero",
    "Both columns are on screen: the same synthetic gauge and the typed line AHU-3 supply 52F, setpoint 55, once for airplane mode and once online.",
  );
  await sleep(1000);

  await page.getByTestId("run-both").click();
  await page.getByTestId("proof-online").waitFor();
  const onlineProof = await page.getByTestId("proof-online").innerText();
  const airplaneProof = await page.getByTestId("proof-airplane").innerText();
  const onlineRoute = await page.getByTestId("route-online").innerText();
  const airplaneRoute = await page.getByTestId("route-airplane").innerText();
  const onlinePhoto = await page.getByTestId("badge-online-photo").innerText();
  const onlineText = await page.getByTestId("badge-online-text").innerText();
  const airplanePhoto = await page.getByTestId("badge-airplane-photo").innerText();
  const airplaneText = await page.getByTestId("badge-airplane-text").innerText();
  for (const [label, text, needle] of [
    ["online proof", onlineProof, "Cloud request included the image: no"],
    ["airplane proof", airplaneProof, "Cloud calls: 0"],
    ["online route", onlineRoute, "Photo route: mock"],
    ["online route", onlineRoute, "Text route: mock"],
    ["airplane route", airplaneRoute, "Text route: offline-queue"],
    ["online photo badge", onlinePhoto, "only_on_device"],
    ["online text badge", onlineText, "only_in_cloud"],
    ["airplane photo badge", airplanePhoto, "only_on_device"],
    ["airplane text badge", airplaneText, "not called"],
  ]) {
    if (!text.includes(needle)) throw new Error(`${label} missing ${needle}: ${text}`);
  }
  if (onlineRoute.includes("on-device")) {
    throw new Error(`mock route line must not say on-device: ${onlineRoute}`);
  }
  await page.getByTestId("column-online").scrollIntoViewIfNeeded();
  await sleep(600);
  mark(
    "impact",
    "The handover result is on screen. Proof lines say 0 image bytes sent. The online route line says Photo route: mock and Text route: mock. The badges show the requested modes: photo only_on_device, online text only_in_cloud, airplane text not called. Each badge is suffixed mock. This is the stand-in source, not a live Gemini call.",
  );
  await sleep(2500);

  await page.getByTestId("health-panel").scrollIntoViewIfNeeded();
  const health = await page.getByTestId("health-report").innerText();
  if (!health.includes('"mode": "mock"') || !health.includes("mock mode, no Firebase config")) {
    throw new Error(`diagnostics did not stay in mock mode: ${health}`);
  }
  mark(
    "routes",
    "Diagnostics JSON is on screen. mode is mock. routes copy the mock labels (mock or offline-queue). A cloud fallback is not relabeled on-device.",
  );
  await sleep(2000);

  await page.getByTestId("csv-panel").scrollIntoViewIfNeeded();
  const csv = await page.getByTestId("csv-preview").innerText();
  if (!csv.includes("equipment_id,reading,action") || !csv.includes("AHU-3") || csv.includes("inlineData")) {
    throw new Error(`CSV preview was not the text-only handover: ${csv}`);
  }
  mark("csv", "The morning spreadsheet panel shows the text-only CSV preview. There is no image column.");
  await sleep(2000);

  await page.getByTestId("queue-offline").click();
  await page.getByTestId("queue-count").filter({ hasText: "Queued for text rewrite: 1" }).waitFor();
  const queued = await page.getByTestId("queue-count").innerText();
  if (queued !== "Queued for text rewrite: 1") throw new Error(queued);
  await page.getByTestId("queue-panel").scrollIntoViewIfNeeded();
  mark("queue", "The offline queue holds one text row. The photo is not stored in the row.");
  await sleep(1500);

  await page.getByTestId("sync-queue").click();
  await page.getByTestId("queue-count").filter({ hasText: "Queued for text rewrite: 0" }).waitFor();
  mark(
    "sync",
    "Sync rewrites the queued text inside this browser. Mock mode does not call Firebase. The pending count returns to 0.",
  );
  await sleep(1500);

  const elapsed = roundSec(Date.now() - started);
  if (elapsed > limitSec) throw new Error(`walkthrough ran ${elapsed}s, limit is ${limitSec}s`);
  const hero = marks.find((row) => row.id === "hero");
  const scale = marks.find((row) => row.id === "scale");
  const impact = marks.find((row) => row.id === "impact");
  if (!hero || !scale || !impact) throw new Error("missing opening marks");
  if (hero.sec > 20 || scale.sec > 20 || impact.sec > 20) {
    throw new Error(`opening later than 20s: ${JSON.stringify({ hero, scale, impact })}`);
  }

  const recorded = page.video();
  await context.close();
  if (!recorded) throw new Error("Playwright did not record a video");
  await recorded.saveAs(videoPath);
  await browser.close();
  browser = undefined;

  const container = containerSeconds(videoPath);
  if (container !== null && container > limitSec) {
    throw new Error(`webm container is ${container}s, limit is ${limitSec}s`);
  }
  const durationLine =
    container === null
      ? `Recorder clock: ${elapsed}s from the first Playwright page until the last pause. ffprobe was not available, so the container duration was not read.`
      : `Recorder clock: ${elapsed}s from the first Playwright page until the last pause. WebM container duration: ${Math.round(container * 10) / 10}s.`;

  const shotlist = [
    "# NextShift Ledger walkthrough",
    "",
    "Mock mode. Synthetic gauge JPEG only. No Firebase config, no key, and no spoken audio. The captions below are synthetic text written by `app/scripts/record-demo.mjs`.",
    "",
    `${durationLine} Limit: ${limitSec}s. Regenerate with \`npm run demo:record\` in \`app/\`. That command also rewrites this file and \`evidence/video.yaml\` from the same clock.`,
    "",
    "What the screen is allowed to say in mock mode: the route line is `mock` or `offline-queue`. It does not say on-device. The badges show the requested inference mode and the stand-in source, then ` · mock`.",
    "",
    "## Shot list",
    "",
    ...marks.flatMap((row) => [`### ${row.sec}s — ${row.id}`, "", row.caption, ""]),
    "## On-screen text this run checked",
    "",
    `- Banner: ${banner.replace(/\s+/g, " ").trim()}`,
    `- Airplane route: ${airplaneRoute}`,
    `- Online route: ${onlineRoute}`,
    `- Airplane photo badge: ${airplanePhoto}`,
    `- Airplane text badge: ${airplaneText}`,
    `- Online photo badge: ${onlinePhoto}`,
    `- Online text badge: ${onlineText}`,
    `- Airplane proof: ${airplaneProof}`,
    `- Online proof: ${onlineProof}`,
    "",
  ].join("\n");
  writeFileSync(shotlistPath, `${shotlist}\n`);

  const evidence = [
    `hero_scene_start_sec: ${hero.sec}`,
    `impact_visible_by_sec: ${impact.sec}`,
    `opens_with: "NextShift Ledger page in mock mode, then the synthetic gauge columns"`,
    `scene_visible_by_sec: ${hero.sec}`,
    `scale_visible_by_sec: ${scale.sec}`,
    `synthetic_voice_label: "No spoken audio. Shotlist captions are synthetic text, not a human voice."`,
    "format: file",
    "format_ref: docs/demo/walkthrough.webm",
    "note: >",
    "  Local mock-mode recording from app/scripts/record-demo.mjs.",
    "  Times are the recorder clock, not a person's viewing.",
    "  The file is not a YouTube upload and is not the jury demo URL.",
    "  Route lines in this recording say mock or offline-queue.",
    "",
  ].join("\n");
  writeFileSync(videoEvidencePath, evidence);
  console.log(
    JSON.stringify(
      { elapsed, container, hero: hero.sec, scale: scale.sec, impact: impact.sec, videoPath },
      null,
      2,
    ),
  );
} finally {
  if (browser) await browser.close();
  stopPreview(preview);
}
