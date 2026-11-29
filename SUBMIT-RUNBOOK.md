# NextShift Ledger — submit runbook

Official source reread 2026-11-25 America/Chicago:
https://firebasehybridaihackathon.devpost.com/
https://firebasehybridaihackathon.devpost.com/rules
https://firebasehybridaihackathon.devpost.com/details/faqs

Deadline: Monday 30 Nov 2026, 2:00 P.M. Pacific Time = 4:00 P.M.
America/Chicago. Standing margin: submit by 3:00 P.M. America/Chicago
that day. After 4:00 P.M. the form cannot be changed.

Author on every public artifact: Igor Eduardo. Do not put a company
name in the repo, README, video, or Devpost description. Company field
on the form is optional and is a separate decision; leaving it blank
is the safer default. Enter as an individual, not as an organization domiciled in
Brazil. Eligibility is country of residence, not citizenship. Official
rules exclude residents of Brazil (and Italy, Quebec, and the other
listed territories) and government-agency employees.

Do not merge PRs without Igor's OK. Do not make `hackathon-lab` public.

## Remaining steps (browser / Igor / night)

1. Rebuild and deploy the configured host (see `DEPLOY-FIREBASE.md` §8).
   Confirm in a private window: `/health` is `mode=firebase`, the banner
   is not mock, `/?judge=1` runs, the photo is not sent, failures show
   in the alert. Restrict the API key referrers. This 2026-11-25 pass
   did not do that deploy.
2. Create an empty public GitHub repository, for example
   `igoreduardoai/nextshift-ledger`. Copy this package so `LICENSE`
   (Apache-2.0) sits at the repository root, visible in the About
   section. Include `app/`, `spike/`, `eval/`, `docs/`, `README.md`,
   and `SUBMISSION-DRAFT.md`. Do not copy `.env`, `.env.local`, or
   keys. Do not copy the rest of `hackathon-lab`. Keep it private until
   the form is ready, then make it public and check it in a private
   window. Push the submit-audit branch first; do not squash away the
   license file.
3. Record Script A from `docs/demo/VIDEO-SCRIPT-v3.md` on the configured
   host. Upload to YouTube, English, ≤ 3 minutes. Prefer Public because
   the official rule says "publicly visible." Check the URL in a private
   window. Do not upload the 2026-11-23 v1/v2 files as they stand.
4. Fill the Devpost form (draft first, submit before 3:00 P.M.
   America/Chicago on 30 Nov). Suggested fields from this package:

   - Project name: NextShift Ledger
   - Platform: Web (Chrome) only
   - New project (did not exist before 11 Nov 2026)
   - Tagline: A basement handover that keeps the gauge photo on the device
     and exports a text-only CSV for the morning shift.
   - Built With (only what is true): Firebase, Firebase AI Logic,
     Firebase App Check, Vite, TypeScript, JavaScript, Chrome,
     Tailwind CSS, IndexedDB, Playwright. Do not add Firestore,
     Authentication, or Remote Config.
   - Demo URL: https://nextshift-ledger.vercel.app
   - Repo URL: the dedicated public repo, once it is public
   - Video URL: the YouTube link after the private-window check
   - Description: paste from `SUBMISSION-DRAFT.md` (Inspiration through
     What's next), after the host and repo URLs in that draft are
     updated if they have changed.
5. Save a screenshot of the submitted form and the confirmation email.
   Check 2–3 times. Back those up to Drive folder
   "Pessoal · Hackathons Online" (`1DCpsPiRiwmCBDSZXcOwiUy1LDcr2HowD`).
6. Optional, only if a real person is available: five-second test and
   a video-viewer note. Do not invent a witness.

## What this pass already did

Docs and the Devpost draft were brought in line with the 2026-11-25
host check. `npm run build` writes `dist/health` from the Vite config
so a configured deploy can serve `mode=firebase`. Video script v3 is
in `docs/demo/VIDEO-SCRIPT-v3.md`. The audit is `AUDIT-2026-11-25.md`.


## Status 2026-11-28

Script v4 (`docs/demo/VIDEO-SCRIPT-v4.md`) recorded as screen captures of the live page; video public at https://youtu.be/PZI69-Nfj24. Host is mode=firebase. Remaining: make repo public, fill Devpost form, submit, save proof.
