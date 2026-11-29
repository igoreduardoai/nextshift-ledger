# NextShift Ledger

Draft for the Devpost form. Not submitted. Author: Igor Eduardo.

This draft describes the code and the tests in this package. It does not report users, customers, interviews, or an effect on a building. Numbers below are test results.

## Inspiration

A night-shift stationary engineer in a commercial high-rise writes the mechanical-room handover before leaving the basement, where the phone has no usable signal. The current workaround in this design is a paper log and a whiteboard that the morning engineer copies into the shift spreadsheet (`evidence/vertical.yaml`). No stationary engineer has been interviewed. Demand is unknown (`evidence/vertical.yaml`, `demand_note`).

Firebase's hybrid on-device page describes one model that can fall back so a prompt still runs offline or in the cloud (`evidence/not-obvious.yaml`, sponsor page `https://firebase.google.com/docs/ai-logic/hybrid-on-device-inference`). The page in this package keeps the photo step on `InferenceMode.ONLY_ON_DEVICE` even when the network is up, and it does not attach the image to the text step (`app/src/firebase-ai-adapter.ts`, `app/src/policy.ts`).

## What it does

NextShift Ledger is a Chrome page. The hero shows one synthetic gauge photo and one typed line, twice: airplane mode and online (`app/src/view.ts`, `evidence/hero-storyboard.yaml`). The typed line in the tests is `AHU-3 supply 52F, setpoint 55` (`app/e2e/hero.spec.ts`).

The morning-shift panel shows a text-only CSV. The header in the unit test is `equipment_id,reading,action,raw_observation,polished_sentence,image_stayed` (`app/test/csv-export.test.ts`). The download filename in the browser test is `nextshift-handover.csv` (`app/e2e/hero.spec.ts`).

An offline queue stores the allow-listed text in IndexedDB on this browser. The photo is not in the queued row (`app/src/queue.ts`, `app/test/offline-queue.test.ts`).

`/?judge=1` runs that synthetic sample when the page opens. It does not ask for a key (`app/src/judge-mode.ts`, `app/e2e/judge-health.spec.ts`). The hosted page is https://nextshift-ledger.vercel.app. On 2026-11-25 an unauthenticated `GET /health` on that host returned `{"status":"ok","service":"nextshift-ledger","mode":"mock"}` (`evidence/demo-health.yaml`). The same path on a local Vite preview is tested in `app/e2e/judge-health.spec.ts`. The public host is still the mock build. It does not call Firebase AI Logic until a configured production build is deployed.

In mock mode the route line says `Photo route: mock` and the online text route says `mock`. It does not say on-device (`app/src/firebase-ai-adapter.ts`, `columnRouteLine`; `app/e2e/judge-health.spec.ts`). The badges show the requested mode and the stand-in source, with a `mock` suffix (`app/src/run-columns.ts`).

## How we built it

The page is Vite and TypeScript (`app/package.json`). Routing lives in `spike/` and the page calls it. Mock mode is the default: if any required Firebase web config value is missing, `readFirebaseWebConfig` returns null and the page does not call Firebase (`app/src/env.ts`, `app/src/main.ts`).

Pieces the source actually calls, and the limit of what was executed:

