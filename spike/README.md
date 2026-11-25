# NextShift Ledger spike

This folder is the routing core for the idea in the parent package. It is not the Chrome UI, and it does not talk to a Firebase project.

## What is real

`src/hybrid-client.ts` imports `getAI`, `getGenerativeModel`, `GoogleAIBackend`, and `InferenceMode` from `firebase/ai` (Firebase JS SDK 13.3.0) and calls them:

- `getAI(app, { backend: new GoogleAIBackend() })` — Gemini Developer API, not Agent Platform.
- `getGenerativeModel(ai, { mode: InferenceMode.ONLY_ON_DEVICE })` for the gauge photo.
- `getGenerativeModel(ai, { mode: InferenceMode.ONLY_IN_CLOUD, inCloudParams: { model: "gemini-3.5-flash-lite" } })` for the text polish.
- `prepareOnDeviceModel` calls `initializeDeviceModel`. The SDK requires that call on a user gesture, before `generateContent`, so the router does not call it itself.

`src/route-handover.ts` and `src/ledger.ts` import `InferenceMode` and `InferenceSource` from the same module and branch on those values. `InferenceSource` is the field `response.inferenceSource` (`on_device` or `in_cloud`).

Names were taken from the Firebase AI Logic hybrid guide (read 2026-11-12) and checked against the type declarations in `firebase` 13.3.0. The guide's mode names match the SDK constants.

`gemini-3.5-flash-lite` is the SDK's default hybrid cloud model. The Firebase models page marks it billing-not-required, and the Gemini Developer API pricing page lists its free-tier input and output as free of charge. Both pages were read 2026-11-12. This spike does not call it.

## What is mocked

Unit tests do not open Chrome, download Gemini Nano, or send a network request.

- `test/hybrid-client.test.ts` replaces the `firebase/ai` module. `getAI`, `getGenerativeModel`, and `GoogleAIBackend` are fakes. The test checks the arguments the real wrapper would pass.
- `test/route-handover.test.ts` passes fake `generateContent` functions. `InferenceMode` and `InferenceSource` in that file are the real SDK constants, loaded from `firebase/ai`, and no model method is the real one.
- `online`, `appCheckAllowsCloud`, and the Remote Config policy are arguments. Firestore, Authentication, and security rules are not implemented in this folder. `routeHandover` returns the CSV text. `polishAllowListedText` is the cloud half, and it has no image argument. The web app in `../app` calls both. The CSV download button and the offline queue live in the app, not here.

A browser run still needs all of the following, and none of them exist in this repo:

- A Firebase web app config. Do not add keys here.
- An App Check debug token registered in the Firebase console.
- Chrome on desktop with the on-device model available (`LanguageModel`).
- A Spark-plan project using the Gemini Developer API. Do not link billing, and do not use the Google Account Quota form.

`firebase` 13.3.0 declares `node >= 24.12.0`. These unit tests were run on Node v22.23.4. They load `InferenceMode` and `InferenceSource` from the SDK and mock `generateContent`. They do not execute the SDK's Node entry as a server. The product target is Chrome, not Node.

## Run

```
npm test
npm run typecheck
```

Both need `npm install` in this directory first. `node_modules` is gitignored.
