import { beforeEach, describe, expect, it, vi } from "vitest";

const hybrid = vi.hoisted(() => {
  const initializeDeviceModel = vi.fn(async () => undefined);
  return {
    initializeDeviceModel,
    createHandoverModels: vi.fn(() => ({
      onDevice: { initializeDeviceModel, generateContent: vi.fn() },
      inCloud: { generateContent: vi.fn() },
    })),
    prepareOnDeviceModel: vi.fn(async (model: { initializeDeviceModel: () => Promise<void> }) => {
      await model.initializeDeviceModel();
    }),
  };
});

vi.mock("@spike/hybrid-client", () => ({
  createHandoverModels: hybrid.createHandoverModels,
  prepareOnDeviceModel: hybrid.prepareOnDeviceModel,
}));

vi.mock("firebase/app", () => ({
  initializeApp: vi.fn(() => ({ name: "test-app" })),
}));

vi.mock("firebase/app-check", () => ({
  initializeAppCheck: vi.fn(() => ({ name: "app-check" })),
  ReCaptchaV3Provider: class ReCaptchaV3Provider {
    siteKey: string;
    constructor(siteKey: string) {
      this.siteKey = siteKey;
    }
  },
  ReCaptchaEnterpriseProvider: class ReCaptchaEnterpriseProvider {
    siteKey: string;
    constructor(siteKey: string) {
      this.siteKey = siteKey;
    }
  },
  getToken: vi.fn(async () => ({ token: "mock-token" })),
}));

import { initializeApp } from "firebase/app";
import { getToken, initializeAppCheck, ReCaptchaEnterpriseProvider, ReCaptchaV3Provider } from "firebase/app-check";
import { describeRuntime, readAppCheckSettings, readFirebaseWebConfig } from "../src/env";
import {
  cloudAllowed,
  installStoredDebugToken,
  prepareFirebaseModels,
  startFirebase,
} from "../src/firebase-runtime";

const config = {
  apiKey: "test-api-key",
  authDomain: "demo.firebaseapp.com",
  projectId: "demo-project",
  appId: "1:1:web:demo",
};

describe("Firebase env", () => {
  it("stays in mock mode when the web config is empty or still a placeholder", () => {
    expect(readFirebaseWebConfig({})).toBeNull();
    expect(
      readFirebaseWebConfig({
        VITE_FIREBASE_API_KEY: "your-api-key",
        VITE_FIREBASE_AUTH_DOMAIN: "demo.firebaseapp.com",
        VITE_FIREBASE_PROJECT_ID: "demo-project",
        VITE_FIREBASE_APP_ID: "1:1:web:demo",
      }),
    ).toBeNull();
  });

  it("reads a complete web config and App Check settings without echoing the debug token in the banner", () => {
    const env = {
      VITE_FIREBASE_API_KEY: config.apiKey,
      VITE_FIREBASE_AUTH_DOMAIN: config.authDomain,
      VITE_FIREBASE_PROJECT_ID: config.projectId,
      VITE_FIREBASE_APP_ID: config.appId,
      VITE_FIREBASE_APPCHECK_DEBUG_TOKEN: "debug-token-sample",
      VITE_FIREBASE_APPCHECK_RECAPTCHA_SITE_KEY: "site-key-sample",
    };
    expect(readFirebaseWebConfig(env)).toEqual(config);
    expect(readAppCheckSettings(env)).toEqual({
      debugToken: "debug-token-sample",
      siteKey: "site-key-sample",
      provider: "recaptcha-v3",
    });
    const banner = describeRuntime({
      projectId: config.projectId,
      appCheckProvider: "recaptcha-v3",
      appCheckDebugToken: true,
    });
    expect(banner).toContain("demo-project");
    expect(banner).toContain("classic reCAPTCHA v3");
    expect(banner).toContain("is not shown");
    expect(banner).not.toContain("debug-token-sample");
    expect(
      describeRuntime({ projectId: null, appCheckProvider: null, appCheckDebugToken: false }),
    ).toContain("Mock mode");
    expect(
      describeRuntime({ projectId: null, appCheckProvider: null, appCheckDebugToken: false }),
    ).toContain("mock mode, no Firebase config");
  });

  it("prefers the reCAPTCHA Enterprise site key when both keys are set", () => {
    const settings = readAppCheckSettings({
      VITE_FIREBASE_APPCHECK_RECAPTCHA_ENTERPRISE_SITE_KEY: "enterprise-site-key",
      VITE_FIREBASE_APPCHECK_RECAPTCHA_SITE_KEY: "classic-site-key",
    });
    expect(settings).toEqual({
      debugToken: null,
      siteKey: "enterprise-site-key",
      provider: "enterprise",
    });
    const banner = describeRuntime({
      projectId: config.projectId,
      appCheckProvider: "enterprise",
      appCheckDebugToken: false,
    });
    expect(banner).toContain("reCAPTCHA Enterprise");
    expect(banner).toContain("No debug token is set");
    expect(banner).not.toContain("classic reCAPTCHA v3");
  });

  it("falls back to the classic reCAPTCHA v3 key when the Enterprise key is absent", () => {
    expect(
      readAppCheckSettings({
        VITE_FIREBASE_APPCHECK_RECAPTCHA_SITE_KEY: "classic-site-key",
      }),
    ).toEqual({
      debugToken: null,
      siteKey: "classic-site-key",
      provider: "recaptcha-v3",
    });
  });

  it("treats an empty or placeholder Enterprise key as missing", () => {
    expect(
      readAppCheckSettings({
        VITE_FIREBASE_APPCHECK_RECAPTCHA_ENTERPRISE_SITE_KEY: "your-enterprise-key",
        VITE_FIREBASE_APPCHECK_RECAPTCHA_SITE_KEY: "classic-site-key",
      }).provider,
    ).toBe("recaptcha-v3");
    expect(readAppCheckSettings({}).provider).toBeNull();
  });
});

