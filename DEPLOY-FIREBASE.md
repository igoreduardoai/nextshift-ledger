# Deploy NextShift Ledger — human steps

These steps are for a person. The change that added the Firebase AI Logic adapter did not do them. It did not create a Firebase project, register a web app, enable billing, call Gemini, deploy, or make this repository public.

The recorded rules deadline is 30 Nov 2026, 16:00 America/Chicago (CST). `evidence/rules-early.yaml` quotes the official rules page, read 2026-11-12: the submission period ends Nov 30, 2026 at 2:00 P.M. Pacific Time, which that file converts to 4:00 P.M. America/Chicago.

## What the code already does

With no `VITE_FIREBASE_*` values, or with placeholder values, the page stays in mock mode. The banner contains the words `mock mode, no Firebase config`. The buttons still run on stand-in replies. The diagnostics panel labels those routes `mock` or `offline-queue`. It does not call them on-device.

With a real web config, a click calls the Firebase JS SDK (`firebase` 13.3.0):

- `initializeApp` from `firebase/app`
- `initializeAppCheck` from `firebase/app-check` with `ReCaptchaEnterpriseProvider` when `VITE_FIREBASE_APPCHECK_RECAPTCHA_ENTERPRISE_SITE_KEY` is set, or with `ReCaptchaV3Provider` when only the older `VITE_FIREBASE_APPCHECK_RECAPTCHA_SITE_KEY` is set. If both are set, Enterprise wins.
- `getAI(app, { backend: new GoogleAIBackend() })` from `firebase/ai`
- Photo model: `InferenceMode.ONLY_ON_DEVICE` (the spike helper). The image can go to that model. The SDK does not fall back to the cloud for that mode.
- Text model: `getGenerativeModel(ai, { mode: InferenceMode.PREFER_ON_DEVICE, inCloudParams: { model: "gemini-3.5-flash-lite" } })`
- `initializeDeviceModel()` runs inside the Run button click, which is the user gesture the SDK requires
- The adapter refuses a request that contains image bytes or image metadata (`inlineData`, `image/jpeg`, `image/png`) before `generateContent`
- An unparseable reading returns "No value was guessed" and does not call the model
- The diagnostics panel copies `response.inferenceSource`. `on_device` is shown as on-device. `in_cloud` is shown as cloud. A text step that was not called because the browser is in airplane mode is offline-queue

`AgentPlatformBackend` is not constructed.

## 1. Create a Firebase project on the Spark plan

1. Open the Firebase console: https://console.firebase.google.com/
2. Create a project. When the console offers Google Analytics, you can skip it. The AI Logic web setup does not require Analytics.
3. Stay on the Spark (no-cost) plan. Do not add a billing account.
4. If the console will only continue by enabling billing, stop. Do not continue "just to see."

## 2. Enable Firebase AI Logic on the Gemini Developer API

1. In the project, open AI Services, then AI Logic, then Get started.
2. Choose the Gemini Developer API. Do not choose Agent Platform (formerly Vertex AI).
3. The code's cloud fallback model is `gemini-3.5-flash-lite`. The Firebase models page, read for this change on 2026-11-18, lists that model as billing not required, and names it as the default hybrid fallback from JS SDK v13.0.0. Confirm the same label in the console before you rely on it. A label on a docs page is not a bill of $0 for every future request.
4. Do not submit the Google Account Quota form. The rules note in this package says fees can accrue outside a sprint.
5. Do not change the model id to one the models page marks billing required. On 2026-11-18 that included `gemini-4-neon`, `gemini-4-carbon`, and the Nano Banana image models.

Docs used for the API names: https://firebase.google.com/docs/ai-logic/hybrid/web/get-started and https://firebase.google.com/docs/ai-logic/hybrid/web/configuration-options (both updated 2026-11-18) and the installed `@firebase/ai` 3.1.0 typings in `firebase` 13.3.0.

## 3. Register a web app and fill env vars

1. Project settings, Your apps, add a Web app.
2. Copy `.env.example` to `app/.env.local`. That file is gitignored. Do not commit it.
3. Fill these from the console. Leave a value empty to stay in mock mode. Values that still say `your-` or `changeme` also stay in mock mode.

