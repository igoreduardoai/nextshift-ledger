import type { FirebaseApp } from "firebase/app";
import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode, InferenceSource } from "firebase/ai";
import type { GenerativeModel } from "firebase/ai";
import { CLOUD_MODEL_ID, HEADLINES } from "@spike/constants";
import { parseReading } from "@spike/reading";
import { polishAllowListedText } from "@spike/route-handover";
import type { ContentPart, HandoverFields, HandoverModels, HybridCaller, RoutingPolicy } from "@spike/types";
import { prepareFirebaseModels } from "./firebase-runtime";

/** Routes this page is willing to show. `on-device` is used only for InferenceSource.ON_DEVICE. */
export type PublicRoute = "on-device" | "cloud" | "offline-queue" | "mock" | "not-called" | "unreported";

export interface HybridTextResult {
  text: string;
  route: PublicRoute;
  inferenceSource: string;
  called: boolean;
  blockedImage: boolean;
}

export interface AbstainResult extends HybridTextResult {
  abstained: boolean;
  reading: string;
  reason: string;
}

const IMAGE_MARKERS = ["inlinedata", "image/jpeg", "image/png", "data:image/"];

export function reportedRoute(input: {
  inferenceSource?: string;
  sdkCalled: boolean;
  queuedOffline: boolean;
}): PublicRoute {
  if (!input.sdkCalled && input.queuedOffline) return "offline-queue";
  if (input.inferenceSource === InferenceSource.ON_DEVICE) return "on-device";
  if (input.inferenceSource === InferenceSource.IN_CLOUD) return "cloud";
  if (!input.sdkCalled) return "not-called";
  return "unreported";
}

export function requestCarriesImage(request: string | ContentPart[]): boolean {
  if (typeof request === "string") {
    const folded = request.toLowerCase();
    return IMAGE_MARKERS.some((marker) => folded.includes(marker));
  }
  return request.some((part) => {
    if (typeof part === "string") return requestCarriesImage(part);
    return part.inlineData !== undefined;
  });
}

/**
 * Hybrid model: prefer Gemini Nano, fall back to the cloud model.
 * API checked against firebase 13.3.0 (`HybridParams.mode`, `inCloudParams.model`)
 * and the Firebase hybrid configuration guide.
 */
export function createHybridGenerativeModel(app: FirebaseApp): GenerativeModel {
  const ai = getAI(app, { backend: new GoogleAIBackend() });
  return getGenerativeModel(ai, {
    mode: InferenceMode.PREFER_ON_DEVICE,
    inCloudParams: { model: CLOUD_MODEL_ID },
  });
}

/** Calls the hybrid model only after refusing image bytes and image metadata. */
export async function generateHybridText(
  model: {
    generateContent: (request: string | ContentPart[]) => Promise<{
      response: { text: () => string; inferenceSource?: string };
    }>;
  },
  request: string | ContentPart[],
): Promise<HybridTextResult> {
  if (requestCarriesImage(request)) {
    return {
      text: "",
      route: "not-called",
      inferenceSource: "not_called",
      called: false,
      blockedImage: true,
    };
  }
  const result = await model.generateContent(request);
  const source = result.response.inferenceSource;
  return {
    text: result.response.text(),
    route: reportedRoute({ inferenceSource: source, sdkCalled: true, queuedOffline: false }),
    inferenceSource: source || "unreported",
    called: true,
    blockedImage: false,
  };
}

/**
 * Unparseable readings abstain before any model call. A parsed reading is
 * polished with equipment_id, reading, and action only.
 */
export async function polishOrAbstain(
  model: {
    generateContent: (request: string | ContentPart[]) => Promise<{
      response: { text: () => string; inferenceSource?: string };
    }>;
  },
  fields: { equipment_id: string; reading: string; action: string; raw_observation?: string },
  input: { online: boolean; appCheckAllowsCloud: boolean },
): Promise<AbstainResult> {
  if (parseReading(fields.reading) === null) {
    return {
      abstained: true,
      reading: "",
      reason: HEADLINES.readingUnparsed,
      text: "",
      route: "not-called",
      inferenceSource: "not_called",
      called: false,
      blockedImage: false,
    };
  }
  const policy: RoutingPolicy = {
    photoMode: InferenceMode.ONLY_ON_DEVICE,
    allowCloudTextPolish: true,
    textFieldsAllowedToCloud: ["equipment_id", "reading", "action"],
  };
  const handoverFields: HandoverFields = {
    equipment_id: fields.equipment_id,
    reading: fields.reading,
    action: fields.action,
    raw_observation: fields.raw_observation ?? "",
  };
  const guarded: HybridCaller = {
    async generateContent(request) {
      const guardedResult = await generateHybridText(model, request);
      return {
        response: {
          text: () => guardedResult.text,
          inferenceSource: guardedResult.called ? guardedResult.inferenceSource : undefined,
        },
      };
    },
  };
  const polished = await polishAllowListedText(
    handoverFields,
    { online: input.online, appCheckAllowsCloud: input.appCheckAllowsCloud, policy },
    guarded,
  );
  const source = polished.row.inferenceSource;
  const called = polished.row.cloudModelCalled && source !== "not_called" && source !== "error";
  return {
    abstained: false,
    reading: fields.reading,
    reason: "",
    text: polished.polishedSentence,
    route: reportedRoute({
      inferenceSource: source,
      sdkCalled: called,
      queuedOffline: !input.online && !called,
    }),
    inferenceSource: source,
    called,
    blockedImage: false,
  };
}

