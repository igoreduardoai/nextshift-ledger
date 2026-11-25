# Status

## 2026-11-12 America/Chicago

Idea-stage package for #BuildHybridAI 2026. Chosen idea: NextShift Ledger. Official rules read the same day from https://firebasehybridaihackathon.devpost.com/rules. Hybrid API names checked against https://firebase.google.com/docs/ai-logic/hybrid-on-device-inference and the installed `firebase` package `13.3.0` (`InferenceMode`, `InferenceSource`, `getAI`, `getGenerativeModel`, `GoogleAIBackend`, `initializeDeviceModel`).

Not done: Firebase project, App Check debug token, hosted URL, YouTube video, Devpost submission, third-party confirmation, with/without measurement, gallery count, teammate search.

Idea-stage gate, same day: `python3 -m judge_stack gate --stage idea --package packages/buildhybridai-2026` exited 0, verdict PASS. Advisory 1/2 because no teammate was sought. Stdout is `GATE-IDEA-STAGE-2026-11-12.txt`.

Spike tests, same day: `npm test` in `spike/` — 15 passed (12 route, 3 hybrid-client). `npm run typecheck` passed. Node v22.23.4. The installed `firebase` package declares `node >= 24.12.0`; the tests mock the model boundary.

No pre-existing project code is included. Standard libraries and the Firebase JS SDK are the allowed dependencies. Disclose anything else before it lands.

## 2026-11-13 America/Chicago

Mid-build web app in `app/` (Vite + TypeScript). It imports `routeHandover` and `polishAllowListedText` from `spike/`. Mock mode is the default. No Firebase project, no App Check debug token, no hosted URL, no YouTube video.

Dependencies added for the app, beyond the spike's `firebase` 13.3.0: `vite` 5.4.11, `vitest` 2.1.9, `typescript` 5.6.3, `@playwright/test` 1.55.0, `fake-indexeddb` 6.0.1 (unit test only), `@types/node` 22.10.2.

Tests on Node v22.23.4, same engine warning as the spike (`firebase` wants `node >= 24.12.0`):

- `spike/`: `npm test` 15 passed (12 route, 3 hybrid-client). `npm run typecheck` passed.
- `app/`: `npm test` 13 passed. `npm run typecheck` passed. `npm run test:e2e` 2 passed (headless Chromium, mock mode).

Not run: pytest, axe, Lighthouse. No gold set, no holdout, no named confirmer, no gallery count. The project gallery page said it is not published yet.

Image-byte comparison recorded in `evidence/sponsor-matrix.yaml`: with on-device routing, 0 image bytes in the cloud request; without, 22147, the synthetic JPEG's file length. The 22147-byte payload was not sent.

Mid-stage gate, same day: `python3 -m judge_stack gate --stage mid --package packages/buildhybridai-2026` exited 1, verdict FAIL. Blocking failed: B1-five-second, B4-gallery-check, B5-demo-health, B7-external-confirmation. Advisory 1/5 (0.20). Stdout is `GATE-MID-STAGE-2026-11-13.txt`.

## 2026-11-16 America/Chicago

Eval sets: `eval/dev` 22 synthetic handovers and `eval/holdout` 10. `eval/SHA256SUMS` was written before the first score. That score was dev 22/22 and holdout 10/10. No holdout file was edited after the checksum. Unparseable readings abstain and are not guessed. Image bytes and metadata are asserted absent from cloud-bound payloads. Only `equipment_id`, `reading`, and `action` are allowed out.

Playwright 6 passed in mock mode, including axe-core at 0 violations, `/?judge=1`, and `GET /health`. Lighthouse 13.6.0 desktop, one local run of `http://127.0.0.1:4173/?judge=1`: performance 97, accessibility 100, best-practices 100, seo 100. Eight Playwright screenshots are in `gallery/`. Nothing was deployed. No Firebase project was created.

The Devpost project gallery was opened again. It still said the managers have not published it. No competitor count. No non-author confirmer. No YouTube video. No public host.

Apache-2.0 `LICENSE` added at the package root. `app/LICENSE` and `spike/LICENSE` were already present.

Mid-stage gate, same day: `python3 -m judge_stack gate --stage mid --package packages/buildhybridai-2026` exited 1, verdict FAIL. Blocking failed: B1-five-second, B4-gallery-check, B5-demo-health, B7-external-confirmation. Advisory 3/5 (0.60), up from 1/5 (0.20) on 2026-11-13. R-validation and R-not-tiny-pilot passed. Stdout is `GATE-MID-STAGE-2026-11-16.txt`. The rubric was not edited.

## 2026-11-19

The configured path can call Firebase AI Logic. `app/src/firebase-ai-adapter.ts` uses `firebase/ai` 13.3.0: `getAI` with `GoogleAIBackend`, and `getGenerativeModel` with `InferenceMode.PREFER_ON_DEVICE` and `inCloudParams.model` `gemini-3.5-flash-lite`. The photo step stays `ONLY_ON_DEVICE`. Image payloads are refused before `generateContent`. Unparseable readings abstain. The diagnostics panel copies `response.inferenceSource`. App Check debug tokens are assigned only when Vite dev mode is on. Missing config stays in mock mode and the banner says `mock mode, no Firebase config`.

No Firebase project was created. No key was set. No deploy. Human steps are in `DEPLOY-FIREBASE.md`. Eval fixtures and `eval/SHA256SUMS` were not edited. The rubric was not edited.