| Variable | Required to leave mock mode |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | yes |
| `VITE_FIREBASE_AUTH_DOMAIN` | yes |
| `VITE_FIREBASE_PROJECT_ID` | yes |
| `VITE_FIREBASE_APP_ID` | yes |
| `VITE_FIREBASE_STORAGE_BUCKET` | no |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | no |
| `VITE_FIREBASE_APPCHECK_RECAPTCHA_ENTERPRISE_SITE_KEY` | no, but this is the site key to use for App Check. Cloud calls stay blocked without a site key |
| `VITE_FIREBASE_APPCHECK_RECAPTCHA_SITE_KEY` | no. Fallback only for a classic reCAPTCHA v3 key. Ignored when the Enterprise key is set |
| `VITE_FIREBASE_APPCHECK_DEBUG_TOKEN` | dev only. Do not set it for a production build |

The Firebase web API key will be visible in the built JavaScript. That is how the web SDK works. It is still a project identifier. Do not commit it, and do not treat it as a secret you can publish in a ticket.

## 4. App Check

1. In the console open Security, then App Check.
2. Register reCAPTCHA Enterprise for the web app (the Firebase console currently presents this as reCAPTCHA Enterprise / Fraud Defense). Classic reCAPTCHA v3 is no longer accepted as a new App Check provider for web apps. This code constructs `ReCaptchaEnterpriseProvider` when an Enterprise site key is set.
3. Put the Enterprise site key in `VITE_FIREBASE_APPCHECK_RECAPTCHA_ENTERPRISE_SITE_KEY`.
4. `VITE_FIREBASE_APPCHECK_RECAPTCHA_SITE_KEY` is only a fallback for an existing classic reCAPTCHA v3 key. When that variable is set and the Enterprise key is not, the code still constructs `ReCaptchaV3Provider`. If both are set, the Enterprise key wins and the classic key is not used. Do not expect a newly registered classic v3 key to work.
5. For localhost only, create a debug token (App Check, your app, Manage debug tokens) and put it in `VITE_FIREBASE_APPCHECK_DEBUG_TOKEN` in `.env.local`. Debug-token handling is unchanged: it is independent of which reCAPTCHA provider is selected.
6. `npm run dev` assigns that token to `self.FIREBASE_APPCHECK_DEBUG_TOKEN` before `initializeAppCheck`. `npm run build` does not assign it, because `import.meta.env.DEV` is false.
7. Do not set the debug token in a hosting provider's production environment. Vite inlines `VITE_` variables that the source still reads, so a token present at build time can end up in the bundle even when the page does not assign `self.FIREBASE_APPCHECK_DEBUG_TOKEN`.
8. Do not add `localhost` to the reCAPTCHA allowed domains. The App Check debug-provider page says that would let other people run the app from their own machines. That page was updated 2026-11-18: https://firebase.google.com/docs/app-check/web/debug-provider
9. If you enforce App Check in the console, cloud `generateContent` fails closed until a real token or a registered debug token is accepted. The on-device photo step does not need that token. A newly enabled Enterprise key can take a few minutes to start being accepted.

## 5. Chrome, for the on-device half

On-device inference needs desktop Chrome 139 or newer and the Prompt API. The hybrid getting-started page says to enable `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input` and restart Chrome. Gemini Nano is not installed just because the flag is on. A download can take several minutes. If the model is not ready, `PREFER_ON_DEVICE` falls back to the cloud for the text step. The diagnostics panel must then say `cloud`. Do not describe that run as on-device.

Whether your Chrome build has the model downloaded is unknown until you click Run and read `response.inferenceSource`. This repository's tests mock that field. They do not download Nano.

## 6. Run it locally before you deploy

From `packages/buildhybridai-2026/app`, after `npm install`:

```
npm run dev
```

Open the page. If the banner still says `mock mode, no Firebase config`, the four required values are missing or still placeholders. When they are present, click **Draft handover** and read the Diagnostics panel. After `npm run build`, `GET /health` is the JSON written to `dist/health` by `scripts/write-health.mjs`. Without the four required Vite variables it is `mode=mock`. With those variables it is `mode=firebase`. The committed `public/health` file stays mock so local dev and CI without env still probe as mock. The Diagnostics panel is the live route after a click.

## 7. Deploy

Pick one host. This change did not deploy to either.

### Firebase Hosting

