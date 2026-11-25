export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  storageBucket?: string;
  messagingSenderId?: string;
}

/** Enterprise takes precedence when both site keys are present. */
export type AppCheckProviderKind = "enterprise" | "recaptcha-v3" | null;

export interface AppCheckSettings {
  debugToken: string | null;
  siteKey: string | null;
  provider: AppCheckProviderKind;
}

function present(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) return null;
  const folded = trimmed.toLowerCase();
  if (folded.startsWith("your-") || folded.includes("changeme") || folded.includes("replace-me")) {
    return null;
  }
  return trimmed;
}

/**
 * Static `import.meta.env.VITE_*` reads so Vite inlines them in a production
 * build. Passing the whole `import.meta.env` object into a helper does not
 * count as a static access, and the keys are dropped from the bundle.
 */
export function viteBuildEnv(): Record<string, string | undefined> {
  return {
    VITE_FIREBASE_API_KEY: import.meta.env.VITE_FIREBASE_API_KEY,
    VITE_FIREBASE_AUTH_DOMAIN: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    VITE_FIREBASE_PROJECT_ID: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    VITE_FIREBASE_APP_ID: import.meta.env.VITE_FIREBASE_APP_ID,
    VITE_FIREBASE_STORAGE_BUCKET: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    VITE_FIREBASE_MESSAGING_SENDER_ID: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    VITE_FIREBASE_APPCHECK_DEBUG_TOKEN: import.meta.env.VITE_FIREBASE_APPCHECK_DEBUG_TOKEN,
    VITE_FIREBASE_APPCHECK_RECAPTCHA_SITE_KEY: import.meta.env.VITE_FIREBASE_APPCHECK_RECAPTCHA_SITE_KEY,
    VITE_FIREBASE_APPCHECK_RECAPTCHA_ENTERPRISE_SITE_KEY:
      import.meta.env.VITE_FIREBASE_APPCHECK_RECAPTCHA_ENTERPRISE_SITE_KEY,
  };
}

/** Returns null when any required web config value is missing. That selects mock mode. */
export function readFirebaseWebConfig(env: Record<string, string | undefined>): FirebaseWebConfig | null {
  const apiKey = present(env.VITE_FIREBASE_API_KEY);
  const authDomain = present(env.VITE_FIREBASE_AUTH_DOMAIN);
  const projectId = present(env.VITE_FIREBASE_PROJECT_ID);
  const appId = present(env.VITE_FIREBASE_APP_ID);
  if (!apiKey || !authDomain || !projectId || !appId) return null;
  const storageBucket = present(env.VITE_FIREBASE_STORAGE_BUCKET);
  const messagingSenderId = present(env.VITE_FIREBASE_MESSAGING_SENDER_ID);
  return {
    apiKey,
    authDomain,
    projectId,
    appId,
    ...(storageBucket ? { storageBucket } : {}),
    ...(messagingSenderId ? { messagingSenderId } : {}),
  };
}

export function readAppCheckSettings(env: Record<string, string | undefined>): AppCheckSettings {
  const debugToken = present(env.VITE_FIREBASE_APPCHECK_DEBUG_TOKEN);
  const enterpriseKey = present(env.VITE_FIREBASE_APPCHECK_RECAPTCHA_ENTERPRISE_SITE_KEY);
  const v3Key = present(env.VITE_FIREBASE_APPCHECK_RECAPTCHA_SITE_KEY);
  if (enterpriseKey) {
    return { debugToken, siteKey: enterpriseKey, provider: "enterprise" };
  }
  if (v3Key) {
    return { debugToken, siteKey: v3Key, provider: "recaptcha-v3" };
  }
  return { debugToken, siteKey: null, provider: null };
}

export function describeRuntime(input: {
  projectId: string | null;
  appCheckProvider: AppCheckProviderKind;
  appCheckDebugToken: boolean;
}): string {
  if (!input.projectId) {
    return "Mock mode. This page is in mock mode, no Firebase config. No Firebase key is loaded, so Firebase AI Logic is not called. The online column uses stand-in replies so the routing can be clicked through. The image stays in this browser.";
  }
  const tokenNote = input.appCheckDebugToken
    ? "A debug token is present and is not shown."
    : "No debug token is set.";
  let check: string;
  if (input.appCheckProvider === "enterprise") {
    check = `App Check is configured with a reCAPTCHA Enterprise site key. ${tokenNote}`;
  } else if (input.appCheckProvider === "recaptcha-v3") {
    check = `App Check is configured with a classic reCAPTCHA v3 site key as a fallback. Firebase App Check no longer accepts classic reCAPTCHA v3 for new web apps; prefer the Enterprise site key. ${tokenNote}`;
  } else {
    check = "App Check site key is missing, so cloud calls stay blocked. The on-device photo step can still run.";
  }
  return `Firebase project ${input.projectId}. ${check}`;
}
