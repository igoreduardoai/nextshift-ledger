# NextShift Ledger app

Vite + TypeScript page for the hero screen in `../evidence/hero-storyboard.yaml`. Routing stays in `../spike`. This folder calls `routeHandover` and `polishAllowListedText` from there. It does not keep a second copy of the route.

Mock mode is the default. If the Firebase web config env vars are empty, the page does not call Firebase. The buttons still run, using stand-in replies in this browser. No key is required for that path.

A public host exists at https://nextshift-ledger.vercel.app. On 2026-11-25 that host was still mock mode (`GET /health` returned `mode=mock`, and the built JavaScript had no Firebase config literals). Do not treat the live URL as a configured Firebase demo until a production build with the `VITE_FIREBASE_*` variables is deployed and `/health` returns `mode=firebase`.

## Run

From this directory, after `npm install`:

```
npm run dev
npm test
npm run test:e2e
```

`npm test` is Vitest. `npm run test:e2e` builds the page and runs Playwright against `vite preview` on `127.0.0.1:4173`. `npm run lhci` builds the page and runs Lighthouse CI against `/?judge=1` on that same preview. All of these use mock mode, because no `.env` file is committed.

Open the page, read the banner, and use **Draft handover**. The same synthetic JPEG (`public/synthetic-gauge.jpg`) and the same typed line appear in both columns. **Download CSV** saves `nextshift-handover.csv`. **Queue offline handover** stores text in IndexedDB. **Sync text rewrite** asks the cloud half of the router for a sentence. In mock mode that sentence is produced locally.

`/?judge=1` runs that synthetic sample when the page opens. It does not ask for a key. `GET /health` is a JSON file. A build without Firebase config writes `mode=mock`. A production build with the four required `VITE_FIREBASE_*` values overwrites `dist/health` with `mode=firebase` (`scripts/write-health.mjs`). The committed `public/health` file stays mock for local dev. The hosted URL on 2026-11-25 still served `mode=mock`.

## Firebase and App Check

Copy `.env.example` to `.env.local` and fill it from the Firebase console. `.env` and `.env.local` are gitignored. Do not commit keys or a debug token. Do not submit the Google Account Quota form.

