import type { FirebaseApp } from "firebase/app";
import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode } from "firebase/ai";
import { CLOUD_MODEL_ID } from "./constants";

/**
 * Build the two hybrid model instances NextShift Ledger is willing to call.
 *
 * The photo model is ONLY_ON_DEVICE: the SDK throws if Gemini Nano cannot run,
 * and it does not fall back to the cloud. The text model is ONLY_IN_CLOUD on
 * gemini-3.5-flash-lite through the Gemini Developer API backend (not Agent Platform).
 *
 * Call prepareOnDeviceModel from a click handler before generateContent.
 * The SDK rejects initializeDeviceModel without a user gesture when a download is required.
 */
export function createHandoverModels(app: FirebaseApp) {
  const ai = getAI(app, { backend: new GoogleAIBackend() });
  const onDevice = getGenerativeModel(ai, {
    mode: InferenceMode.ONLY_ON_DEVICE,
  });
  const inCloud = getGenerativeModel(ai, {
    mode: InferenceMode.ONLY_IN_CLOUD,
    inCloudParams: { model: CLOUD_MODEL_ID },
  });
  return { onDevice, inCloud };
}

export function prepareOnDeviceModel(
  model: {
    initializeDeviceModel: (onProgress?: (progressValue: number) => void) => Promise<void>;
  },
  onProgress?: (progressValue: number) => void,
): Promise<void> {
  return model.initializeDeviceModel(onProgress);
}