- `firebase` 13.3.0 (`app/package.json`). The package declares `node >= 24.12.0`. The recorded test runs used Node v22.23.4 (`packages/buildhybridai-2026/STATUS.md`).
- `firebase/app` `initializeApp`, only when config is present (`app/src/firebase-runtime.ts`).
- `firebase/ai` `getAI` with `GoogleAIBackend`, and `getGenerativeModel` (`spike/src/hybrid-client.ts`, `app/src/firebase-ai-adapter.ts`).
- Photo model: `InferenceMode.ONLY_ON_DEVICE` (`spike/src/hybrid-client.ts`). `prepareSponsorModels` keeps that photo model (`app/src/firebase-ai-adapter.ts`).
- Text model on the page: `InferenceMode.PREFER_ON_DEVICE` with `inCloudParams.model` set to `gemini-3.5-flash-lite` (`app/src/firebase-ai-adapter.ts`, `spike/src/constants.ts`). `app/test/firebase-ai-adapter.test.ts` asserts that mode. The adapter drops image parts before `generateContent`.
- The spike helper `createHandoverModels` still builds a separate `InferenceMode.ONLY_IN_CLOUD` model (`spike/src/hybrid-client.ts`). The page does not use that object as the text caller. `prepareSponsorModels` replaces the text caller with the prefer-on-device model (`app/src/firebase-ai-adapter.ts`).
- App Check: `initializeAppCheck`, `ReCaptchaEnterpriseProvider` when `VITE_FIREBASE_APPCHECK_RECAPTCHA_ENTERPRISE_SITE_KEY` is set, or `ReCaptchaV3Provider` as a fallback for the older v3 site-key variable, plus `getToken` (`app/src/firebase-runtime.ts`, `app/src/env.ts`). A debug token is assigned only when Vite is in dev. `app/test/firebase-wiring.test.ts` mocks `initializeApp`, `initializeAppCheck`, and `getToken`. The test file says no Firebase project was contacted.

Not called by this page: Remote Config, Cloud Firestore, Firebase Authentication, and Cloud Storage. `app/src/policy.ts` is a local stand-in and says this build does not fetch Remote Config. `app/README.md` states the same limit. `evidence/sponsor-matrix.yaml` still lists Firestore, Authentication, and Remote Config as design roles. Its `mid_build_note` says those products were not executed against a project. This draft does not count them as used.

No API key is committed. Recorded automated tests through 2026-11-22 used mock mode and did not execute `generateContent` against Gemini. Gemini Nano was not downloaded in those runs. The on-device throw path in the spike tests is a fake throw (`spike/test/route-handover.test.ts`; the README states the throw is not a run on a device that has Nano). A 2026-11-23 workstream note recorded a Firebase Spark project named nextshift-ledger and App Check with reCAPTCHA Enterprise. This draft does not treat that console work as a live hybrid demo: on 2026-11-25 the public host was still mock mode.

The browser queue uses IndexedDB (`app/src/queue.ts`). The unit test uses `fake-indexeddb` (`app/test/offline-queue.test.ts`).

## Challenges

The official project gallery at `https://firebasehybridaihackathon.devpost.com/project-gallery` said, on 2026-11-13, 2026-11-16, 2026-11-22, and 2026-11-25, that the managers have not published it. No submission count is recorded. The official page showed 5359 participants on 2026-11-25; that is a registration counter, not a gallery of entries. Writing zero competitors would claim that no entry shows the same differentiator, and an unpublished gallery does not show that (`evidence/not-obvious.yaml`).

No person has done the five-second test (`evidence/five-second.yaml`). No named third party or benchmark has confirmed a result (`evidence/external-confirmation.yaml`). The iteration log has scripted rounds only (`evidence/iteration-log.yaml`). A scripted judge is not a person and not two live models.

Mock mode must not label a stand-in reply as an SDK on-device route. The browser test asserts the online route line does not contain `on-device` (`app/e2e/judge-health.spec.ts`).

The Devpost rules require a public code host, an open-source license visible on the repository page, and a YouTube video no longer than 3 minutes that is publicly visible (`evidence/rules-early.yaml`, reread 2026-11-25). This monorepo is still private (`evidence/rules-submit.yaml`). Local recordings exist; they are not a YouTube URL. The hosted page exists but, as of 2026-11-25, remains mock mode (`evidence/demo-health.yaml`).

## What the tests showed

Recorded on 2026-11-19 in `packages/buildhybridai-2026/STATUS.md` and `packages/buildhybridai-2026/README.md`, Node v22.23.4, mock mode, no Firebase key:

