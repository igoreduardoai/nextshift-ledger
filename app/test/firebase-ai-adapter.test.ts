import { beforeEach, describe, expect, it, vi } from "vitest";
import { InferenceSource } from "firebase/ai";

const sdk = vi.hoisted(() => {
  const generateContent = vi.fn();
  const initializeDeviceModel = vi.fn(async () => undefined);
  return {
    generateContent,
    initializeDeviceModel,
    getAI: vi.fn(() => ({ name: "ai" })),
    getGenerativeModel: vi.fn(() => ({ generateContent, initializeDeviceModel })),
  };
});

vi.mock("firebase/ai", () => {
  class GoogleAIBackend {}
  return {
    GoogleAIBackend,
    InferenceMode: {
      PREFER_ON_DEVICE: "prefer_on_device",
      ONLY_ON_DEVICE: "only_on_device",
      ONLY_IN_CLOUD: "only_in_cloud",
      PREFER_IN_CLOUD: "prefer_in_cloud",
    },
    InferenceSource: {
      ON_DEVICE: "on_device",
      IN_CLOUD: "in_cloud",
    },
    getAI: sdk.getAI,
    getGenerativeModel: sdk.getGenerativeModel,
  };
});

vi.mock("firebase/app", () => ({
  initializeApp: vi.fn(() => ({ name: "test-app" })),
}));

vi.mock("@spike/hybrid-client", () => ({
  createHandoverModels: vi.fn(() => ({
    onDevice: { initializeDeviceModel: vi.fn(async () => undefined), generateContent: vi.fn() },
    inCloud: { generateContent: vi.fn() },
  })),
  prepareOnDeviceModel: vi.fn(async () => undefined),
}));

import { GoogleAIBackend, InferenceMode, getAI, getGenerativeModel } from "firebase/ai";
import { CLOUD_MODEL_ID } from "@spike/constants";
import { HEADLINES } from "@spike/constants";
import {
  buildHealthReport,
  columnRouteLine,
  createHybridGenerativeModel,
  generateHybridText,
  polishOrAbstain,
  prepareSponsorModels,
  reportedRoute,
} from "../src/firebase-ai-adapter";

const app = { name: "test-app" } as never;
const IMAGE = "IMAGEPAYLOAD9f3c2aSYNTHETICGAUGEBYTES";

function sdkResult(text: string, inferenceSource: string) {
  return { response: { text: () => text, inferenceSource } };
}

describe("Firebase AI Logic hybrid adapter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sdk.generateContent.mockResolvedValue(sdkResult('{"equipment_id":"AHU-3"}', InferenceSource.ON_DEVICE));
  });

  it("creates a prefer-on-device hybrid model on the Gemini Developer API backend", () => {
    createHybridGenerativeModel(app);
    expect(getAI).toHaveBeenCalledOnce();
    expect(vi.mocked(getAI).mock.calls[0][1]?.backend).toBeInstanceOf(GoogleAIBackend);
    expect(getGenerativeModel).toHaveBeenCalledOnce();
    expect(vi.mocked(getGenerativeModel).mock.calls[0][1]).toEqual({
      mode: InferenceMode.PREFER_ON_DEVICE,
      inCloudParams: { model: CLOUD_MODEL_ID },
    });
    expect(sdk.initializeDeviceModel).not.toHaveBeenCalled();
  });

  it("reports on-device only when the SDK inferenceSource is on_device", async () => {
    sdk.generateContent.mockResolvedValueOnce(
      sdkResult('{"equipment_id":"AHU-3","reading":"52F","action":"check setpoint"}', InferenceSource.ON_DEVICE),
    );
    const result = await generateHybridText(
      { generateContent: sdk.generateContent },
      "equipment_id: AHU-3\nreading: 52F\naction: check setpoint",
    );
    expect(result.called).toBe(true);
    expect(result.blockedImage).toBe(false);
    expect(result.route).toBe("on-device");
    expect(result.inferenceSource).toBe(InferenceSource.ON_DEVICE);
    expect(sdk.generateContent).toHaveBeenCalledOnce();
  });

  it("reports cloud when the SDK falls back and does not relabel that call as on-device", async () => {
    sdk.generateContent.mockResolvedValueOnce(sdkResult("AHU-3 supply is 52F; check the setpoint.", InferenceSource.IN_CLOUD));
    const result = await generateHybridText(
      { generateContent: sdk.generateContent },
      "equipment_id: AHU-3\nreading: 52F\naction: check setpoint",
    );
    expect(result.route).toBe("cloud");
    expect(result.route).not.toBe("on-device");
    expect(result.inferenceSource).toBe(InferenceSource.IN_CLOUD);
    expect(reportedRoute({ inferenceSource: InferenceSource.IN_CLOUD, sdkCalled: true, queuedOffline: false })).toBe(
      "cloud",
    );
  });

  it("blocks an image payload before any hybrid generateContent call", async () => {
    const result = await generateHybridText({ generateContent: sdk.generateContent }, [
      "Extract the gauge.",
      { inlineData: { mimeType: "image/jpeg", data: IMAGE } },
    ]);
    expect(sdk.generateContent).not.toHaveBeenCalled();
    expect(result.called).toBe(false);
    expect(result.blockedImage).toBe(true);
    expect(result.route).toBe("not-called");

    const embedded = await generateHybridText(
      { generateContent: sdk.generateContent },
      `equipment_id: AHU-3\ninlineData\nimage/jpeg\n${IMAGE}`,
    );
    expect(sdk.generateContent).not.toHaveBeenCalled();
    expect(embedded.blockedImage).toBe(true);
  });

  it("abstains on an unparseable reading and does not call the model or guess a number", async () => {
    const result = await polishOrAbstain(
      { generateContent: sdk.generateContent },
      {
        equipment_id: "AHU-3",
        reading: "about fifty",
        action: "check setpoint",
        raw_observation: "AHU-3 supply about fifty, see photo",
      },
      { online: true, appCheckAllowsCloud: true },
    );
    expect(sdk.generateContent).not.toHaveBeenCalled();
    expect(result.abstained).toBe(true);
    expect(result.called).toBe(false);
    expect(result.reading).toBe("");
    expect(result.reason).toContain("No value was guessed");
    expect(result.reason).toBe(HEADLINES.readingUnparsed);
    expect(result.text).not.toMatch(/\d/);
  });

  it("sends only equipment_id, reading, and action when the reading parses", async () => {
    sdk.generateContent.mockResolvedValueOnce(sdkResult("AHU-3 supply is 52F; check the setpoint.", InferenceSource.IN_CLOUD));
    const result = await polishOrAbstain(
      { generateContent: sdk.generateContent },
      {
        equipment_id: "AHU-3",
        reading: "52F",
        action: "check setpoint",
        raw_observation: "AHU-3 supply 52F, setpoint 55, photo note",
      },
      { online: true, appCheckAllowsCloud: true },
    );
    expect(result.abstained).toBe(false);
    expect(result.route).toBe("cloud");
    expect(sdk.generateContent).toHaveBeenCalledOnce();
    const sent = String(sdk.generateContent.mock.calls[0][0]);
    expect(sent).toContain("equipment_id: AHU-3");
    expect(sent).toContain("reading: 52F");
    expect(sent).toContain("action: check setpoint");
    expect(sent).not.toContain("raw_observation");
    expect(sent).not.toContain("photo note");
    expect(sent).not.toContain("inlineData");
  });

  it("prepares the sponsor models with the hybrid caller and still prepares the on-device photo model", async () => {
    const models = await prepareSponsorModels(app);
    expect(getGenerativeModel).toHaveBeenCalledOnce();
    expect(vi.mocked(getGenerativeModel).mock.calls[0][1]).toMatchObject({
      mode: InferenceMode.PREFER_ON_DEVICE,
    });
    expect(sdk.initializeDeviceModel).toHaveBeenCalledOnce();

    await models.inCloud.generateContent([
      "note",
      { inlineData: { mimeType: "image/png", data: IMAGE } },
    ]);
    expect(sdk.generateContent).not.toHaveBeenCalled();
  });
});

