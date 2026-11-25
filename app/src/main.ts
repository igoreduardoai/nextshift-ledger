import type { HandoverModels } from "@spike/types";
import { CSV_FILENAME, GAUGE_URL, TYPED_LINE } from "./fixture";
import { describeRuntime, readAppCheckSettings, readFirebaseWebConfig, viteBuildEnv } from "./env";
import { buildHealthReport, prepareSponsorModels, reportedRoute } from "./firebase-ai-adapter";
import { cloudAllowed, startFirebase } from "./firebase-runtime";
import { loadGaugeImage } from "./load-image";
import { createMockModels } from "./mock-models";
import { defaultPolicy } from "./policy";
import { downloadTextFile, exportHandoverCsv } from "./csv-export";
import { buildQueuedHandover, createIdbQueue, syncQueuedText } from "./queue";
import { runColumn } from "./run-columns";
import { JUDGE_NOTE, judgeModeRequested } from "./judge-mode";
import { clearAlert, mountApp, paintColumn, paintHealth, paintQueue, paintSummary, showAlert } from "./view";

const root = document.querySelector<HTMLElement>("#app");
if (!root) throw new Error("Missing #app");

const env = viteBuildEnv();
const config = readFirebaseWebConfig(env);
const appCheckSettings = readAppCheckSettings(env);
const mock = config === null;
const policy = defaultPolicy();
const refs = mountApp(
  root,
  describeRuntime({
    projectId: config?.projectId ?? null,
    appCheckProvider: appCheckSettings.provider,
    appCheckDebugToken: appCheckSettings.debugToken !== null,
  }),
);

const started = config ? startFirebase(config, appCheckSettings, { dev: import.meta.env.DEV }) : null;
if (started && !refs.banner.textContent?.includes(started.appCheckNote)) {
  refs.banner.textContent = `${refs.banner.textContent} ${started.appCheckNote}`;
}

const queue = createIdbQueue(indexedDB, "nextshift-ledger");
const imagePromise = loadGaugeImage(GAUGE_URL);
let models: HandoverModels | null = null;
let latestOnlineCsv = "";
let ran = false;
let offlineQueueRoute = "idle";
let airplaneView: Awaited<ReturnType<typeof runColumn>> | null = null;
let onlineView: Awaited<ReturnType<typeof runColumn>> | null = null;

function ledgerSource(view: Awaited<ReturnType<typeof runColumn>> | null, step: "photo" | "text_polish"): {
  source?: string;
  called: boolean;
} {
  const row = view?.result.ledger.find((entry) => entry.step === step);
  return { source: row?.inferenceSource, called: Boolean(row?.cloudModelCalled) };
}

function paintDiagnostics(): void {
  const airplanePhoto = ledgerSource(airplaneView, "photo");
  const airplaneText = ledgerSource(airplaneView, "text_polish");
  const onlinePhoto = ledgerSource(onlineView, "photo");
  const onlineText = ledgerSource(onlineView, "text_polish");
  paintHealth(
    refs,
    buildHealthReport({
      mock,
      projectId: config?.projectId ?? null,
      appCheckInitialized: Boolean(started?.appCheck),
      appCheckNote: started?.appCheckNote ?? "",
      airplanePhotoSource: airplanePhoto.source,
      airplaneTextCalled: airplaneText.called,
      airplaneTextSource: airplaneText.source,
      onlinePhotoSource: onlinePhoto.source,
      onlineTextCalled: onlineText.called,
      onlineTextSource: onlineText.source,
      offlineQueue: offlineQueueRoute,
    }),
  );
}

async function refreshQueue(): Promise<void> {
  paintQueue(refs, await queue.list());
}

async function ensureModels(): Promise<HandoverModels> {
  if (models) return models;
  if (!started) {
    models = createMockModels();
    return models;
  }
  models = await prepareSponsorModels(started.app);
  return models;
}

refs.run.addEventListener("click", () => {
  void (async () => {
    clearAlert(refs);
    const runLabel = refs.run.lastChild;
    const previousLabel = runLabel?.textContent ?? "Draft handover";
    if (runLabel) runLabel.textContent = "Drafting handover…";
    refs.run.setAttribute("aria-busy", "true");
    refs.run.disabled = true;
    try {
      const image = await imagePromise;
      const active = await ensureModels();
      const allowsCloud = mock ? true : await cloudAllowed(started?.appCheck ?? null);
      const shared = {
        observation: TYPED_LINE,
        image,
        policy,
        models: active,
        appCheckAllowsCloud: allowsCloud,
        mock,
      };
      const airplane = await runColumn("airplane", shared);
      const online = await runColumn("online", shared);
      airplaneView = airplane;
      onlineView = online;
      paintColumn(refs.airplane, airplane);
      paintColumn(refs.online, online);
      paintSummary(refs, airplane, online);
      paintDiagnostics();
      latestOnlineCsv = exportHandoverCsv({
        fields: online.result.fields,
        polishedSentence: online.result.polishedSentence,
        imageStayed: online.result.imageStayed,
      });
      refs.csv.textContent = latestOnlineCsv;
      refs.download.disabled = false;
      refs.queue.disabled = false;
      ran = true;
      refs.queue.onclick = () => {
        void (async () => {
          try {
            clearAlert(refs);
            await queue.save(buildQueuedHandover(airplane.result));
            offlineQueueRoute = "offline-queue";
            paintDiagnostics();
            await refreshQueue();
          } catch (error) {
            showAlert(refs, error instanceof Error ? error.message : "The handover could not be queued.");
          }
        })();
      };
    } catch (error) {
      showAlert(refs, error instanceof Error ? error.message : "The handover could not run.");
    } finally {
      refs.run.removeAttribute("aria-busy");
      if (runLabel && runLabel.textContent === "Drafting handover…") runLabel.textContent = previousLabel;
      refs.run.disabled = false;
    }
  })();
});

if (judgeModeRequested(window.location.search)) {
  refs.banner.textContent = `${refs.banner.textContent} ${JUDGE_NOTE}`;
  const statusLine = document.querySelector('[data-testid="status-line"]');
  if (statusLine) statusLine.textContent = `${statusLine.textContent} ${JUDGE_NOTE}`;
  refs.run.click();
}

refs.download.addEventListener("click", () => {
  if (!latestOnlineCsv) return;
  downloadTextFile(CSV_FILENAME, latestOnlineCsv);
});

refs.sync.addEventListener("click", () => {
  void (async () => {
    clearAlert(refs);
    try {
      if (!ran || !models) {
        showAlert(refs, "Run the handover before syncing the queue.");
        return;
      }
      const active = models;
      const allowsCloud = mock ? true : await cloudAllowed(started?.appCheck ?? null);
      let syncSource: string | undefined;
      let syncCalled = false;
      await syncQueuedText(
        queue,
        { online: true, appCheckAllowsCloud: allowsCloud, policy },
        {
          async generateContent(request) {
            const result = await active.inCloud.generateContent(request);
            syncCalled = true;
            syncSource = result.response.inferenceSource;
            return result;
          },
        },
      );
      if (syncCalled) {
        offlineQueueRoute = mock
          ? "mock"
          : reportedRoute({ inferenceSource: syncSource, sdkCalled: true, queuedOffline: false });
      }
      paintDiagnostics();
      await refreshQueue();
    } catch (error) {
      showAlert(refs, error instanceof Error ? error.message : "The queue could not sync.");
    }
  })();
});

paintDiagnostics();

void refreshQueue().catch((error: unknown) => {
  showAlert(refs, error instanceof Error ? error.message : "The offline queue could not be opened.");
});