- Spike unit tests: 18 passed.
- App unit tests: 30 passed, including `eval/dev` 22/22 and `eval/holdout` 10/10.
- `python3 -m pytest eval/test_freeze.py`: 4 passed. That file checks `eval/SHA256SUMS`, set sizes, and disjoint ids, then runs the Vitest eval file when `app/node_modules` is present.
- Playwright: 6 passed, including axe-core with 0 violations on the initial hero, on judge mode, and on a 390px judge-mode viewport (`app/e2e/a11y.spec.ts`).
- Lighthouse 13.6.0, one desktop run against `http://127.0.0.1:4173/?judge=1`: performance 97, accessibility 100, best-practices 100, seo 100 (`evidence/lighthouse-hero.json`). That was a local preview.

`app/test/image-bytes.test.ts` and `evidence/sponsor-matrix.yaml` record one comparison on the committed synthetic JPEG: the online route's ledger sums to 0 image bytes sent, and the file length is 22147 bytes. The 22147-byte figure is the file length. That payload was not sent.

Screenshots: `npm run gallery` in `app/` writes eight PNGs and `docs/gallery/CAPTIONS.md` from the mock-mode page. `npm run demo:record` writes `docs/demo/walkthrough.webm` and `docs/demo/SHOTLIST.md`. Both use the synthetic sample only.

Re-run on 2026-11-22, same machine, Node v22.23.4, mock mode, no Firebase key: spike Vitest 18 passed, app Vitest 30 passed (dev 22/22, holdout 10/10), `python3 -m pytest eval/test_freeze.py` 4 passed, Playwright 6 passed with axe-core at 0 violations. Lighthouse was not re-run. `eval/SHA256SUMS` was not edited. The local walkthrough container is 14.2 seconds (`docs/demo/SHOTLIST.md`). The hero columns are marked at 2.9 seconds and the handover result at 4.6 seconds (`evidence/video.yaml`). Those marks are the recorder clock. A person has not watched the file (`evidence/video-viewer.yaml`).

## What's next

These are not done. This draft does not do them.

- A person who is not the author looks at the hero with no narration and the sentence is written into `evidence/five-second.yaml`.
- A named third party, or a real benchmark, confirms one result. Own tests do not fill `evidence/external-confirmation.yaml`.
- A teammate post goes out only if the owner approves it. None has been sought (`evidence/teammate.yaml`).
- Rebuild the hosted page with the Vite Firebase variables so `GET /health` returns `mode=firebase`, then confirm in a private window that the banner is no longer mock mode. `DEPLOY-FIREBASE.md` is the runbook. This 2026-11-25 pass did not open the Firebase or Vercel consoles and did not redeploy.
- Open a dedicated public GitHub repository with Apache-2.0 at the root. Do not make `hackathon-lab` public. Check the repo in a private window (`evidence/rules-submit.yaml`).
- Record the demo on the configured host (script: `docs/demo/VIDEO-SCRIPT-v3.md`), upload to YouTube in English, at or under 3 minutes, and check the URL in a private window. Do not upload the 2026-11-23 cuts as-is: they say the hosted page already runs Firebase AI Logic, which it did not on 2026-11-25. Official wording asks for a publicly visible YouTube file; Unlisted is a residual risk.

## License

Apache-2.0. The file is `LICENSE` in this package.


## Update 2026-11-28 (supersedes the mock-host and pre-fallback statements above)

- The hosted page https://nextshift-ledger.vercel.app now serves `mode=firebase` (`GET /health`). The 2026-11-25 mock-host statements above are out of date.
- Gemini Nano was unavailable (browser policy) on the recording machine. The page shows "On-device unavailable, rules fallback"; the typed line is read by rules; the photo is not read and not sent; the text step uses Firebase AI Logic hybrid inference in the cloud with only equipment_id, reading, and action. Image bytes sent to the cloud: 0.
- No claim is made that the photo was read on device in any recording.
- A browser-local App Check debug token option exists in code; nothing is committed or bundled.
- Demo video (public, about 1:44, AI-generated voice labeled on screen): https://youtu.be/PZI69-Nfj24