/**
 * The SDK's generateContent accepts its own Part type. This wrapper only
 * forwards text. Image parts are dropped here as well as in generateHybridText.
 */
function textOnlyModel(model: GenerativeModel): {
  generateContent: (request: string | ContentPart[]) => Promise<{
    response: { text: () => string; inferenceSource?: string };
  }>;
} {
  return {
    async generateContent(request) {
      if (typeof request === "string") return model.generateContent(request);
      const text = request.filter((part): part is string => typeof part === "string");
      return model.generateContent(text);
    },
  };
}

/** Photo model stays only-on-device. The text model is the hybrid caller, with the image filter in front. */
export async function prepareSponsorModels(app: FirebaseApp): Promise<HandoverModels> {
  const photo = await prepareFirebaseModels(app);
  const hybrid = createHybridGenerativeModel(app);
  try {
    await hybrid.initializeDeviceModel();
  } catch {
    // A later generateContent records on-device unavailability or a cloud fallback.
  }
  const speak = textOnlyModel(hybrid);
  const inCloud: HybridCaller = {
    async generateContent(request) {
      const guardedResult = await generateHybridText(speak, request);
      return {
        response: {
          text: () => guardedResult.text,
          inferenceSource: guardedResult.called ? guardedResult.inferenceSource : undefined,
        },
      };
    },
  };
  return { onDevice: photo.onDevice, inCloud };
}

export function columnRouteLine(input: {
  mock: boolean;
  offline: boolean;
  photoSource?: string;
  textCalled: boolean;
  textSource?: string;
}): string {
  if (input.mock) {
    const text = input.offline ? "offline-queue" : "mock";
    return `Photo route: mock. Text route: ${text}.`;
  }
  const photo = reportedRoute({
    inferenceSource: input.photoSource,
    sdkCalled: Boolean(input.photoSource) && input.photoSource !== "not_called",
    queuedOffline: false,
  });
  const text = reportedRoute({
    inferenceSource: input.textSource,
    sdkCalled: input.textCalled,
    queuedOffline: input.offline && !input.textCalled,
  });
  return `Photo route: ${photo}. Text route: ${text}.`;
}

export interface HealthReport {
  status: "ok";
  service: "nextshift-ledger";
  mode: "mock" | "firebase";
  firebase: string;
  appCheck: "initialized" | "not-initialized";
  appCheckDetail: string;
  routes: {
    airplanePhoto: string;
    airplaneText: string;
    onlinePhoto: string;
    onlineText: string;
    offlineQueue: string;
  };
}

function photoRoute(mock: boolean, source?: string): string {
  if (mock) return "mock";
  return reportedRoute({
    inferenceSource: source,
    sdkCalled: Boolean(source) && source !== "not_called",
    queuedOffline: false,
  });
}

function textRoute(mock: boolean, offline: boolean, called: boolean, source?: string): string {
  if (mock) return offline ? "offline-queue" : "mock";
  return reportedRoute({
    inferenceSource: source,
    sdkCalled: called,
    queuedOffline: offline && !called,
  });
}

export function buildHealthReport(input: {
  mock: boolean;
  projectId: string | null;
  appCheckInitialized: boolean;
  appCheckNote: string;
  airplanePhotoSource?: string;
  airplaneTextCalled: boolean;
  airplaneTextSource?: string;
  onlinePhotoSource?: string;
  onlineTextCalled: boolean;
  onlineTextSource?: string;
  offlineQueue: string;
}): HealthReport {
  return {
    status: "ok",
    service: "nextshift-ledger",
    mode: input.mock ? "mock" : "firebase",
    firebase: input.mock
      ? "mock mode, no Firebase config"
      : `Firebase project ${input.projectId ?? "unknown"}. Hybrid mode ${InferenceMode.PREFER_ON_DEVICE}. Routes copy response.inferenceSource.`,
    appCheck: input.appCheckInitialized ? "initialized" : "not-initialized",
    appCheckDetail: input.appCheckNote,
    routes: {
      airplanePhoto: photoRoute(input.mock, input.airplanePhotoSource),
      airplaneText: textRoute(input.mock, true, input.airplaneTextCalled, input.airplaneTextSource),
      onlinePhoto: photoRoute(input.mock, input.onlinePhotoSource),
      onlineText: textRoute(input.mock, false, input.onlineTextCalled, input.onlineTextSource),
      offlineQueue: input.offlineQueue,
    },
  };
}