describe("Firebase runtime", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete (globalThis as { FIREBASE_APPCHECK_DEBUG_TOKEN?: string }).FIREBASE_APPCHECK_DEBUG_TOKEN;
  });

  it("initializes App Check and asks AI Logic for separate on-device and cloud models", async () => {
    const started = startFirebase(config, {
      debugToken: "debug-token-sample",
      siteKey: "site-key-sample",
      provider: "recaptcha-v3",
    });
    expect(initializeApp).toHaveBeenCalledOnce();
    expect((globalThis as { FIREBASE_APPCHECK_DEBUG_TOKEN?: string }).FIREBASE_APPCHECK_DEBUG_TOKEN).toBe(
      "debug-token-sample",
    );
    expect(started.appCheckNote).not.toContain("debug-token-sample");
    expect(initializeAppCheck).toHaveBeenCalledOnce();
    const provider = vi.mocked(initializeAppCheck).mock.calls[0][1].provider;
    expect(provider).toBeInstanceOf(ReCaptchaV3Provider);

    await prepareFirebaseModels(started.app);
    expect(hybrid.createHandoverModels).toHaveBeenCalledWith(started.app);
    expect(hybrid.prepareOnDeviceModel).toHaveBeenCalledOnce();
    expect(hybrid.initializeDeviceModel).toHaveBeenCalledOnce();
    expect(await cloudAllowed(started.appCheck)).toBe(true);
  });

  it("does not initialize App Check without a site key and blocks the cloud call", async () => {
    const started = startFirebase(config, { debugToken: null, siteKey: null, provider: null });
    expect(initializeAppCheck).not.toHaveBeenCalled();
    expect(started.appCheck).toBeNull();
    expect(await cloudAllowed(started.appCheck)).toBe(false);
  });

  it("blocks the cloud call when getToken throws", async () => {
    vi.mocked(getToken).mockRejectedValueOnce(new Error("token refused"));
    const started = startFirebase(config, { debugToken: null, siteKey: "site-key-sample", provider: "recaptcha-v3" });
    expect(await cloudAllowed(started.appCheck)).toBe(false);
  });

  it("does not assign self.FIREBASE_APPCHECK_DEBUG_TOKEN outside dev", () => {
    startFirebase(
      config,
      { debugToken: "debug-token-sample", siteKey: "site-key-sample", provider: "recaptcha-v3" },
      { dev: false },
    );
    expect(
      (globalThis as { FIREBASE_APPCHECK_DEBUG_TOKEN?: string }).FIREBASE_APPCHECK_DEBUG_TOKEN,
    ).toBeUndefined();
    expect(initializeAppCheck).toHaveBeenCalledOnce();
  });

  it("initializes App Check with ReCaptchaEnterpriseProvider when that provider is selected", () => {
    const started = startFirebase(config, {
      debugToken: null,
      siteKey: "enterprise-site-key",
      provider: "enterprise",
    });
    expect(initializeAppCheck).toHaveBeenCalledOnce();
    const provider = vi.mocked(initializeAppCheck).mock.calls[0][1].provider;
    expect(provider).toBeInstanceOf(ReCaptchaEnterpriseProvider);
    expect(provider).not.toBeInstanceOf(ReCaptchaV3Provider);
    expect(started.appCheckNote).toContain("reCAPTCHA Enterprise");
    expect(started.appCheckNote).not.toContain("classic reCAPTCHA v3");
  });
});

describe("installStoredDebugToken", () => {
  beforeEach(() => {
    delete (globalThis as { FIREBASE_APPCHECK_DEBUG_TOKEN?: unknown }).FIREBASE_APPCHECK_DEBUG_TOKEN;
  });

  it("does nothing when the browser has no stored value", () => {
    expect(installStoredDebugToken({ getItem: () => null })).toBe(false);
    expect(installStoredDebugToken(undefined)).toBe(false);
    expect((globalThis as { FIREBASE_APPCHECK_DEBUG_TOKEN?: unknown }).FIREBASE_APPCHECK_DEBUG_TOKEN).toBeUndefined();
  });

  it("asks the SDK to generate a debug token when the stored value is true", () => {
    expect(installStoredDebugToken({ getItem: () => "true" })).toBe(true);
    expect((globalThis as { FIREBASE_APPCHECK_DEBUG_TOKEN?: unknown }).FIREBASE_APPCHECK_DEBUG_TOKEN).toBe(true);
  });

  it("passes a stored registered token to the SDK", () => {
    expect(installStoredDebugToken({ getItem: () => "abc-123" })).toBe(true);
    expect((globalThis as { FIREBASE_APPCHECK_DEBUG_TOKEN?: unknown }).FIREBASE_APPCHECK_DEBUG_TOKEN).toBe("abc-123");
  });
});
