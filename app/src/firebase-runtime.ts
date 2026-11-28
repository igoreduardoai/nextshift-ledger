import { initializeApp, type FirebaseApp } from "firebase/app";
import {
  getToken,
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  ReCaptchaV3Provider,
  type AppCheck,
} from "firebase/app-check";
import type { GenerativeModel, Part } from "firebase/ai";
import { createHandoverModels, prepareOnDeviceModel } from "@spike/hybrid-client";
import type { ContentPart, HandoverModels, HybridCaller } from "@spike/types";
import type { AppCheckSettings, FirebaseWebConfig } from "./env";

export interface StartedFirebase {
  app: FirebaseApp;
  appCheck: AppCheck | null;
  appCheckNote: string;
}

/**
 * Assigns the App Check debug token only for a dev build.
 * In the browser the SDK reads `self.FIREBASE_APPCHECK_DEBUG_TOKEN`.
 * `self` and `globalThis` are the same object there. Node tests have no `self`,
 * and the SDK reads `getGlobal()`, which is `globalThis`.
 */
export function installAppCheckDebugToken(token: string | null, dev: boolean): void {
  const self = globalThis as typeof globalThis & { FIREBASE_APPCHECK_DEBUG_TOKEN?: string };
  if (!dev || !token) {
    delete self.FIREBASE_APPCHECK_DEBUG_TOKEN;
    return;
  }
  self.FIREBASE_APPCHECK_DEBUG_TOKEN = token;
}

export const APPCHECK_DEBUG_STORAGE_KEY = "nextshift.appcheck.debug";

/**
 * Recording-only escape hatch for a production build. It does nothing unless the
 * person at the keyboard set localStorage["nextshift.appcheck.debug"] in this browser.
 * The value is "true" (the SDK prints a new debug token in the console, to be registered
 * in the Firebase console) or an already registered debug token. Nothing is baked into
 * the bundle, and a token that is not registered in Firebase is rejected by App Check.
 */
export function installStoredDebugToken(storage: Pick<Storage, "getItem"> | undefined): boolean {
  let stored: string | null = null;
  try {
    stored = storage?.getItem(APPCHECK_DEBUG_STORAGE_KEY)?.trim() || null;
  } catch {
    stored = null;
  }
  if (!stored) return false;
  const self = globalThis as typeof globalThis & { FIREBASE_APPCHECK_DEBUG_TOKEN?: string | boolean };
  self.FIREBASE_APPCHECK_DEBUG_TOKEN = stored === "true" ? true : stored;
  return true;
}

/**
 * Starts Firebase only when the caller already decided config is present.
 * The debug token is handed to the Firebase SDK and is not returned.
 */
export function startFirebase(
  config: FirebaseWebConfig,
  settings: AppCheckSettings,
  options?: { dev?: boolean },
): StartedFirebase {
  const dev = options?.dev ?? import.meta.env.DEV;
  installAppCheckDebugToken(settings.debugToken, dev);
  const storedDebug =
    !dev && !settings.debugToken
      ? installStoredDebugToken(typeof localStorage === "undefined" ? undefined : localStorage)
      : false;
  const app = initializeApp({
    apiKey: config.apiKey,
    authDomain: config.authDomain,
    projectId: config.projectId,
    appId: config.appId,
    ...(config.storageBucket ? { storageBucket: config.storageBucket } : {}),
    ...(config.messagingSenderId ? { messagingSenderId: config.messagingSenderId } : {}),
  });
  if (!settings.siteKey || !settings.provider) {
    // The banner already explains a missing site key. Do not repeat that sentence.
    return {
      app,
      appCheck: null,
      appCheckNote: "",
    };
  }
  try {
    const provider =
      settings.provider === "enterprise"
        ? new ReCaptchaEnterpriseProvider(settings.siteKey)
        : new ReCaptchaV3Provider(settings.siteKey);
    const appCheck = initializeAppCheck(app, {
      provider,
      isTokenAutoRefreshEnabled: true,
    });
    const providerNote =
      settings.provider === "enterprise"
        ? "App Check initialized with reCAPTCHA Enterprise."
        : "App Check initialized with a classic reCAPTCHA v3 provider.";
    const tokenNote = settings.debugToken
      ? " A debug token is present and is not shown."
      : storedDebug
        ? " A browser-local debug token is in use and is not shown."
        : "";
    return { app, appCheck, appCheckNote: `${providerNote}${tokenNote}` };
  } catch (error) {
    const message = error instanceof Error ? error.message : "App Check failed to start.";
    return { app, appCheck: null, appCheckNote: `${message} Cloud calls stay blocked.` };
  }
}

export async function cloudAllowed(appCheck: AppCheck | null): Promise<boolean> {
  if (!appCheck) return false;
  try {
    const result = await getToken(appCheck, false);
    return Boolean(result.token);
  } catch {
    return false;
  }
}

function toSdkRequest(request: string | ContentPart[]): string | Array<string | Part> {
  if (typeof request === "string") return request;
  return request.map((part) => {
    if (typeof part === "string") return part;
    return {
      type: "inlineData",
      inlineData: {
        mimeType: part.inlineData.mimeType,
        data: part.inlineData.data,
      },
    };
  });
}

/**
 * The spike's caller type does not include the SDK's part discriminator.
 * The SDK fills that in itself when `inlineData` is present. This wrapper
 * sets it explicitly so the call typechecks, then forwards generateContent.
 */
export function asHybridCaller(model: GenerativeModel): HybridCaller {
  return {
    async generateContent(request) {
      const result = await model.generateContent(toSdkRequest(request));
      return {
        response: {
          text: () => result.response.text(),
          inferenceSource: result.response.inferenceSource,
        },
      };
    },
  };
}

/** Builds the two hybrid models and asks the on-device model to prepare. Call from a click. */
export async function prepareFirebaseModels(app: FirebaseApp): Promise<HandoverModels> {
  const models = createHandoverModels(app);
  try {
    await prepareOnDeviceModel(models.onDevice);
  } catch {
    // generateContent records that the on-device model was unavailable.
  }
  return {
    onDevice: asHybridCaller(models.onDevice),
    inCloud: asHybridCaller(models.inCloud),
  };
}