Required before the page leaves mock mode:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_APP_ID`

Optional: `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`.

App Check:

- `VITE_FIREBASE_APPCHECK_RECAPTCHA_ENTERPRISE_SITE_KEY` — reCAPTCHA Enterprise site key. This is the provider Firebase App Check accepts for new web apps. Without a site key, `initializeAppCheck` is not called and the cloud step stays blocked.
- `VITE_FIREBASE_APPCHECK_RECAPTCHA_SITE_KEY` — classic reCAPTCHA v3 site key, used only when the Enterprise key is empty. Prefer the Enterprise variable.
- `VITE_FIREBASE_APPCHECK_DEBUG_TOKEN` — registered in the Firebase console. The page assigns it to `self.FIREBASE_APPCHECK_DEBUG_TOKEN` only when Vite is in dev (`import.meta.env.DEV`). In the browser `self` is `globalThis`, which is what the SDK reads. A production build does not assign it. The banner does not print the token. Do not set this variable for `npm run build`: Vite can still inline a `VITE_` value that the source reads.

When those values are present, a click calls `prepareSponsorModels`. The photo model stays `InferenceMode.ONLY_ON_DEVICE`. The text model is `InferenceMode.PREFER_ON_DEVICE` on `gemini-3.5-flash-lite` through `GoogleAIBackend`. The adapter refuses an image payload before `generateContent`. An unparseable reading abstains and is not guessed. The diagnostics panel repeats the SDK `inferenceSource` and does not relabel a cloud fallback as on-device. This run never set the env vars, so that path was not executed against a project. The steps for a person who will create the Firebase project are in `../DEPLOY-FIREBASE.md`.

Remote Config, Firestore, and Authentication are not called. The routing policy is the local default: photo step `ONLY_ON_DEVICE`, cloud text fields `equipment_id`, `reading`, `action`.

`firebase` 13.3.0 declares `node >= 24.12.0`. The commands below were run on Node v22.23.4. They do not execute the SDK as a server.

## What the tests showed on 2026-11-16

Node v22.23.4. The 2026-11-13 run is superseded by the counts below. The route checks from that day are still in the spike tests, and an unparseable reading now abstains instead of being forwarded.

`npm test` in `../spike`: 18 passed (13 in `route-handover.test.ts`, 2 in `reading.test.ts`, 3 in `hybrid-client.test.ts`). `npm run typecheck` there passed. Those tests mock `generateContent`. They check the route: airplane mode does not call the cloud model, the online cloud request has no image part, a thrown on-device call is not retried in the cloud, App Check and Remote Config can block the cloud call, a non-only-on-device photo policy calls neither model, the CSV text does not contain the fixture image base64, and an unparseable reading sets `abstained` with "No value was guessed" without copying a number out of the typed note.

`npm test` in this folder: 18 passed.

- `csv-export.test.ts` (3). The CSV header is `equipment_id,reading,action,raw_observation,polished_sentence,image_stayed`. It matches the spike's `handoverCsv` for a clean record. An extra `image`, `inlineData`, or `base64` property is not written. A reading that contains a comma is quoted.
- `offline-queue.test.ts` (3). Uses `fake-indexeddb`. The saved record does not contain the fixture image string. Sync with App Check allowed sends one string request that includes `equipment_id: AHU-3`, does not include `raw_observation` or the image string, and marks the row synced. Sync with App Check blocked does not call the cloud model and leaves the row pending.
- `run-columns.test.ts` (1). Airplane badge text includes `only_on_device` and `not called`, with cloud calls 0. Online badge text includes `only_on_device` and `only_in_cloud`, with cloud calls 1, image bytes 0, and a cloud excerpt that has no `inlineData`.
- `image-bytes.test.ts` (1). The committed JPEG is 22147 bytes. The online on-device route records 0 image bytes sent, and the cloud request does not contain that file's base64. 22147 is the file length, not a packet that left the machine.
- `firebase-wiring.test.ts` (5). An empty config, or a value that still says `your-api-key`, selects mock mode. A banner built from booleans does not contain the sample debug token. With fake config strings, the mocked `initializeApp` and `initializeAppCheck` run, and `prepareFirebaseModels` calls the spike's `createHandoverModels` and `prepareOnDeviceModel`. `getToken` is mocked. No Firebase project was contacted. The mode arguments (`ONLY_ON_DEVICE`, `ONLY_IN_CLOUD`, `gemini-3.5-flash-lite`) are the ones asserted in the spike hybrid-client test, not re-executed here.
- `eval-handover.test.ts` (4). Checks `eval/SHA256SUMS`, then scores `eval/dev` and `eval/holdout`. The run on this date was 22/22 and 10/10.
- `judge-mode.test.ts` (1). `?judge=1` is the only query that selects judge mode.

`npm run test:e2e`: 6 passed, headless Chromium, mock mode.

- The hero test loads `/`, sees the banner text `Mock mode`, both copies of the typed line `AHU-3 supply 52F, setpoint 55`, and both images with a non-zero natural width. After **Run airplane and online** it sees photo badges containing `only_on_device`, the airplane text badge containing `not called`, the online text badge containing `only_in_cloud`, both proofs saying image bytes sent to cloud are 0 and the cloud request did not include the image, and one online cloud call. The CSV preview and the downloaded `nextshift-handover.csv` contain the allow-list header and `AHU-3`, and do not contain the JPEG base64. Queue then shows one pending row. Sync then shows zero pending and a synced row. The queue text does not contain the JPEG base64.
- The narrow test uses a 390×844 viewport, runs the handover, and checks that the document does not scroll horizontally.
- `e2e/judge-health.spec.ts` opens `/?judge=1` and expects the proof lines and the CSV without a second click. It also `GET`s `/health` and expects status 200 and `{"status":"ok","service":"nextshift-ledger","mode":"mock"}`.
- `e2e/a11y.spec.ts` runs axe-core on the initial hero, on judge mode, and on a 390px judge-mode viewport. Violations: 0.
- `e2e/gallery.spec.ts` writes the eight PNGs and `CAPTIONS.md` in `../docs/gallery/` from that same running page. `npm run gallery` runs that file alone. `npm run demo:record` builds the page, starts the preview, and writes `../docs/demo/walkthrough.webm` plus `../docs/demo/SHOTLIST.md`. The walkthrough is mock mode and stays under 3 minutes.

`npm run typecheck` in this folder passed.

`npm run lhci`: one desktop run, local preview of `/?judge=1`. Performance 97, accessibility 100, best-practices 100, seo 100. See `../evidence/lighthouse-hero.json`. This is not a hosted URL.

`python3 -m pytest ../eval/test_freeze.py`: 4 passed on this machine, where the app dependencies are installed. The dev set is 22 fixtures and the holdout is 10. The first Vitest score of those files was 22/22 and 10/10. `../eval/SHA256SUMS` was already written. The holdout files were not edited after that. The Vitest step inside that pytest file skips when `app/node_modules` is absent, so the repository gate job can check the checksums without installing the app.

Dependencies added for those runs, beyond the 2026-11-13 list: `@axe-core/playwright` 4.14.0, `lighthouse` 13.6.0, and `@lhci/cli` 0.16.1. `pytest` 9.2.0 was used from the environment, not added as an app dependency.

## Dependencies added for the app

`firebase` 13.3.0, plus dev dependencies `vite` 5.4.11, `vitest` 2.1.9, `typescript` 5.6.3, `@playwright/test` 1.55.0, `fake-indexeddb` 6.0.1, `@types/node` 22.10.2, `@axe-core/playwright` 4.14.0, `lighthouse` 13.6.0, and `@lhci/cli` 0.16.1. `fake-indexeddb` is only used by the queue unit test. The page uses the browser's IndexedDB.

## Unknowns

- No stationary engineer has been interviewed. Demand is unknown.
- On-device model availability depends on the Chrome build. These tests never downloaded Gemini Nano. If `ONLY_ON_DEVICE` throws in a configured browser, the router records that the on-device model was unavailable and does not send the image to the cloud. That throw path is covered by a spike unit test with a fake, not by Chrome.
- No Firebase project, no registered App Check debug token, no hosted URL, no public-repo visibility check, and no YouTube video.
- The official project gallery page said, on 2026-11-13 and again on 2026-11-16, that the hackathon managers have not published the gallery yet. No competitor count was taken.
- No third party has confirmed the screen.
- Firestore, Authentication, and Remote Config were not executed.
- The morning CSV is a download in this browser. There are not two signed-in users.
