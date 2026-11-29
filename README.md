# NextShift Ledger

A night-shift stationary engineer writes the mechanical-room handover before leaving the basement, where the phone has no usable signal. Today that handover sits on a paper log and a whiteboard until someone copies it into the shift spreadsheet upstairs.

NextShift Ledger is a Chrome page for that handoff. The hero shows one synthetic gauge photo and one typed line, twice: airplane mode and online. The photo step asks Firebase AI Logic for `InferenceMode.ONLY_ON_DEVICE`. When the Vite Firebase config is present, the text step uses `InferenceMode.PREFER_ON_DEVICE` and may fall back to the cloud. That call may include only `equipment_id`, `reading`, and `action`. The image is not attached. Without that config, the page stays in mock mode and the banner says `mock mode, no Firebase config`. The morning engineer downloads a text-only CSV.

Hybrid inference is the Firebase capability this design uses. The basement is offline, so a cloud-only model cannot read the gauge there. The photo also stays on the device when the network is back, instead of falling through to the cloud. That is a design reason. No stationary engineer has been interviewed, and demand is unknown.

## Fallback when Gemini Nano is unavailable (2026-11-28)

Some Chrome profiles block the built-in model (for example by enterprise policy). The photo step is `ONLY_ON_DEVICE`, so it then throws, and the photo is not read and never goes to the cloud. Before this change nothing was extracted, so the text step had nothing to send and showed "Not called". Now, when the on-device call throws, the page reads equipment, reading, and action from the typed line with deterministic rules (`spike/src/rules-extract.ts`) and says so on screen: "On-device unavailable, using rules fallback." The rules read the typed note, not the photo. A note with no number and unit abstains ("No value was guessed"). The online text step then sends only `equipment_id`, `reading`, and `action` to the Firebase AI Logic hybrid model, which falls back to the cloud model when Nano is missing, and the sentence appears in the page and the CSV. Image bytes sent to the cloud stay 0. The frozen eval sets are unchanged because the fallback is opt-in (`ruleFallback`), and the app turns it on.

## What the tests showed on 2026-11-16

Node v22.23.4. Mock mode. No Firebase project and no key.

- Dev set `eval/dev`: 22/22. Holdout `eval/holdout`: 10/10. `eval/SHA256SUMS` (`6ac255d886beb4fe22cce3b6e38204b1a95614747583eee08a832fa6d56f19a9`) was written before that run. No holdout file was edited afterward. The evaluator has no per-id branch.
- Each case checks four things. The image bytes, file name, and metadata strings are absent from every cloud-bound payload. The cloud payload has only the allow-listed text fields, not the typed note and not `raw_observation`. The route is on-device, cloud, or offline-queue as labeled. An unparseable reading abstains with "No value was guessed" and does not copy a number out of the typed note.
- Playwright, headless Chromium, mock mode: 6 passed. That includes the hero flow, `/?judge=1` opening the synthetic sample with no second click and no key, `GET /health` returning `{"status":"ok","service":"nextshift-ledger","mode":"mock"}`, and axe-core with 0 violations on the initial hero, on judge mode, and on a 390px judge-mode viewport.
- Lighthouse 13.6.0, one desktop run against `http://127.0.0.1:4173/?judge=1` (local preview, not a public host): performance 97, accessibility 100, best-practices 100, seo 100. Recorded in `evidence/lighthouse-hero.json`.
- Screenshots in `docs/gallery/` were taken by that Playwright run from the same page. They are listed in `evidence/screenshots/manifest.yaml`. Regenerate them with `npm run gallery` in `app/`.

Spike unit tests: 18 passed. App unit tests: 18 passed. `python3 -m pytest eval/test_freeze.py`: 4 passed. That pytest file checks the frozen hashes, the set sizes, disjoint ids, and then runs the Vitest eval file. It does not relabel cases.

## Configured path, checked 2026-11-19