describe("diagnostics routes", () => {
  it("names offline-queue when the text call was not made", () => {
    expect(reportedRoute({ inferenceSource: "not_called", sdkCalled: false, queuedOffline: true })).toBe(
      "offline-queue",
    );
    expect(
      columnRouteLine({
        mock: false,
        offline: true,
        photoSource: InferenceSource.ON_DEVICE,
        textCalled: false,
        textSource: "not_called",
      }),
    ).toBe("Photo route: on-device. Text route: offline-queue.");
  });

  it("does not claim on-device for a mock run or a cloud fallback", () => {
    expect(
      columnRouteLine({
        mock: true,
        offline: false,
        photoSource: InferenceSource.ON_DEVICE,
        textCalled: true,
        textSource: InferenceSource.IN_CLOUD,
      }),
    ).toBe("Photo route: mock. Text route: mock.");
    expect(
      columnRouteLine({
        mock: false,
        offline: false,
        photoSource: InferenceSource.IN_CLOUD,
        textCalled: true,
        textSource: InferenceSource.IN_CLOUD,
      }),
    ).toBe("Photo route: cloud. Text route: cloud.");
  });

  it("builds a health report that states mock mode when Firebase config is absent", () => {
    const report = buildHealthReport({
      mock: true,
      projectId: null,
      appCheckInitialized: false,
      appCheckNote: "",
      airplanePhotoSource: InferenceSource.ON_DEVICE,
      airplaneTextCalled: false,
      airplaneTextSource: "not_called",
      onlinePhotoSource: InferenceSource.ON_DEVICE,
      onlineTextCalled: true,
      onlineTextSource: InferenceSource.IN_CLOUD,
      offlineQueue: "idle",
    });
    expect(report).toMatchObject({
      status: "ok",
      service: "nextshift-ledger",
      mode: "mock",
      firebase: "mock mode, no Firebase config",
      appCheck: "not-initialized",
      routes: {
        airplanePhoto: "mock",
        airplaneText: "offline-queue",
        onlinePhoto: "mock",
        onlineText: "mock",
        offlineQueue: "idle",
      },
    });
    expect(JSON.stringify(report.routes)).not.toContain("on-device");
  });

  it("copies the SDK route into the health report and does not promote a cloud fallback", () => {
    const report = buildHealthReport({
      mock: false,
      projectId: "demo-project",
      appCheckInitialized: true,
      appCheckNote: "App Check initialized.",
      airplanePhotoSource: InferenceSource.ON_DEVICE,
      airplaneTextCalled: false,
      airplaneTextSource: "not_called",
      onlinePhotoSource: InferenceSource.ON_DEVICE,
      onlineTextCalled: true,
      onlineTextSource: InferenceSource.IN_CLOUD,
      offlineQueue: "offline-queue",
    });
    expect(report.mode).toBe("firebase");
    expect(report.firebase).toContain("demo-project");
    expect(report.appCheck).toBe("initialized");
    expect(report.routes).toEqual({
      airplanePhoto: "on-device",
      airplaneText: "offline-queue",
      onlinePhoto: "on-device",
      onlineText: "cloud",
      offlineQueue: "offline-queue",
    });
  });
});