1. Install the Firebase CLI on your machine and run `firebase login`.
2. From `packages/buildhybridai-2026/app`, run `firebase init hosting`. Set the public directory to `dist`. Keep `public/health` as a real file. A rewrite that sends every path to `index.html` would hide `GET /health`.
3. Build without the debug token: `npm run build`
4. `firebase deploy --only hosting`
5. Confirm the project is still Spark before you deploy. Hosting on Spark has quotas. This file does not quote a number, because the pricing page was not copied into this change. Read https://firebase.google.com/pricing before you expect a public URL to stay up.

### Vercel

1. Import the repository. Set the project root to `packages/buildhybridai-2026/app`. The framework is Vite.
2. Set the `VITE_FIREBASE_*` variables except `VITE_FIREBASE_APPCHECK_DEBUG_TOKEN`. Leave that one unset. Prefer `VITE_FIREBASE_APPCHECK_RECAPTCHA_ENTERPRISE_SITE_KEY` for App Check.
3. Deploy from the Vercel UI or CLI on your account.
4. A Vercel Hobby host already exists at https://nextshift-ledger.vercel.app (prebuilt, recorded 2026-11-23). As of 2026-11-25 it is still the mock build. Rebuild with the Vite variables as in section 8; do not expect env vars alone to change a prebuilt mock upload.

## Quota and billing risks

- Spark is the no-cost Firebase plan. It is not a promise that Gemini requests are unlimited. AI Logic calls the Gemini Developer API, which has its own free tier and its own quotas. When a quota runs out, the call fails. The page should show that failure. It should not invent a reading.
- The models page marked `gemini-3.5-flash-lite` billing not required on 2026-11-18. Quotas can still stop the call. Pricing and labels change. Re-read the models page before the submission deadline.
- The Google Account Quota form can turn a free-tier project into one that accrues fees. Do not submit it for this package.
- Linking a billing account, selecting a billing-required model, or switching the backend to Agent Platform can cost money. This code does not do those things. A click in the console can.
- App Check and reCAPTCHA have their own quotas. Enforcement will reject browsers that do not pass.
- A public demo can exhaust a free quota. There is no usage forecast in this repo. Demand is unknown. No one has been interviewed.
- Do not put a production API key, a debug token, or a service account in git.

## What is still unknown until a person does the steps above

- Whether this project's Spark plan and the Gemini Developer API free tier accept the first `generateContent` call.
- Whether the judge's Chrome has Gemini Nano, and therefore whether a real run is on-device or a cloud fallback.
- The hosted URL https://nextshift-ledger.vercel.app exists. On 2026-11-25 it still served mock mode. A rebuild that inlines the Vite variables has not been deployed.

## 8. Rebuild the public host so judges see Firebase AI Logic (2026-11-25)

The current Vercel host is a prebuilt mock deploy (private repo not linked). Vite inlines `VITE_*` at build time, so setting Vercel env vars after a prebuilt upload will not leave mock mode until you rebuild.

Do this on a machine that already has the Firebase web config, without committing those values and without printing them.

1. From `packages/buildhybridai-2026/app`, export the four required `VITE_FIREBASE_*` values and `VITE_FIREBASE_APPCHECK_RECAPTCHA_ENTERPRISE_SITE_KEY`. Leave `VITE_FIREBASE_APPCHECK_DEBUG_TOKEN` unset for this production build.
2. `npm ci` if needed, then `npm run build`.
3. Read `dist/health`. It must be exactly `{"status":"ok","service":"nextshift-ledger","mode":"firebase"}` plus a trailing newline. If it still says mock, a required variable was missing or still a placeholder.
4. Deploy that `dist/` as a prebuilt static site to the existing Vercel project on the igoreduardoai account, production alias `nextshift-ledger.vercel.app`. Do not link the private monorepo if that would expose other packages.
5. In a private window: open `/health` and confirm `mode=firebase`; open `/` and confirm the banner is no longer mock mode; open `/?judge=1` and run **Draft handover**. Confirm the Diagnostics panel copies `inferenceSource` and that the photo path stays on-device or reports that Nano was unavailable, without sending the image.
6. In the Google Cloud / Firebase console, restrict the web API key HTTP referrers to the production host, and keep App Check enforcement plus the authorized domain. Do not paste keys into the repo or into a chat.
7. If `/health` is firebase but the page still cannot call the model, the failure belongs in the on-screen alert. Do not invent a reading.

This 2026-11-25 pass wrote the build hook and did not redeploy.
