import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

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
    getAI: vi.fn(() => ({ backend: "google-ai" })),
    getGenerativeModel: vi.fn(() => ({
      initializeDeviceModel: vi.fn(async () => undefined),
    })),
  };
});

import { CLOUD_MODEL_ID } from "../src/constants";
import { createHandoverModels, prepareOnDeviceModel } from "../src/hybrid-client";
import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode } from "firebase/ai";

describe("createHandoverModels", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("asks Firebase AI Logic for an on-device model and a separate text-only cloud model", () => {
    const app = { name: "test-app" } as never;
    const created = createHandoverModels(app);

    expect(getAI).toHaveBeenCalledOnce();
    const aiOptions = vi.mocked(getAI).mock.calls[0][1];
    expect(aiOptions?.backend).toBeInstanceOf(GoogleAIBackend);
    expect(getGenerativeModel).toHaveBeenCalledTimes(2);
    expect(vi.mocked(getGenerativeModel).mock.calls[0][1]).toEqual({
      mode: InferenceMode.ONLY_ON_DEVICE,
    });
    expect(vi.mocked(getGenerativeModel).mock.calls[1][1]).toEqual({
      mode: InferenceMode.ONLY_IN_CLOUD,
      inCloudParams: { model: CLOUD_MODEL_ID },
    });
    expect(CLOUD_MODEL_ID).toBe("gemini-3.5-flash-lite");
    expect(created.onDevice.initializeDeviceModel).not.toHaveBeenCalled();
    expect(created.inCloud.initializeDeviceModel).not.toHaveBeenCalled();
  });

  it("initializes the on-device model only when prepareOnDeviceModel is called", async () => {
    const app = { name: "test-app" } as never;
    const created = createHandoverModels(app);
    const progress = vi.fn();

    await prepareOnDeviceModel(created.onDevice, progress);

    expect(created.onDevice.initializeDeviceModel).toHaveBeenCalledOnce();
    expect(created.onDevice.initializeDeviceModel).toHaveBeenCalledWith(progress);
  });

  it("does not reference the billing-backed Agent Platform backend", () => {
    const source = readFileSync(new URL("../src/hybrid-client.ts", import.meta.url), "utf8");
    expect(source.includes("AgentPlatformBackend")).toBe(false);
    expect(source.includes("GoogleAIBackend")).toBe(true);
    expect(source.includes("InferenceMode.ONLY_ON_DEVICE")).toBe(true);
    expect(source.includes("InferenceMode.ONLY_IN_CLOUD")).toBe(true);
  });
});