Tests on Node v22.23.4, same engine warning (`firebase` wants `node >= 24.12.0`): spike `npm test` 18 passed and `tsc --noEmit` passed. App `npm test` 30 passed (dev 22/22, holdout 10/10) and `tsc --noEmit` passed. `python3 -m pytest eval/test_freeze.py` 4 passed. Playwright 6 passed, including axe-core with 0 violations. Gallery PNGs were rewritten by that Playwright run.

Mid-stage gate, same day: `python3 -m judge_stack gate --stage mid --package packages/buildhybridai-2026` exited 1, verdict FAIL. Blocking failed: B1-five-second, B4-gallery-check, B5-demo-health, B7-external-confirmation. Advisory 3/5 (0.60). Same items as `GATE-MID-STAGE-2026-11-16.txt`. Stdout is `GATE-MID-STAGE-2026-11-19.txt`. Evidence files and the rubric were not edited. The gate does not re-run the test suites.

## 2026-11-22

The Devpost project gallery was fetched again. It still said the managers have not published it. `evidence/not-obvious.yaml` leaves the competitor count unset. A zero was not written.

No person did the five-second test. No confirmer was named. No teammate was sought. No post went out. No Firebase project was created. Nothing was deployed. No paid model call was made. The iteration log gained one more scripted round and still has no real-signal round.

`npm run gallery` in `app/` wrote eight PNGs and `docs/gallery/CAPTIONS.md` from the mock-mode page. `npm run demo:record` wrote `docs/demo/walkthrough.webm` (container 14.2s) and `docs/demo/SHOTLIST.md`. The recorder clock marks the product page at 1.1s, the gauge columns at 2.9s, and the handover result at 4.6s. Route lines in that recording say mock or offline-queue. `SUBMISSION-DRAFT.md` is a Devpost draft by Igor Eduardo. It is not submitted.

Tests on Node v22.23.4, same engine warning (`firebase` wants `node >= 24.12.0`): spike `npm test` 18 passed and `tsc --noEmit` passed. App `npm test` 30 passed (dev 22/22, holdout 10/10) and `tsc --noEmit` passed. `python3 -m pytest eval/test_freeze.py` 4 passed. Playwright 6 passed, including axe-core with 0 violations. Lighthouse was not re-run. `eval/SHA256SUMS` was not edited. The rubric was not edited.

Mid-stage gate, same day: exited 1, verdict FAIL. Blocking failed: B1-five-second, B4-gallery-check, B5-demo-health, B7-external-confirmation. Advisory 3/5 (0.60). Same blocking items as 2026-11-19. R-iteration now reports 2 scripted rounds instead of 1, and still fails. Stdout is `GATE-MID-STAGE-2026-11-22.txt`.

Submit-stage gate, same day: exited 1, verdict FAIL. Compared with a run of this package before these files, B1-video-impact-20s, B-public-text, and R-video-opening moved from FAIL to PASS. Advisory 5/10 (0.50), up from 4/10 (0.40). Still failing: B1-five-second, B5-demo-health, B6-rules-submit, B7-external-confirmation, plus the advisory items that need a person, twelve Built With tags, or a scorecard. Stdout is `GATE-SUBMIT-STAGE-2026-11-22.txt`.


## 2026-11-25 America/Chicago

Official rules, FAQs, and overview were reread from
https://firebasehybridaihackathon.devpost.com/rules,
https://firebasehybridaihackathon.devpost.com/details/faqs,
and https://firebasehybridaihackathon.devpost.com/. Deadline is still
Monday 30 Nov 2026, 2:00 P.M. Pacific Time (4:00 P.M. America/Chicago).
Judging 10–16 Dec 2026. Winners on or around 21 Dec 2026, 12:00 P.M. Pacific Time.
Participant counter on the official page was 5359. The project gallery still
said the managers have not published it. No submission count is recorded.

Unauthenticated GET https://nextshift-ledger.vercel.app/health returned
HTTP 200 and `{"status":"ok","service":"nextshift-ledger","mode":"mock"}`.
Last-modified Mon, 23 Nov 2026 19:09:18 GMT (1:09 P.M. America/Chicago).
The hosted JavaScript is the 2026-11-23 redesign (tokens #F7F9FB, #0F1B2D,
#0F6B6B, button "Draft handover") and contains no Firebase config literals.
This run did not open the Firebase or Vercel consoles and did not redeploy.

A workstream note from 2026-11-23 recorded a Firebase Spark project named
nextshift-ledger and App Check with reCAPTCHA Enterprise. A local env file
on the build box has the required Vite variable names filled (values are
not recorded in this repo). Those facts are not visible on the public host
until a production build inlines the config and overwrites dist/health.

The code lives on unmerged PRs in the private monorepo igoreduardoai/hackathon-lab
(#9 App Check, #10 redesign, this branch stacked on #10). The monorepo has
no root LICENSE. It must stay private. A dedicated public repo with
Apache-2.0 at the root is still required. No YouTube URL exists.

Local demo mp4 files from 2026-11-23 must not be uploaded as-is: the
narration says the hosted page runs Firebase AI Logic, which the live
host does not currently do. The v3 script is `docs/demo/VIDEO-SCRIPT-v3.md`.

`npm run build` now writes `dist/health` from the same required Vite
variables used to leave mock mode, so a configured production build can
serve `mode=firebase`. The committed `public/health` stays mock for
local dev and for CI without env. This run did not execute Playwright
(daytime rule). App unit tests for the health writer were added.