`app/src/firebase-ai-adapter.ts` calls `getAI` and `getGenerativeModel` from `firebase/ai` 13.3.0. The text model is `InferenceMode.PREFER_ON_DEVICE` with `inCloudParams.model` set to `gemini-3.5-flash-lite` and `GoogleAIBackend`. The photo model remains the spike's `ONLY_ON_DEVICE` model. The adapter drops image bytes and image metadata before `generateContent`. An unparseable reading abstains with "No value was guessed" and does not call the model. The diagnostics panel copies `response.inferenceSource`: `on_device` is shown as on-device, `in_cloud` is shown as cloud, and a queued text step that was not called is offline-queue. Mock mode does not label those stand-in replies as on-device.

No Firebase project was created. No API key was set. The hybrid call was not executed against Gemini. Human steps are in `DEPLOY-FIREBASE.md`.

App unit tests the same day: 30 passed, including dev 22/22 and holdout 10/10. Spike unit tests: 18 passed. `python3 -m pytest eval/test_freeze.py`: 4 passed. Playwright: 6 passed, including axe-core with 0 violations. `eval/SHA256SUMS` was not edited.

## Hosted page, checked 2026-11-25

https://nextshift-ledger.vercel.app is up. `GET /health` returned
`{"status":"ok","service":"nextshift-ledger","mode":"mock"}` (HTTP 200,
last-modified 23 Nov 2026 19:09:18 GMT, 1:09 P.M. America/Chicago). The
page is the 23 Nov redesign: light tokens, "Draft handover", airplane and
online columns. The built JavaScript does not contain Firebase apiKey,
authDomain, projectId, or appId literals, so this host does not call
Firebase AI Logic.

A 23 Nov workstream note recorded a Firebase Spark project named
nextshift-ledger and App Check with reCAPTCHA Enterprise. This run did
not open the Firebase console and did not redeploy. A production build
that inlines the `VITE_FIREBASE_*` values will also write `dist/health`
with `mode=firebase`. Until that build is on this host, do not tell
judges that the hosted page runs hybrid inference.

The repository is still the private monorepo. Apache-2.0 is in this
package, not at the monorepo root. Official rules reread the same day:
deadline 30 Nov 2026, 4:00 P.M. America/Chicago. The Devpost gallery was
still unpublished. The official page showed 5359 participants, which is
not a submission count.

## Limits


- Gemini Nano availability depends on the Chrome build. These tests never downloaded it. If `ONLY_ON_DEVICE` throws, the router records that the on-device model was unavailable and does not send the image to the cloud. That path is a fake throw in the tests, not a run on a device that has Nano.
- On the machine used for the 2026-11-28 recording, Chrome had the on-device model (Gemini Nano) turned off by policy. The page said so ("On-device unavailable, rules fallback"), the typed line was read by deterministic rules, the photo was not read and not sent, and only the text step reached the cloud. We did not observe the photo step running on device in any recording, so the demo does not claim it. The app can use a browser-local App Check debug token (localStorage key `nextshift.appcheck.debug`); no token is in the repo or the bundle, and the recording narration does not claim anything about App Check beyond what the page shows. We did not record whether the recording browser had such a token stored.
- No users have been interviewed. There is no adoption number.
- Hosted demo: https://nextshift-ledger.vercel.app. As of 2026-11-28 `GET /health` returns `mode=firebase` (Firebase AI Logic with App Check via reCAPTCHA Enterprise); `/?judge=1` runs the synthetic sample on its own. The earlier mock-only host note from 2026-11-25 is out of date. The demo video is public on YouTube: https://youtu.be/PZI69-Nfj24 (about 1:44, AI-generated voice, labeled on screen).
- The Devpost project gallery was opened on 2026-11-13, 2026-11-16, and 2026-11-22. Each time the page said the managers have not published the gallery. No competitor count was recorded. The screenshots in `docs/gallery/` are this app, not other entries. A local walkthrough is `docs/demo/walkthrough.webm`. It is not a YouTube video and not a hosted demo. The Devpost draft is `SUBMISSION-DRAFT.md`.
- No one who is not the author has confirmed the screen.
- Apache-2.0 `LICENSE` is at the package root. The same license is in `app/` and `spike/`.

Three alternatives are recorded in `evidence/alternatives.yaml`. Mock mode is the default. Commands are in `app/README.md`.

Built by Igor Eduardo.
