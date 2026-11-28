# NextShift Ledger — demo video script v4 (2026-11-28)

Supersedes v3 for narration. v3 stays in place. English. At or under 3:00.
Author on screen or in the last line: Igor Eduardo. No company name. No
invented users, interviews, pilots, metrics, or partners. All on-screen data
is the synthetic gauge and the typed line `AHU-3 supply 52F, setpoint 55`.
If the voice is synthetic, say so on screen (a lower-third: "Synthetic voice").

## Why v4 exists

The recording machine's Chrome has the on-device model (Gemini Nano) turned
off by enterprise policy. The page now says so and reads the typed line with
rules instead (the "rules fallback"). The photo is not read in that case. The
v3 line "the photo is read on the device" is false on that machine, so v4
never says it unless the screen shows `source on_device`.

The "airplane" column is the app's no-network path: it runs with the cloud
disallowed. It is not the operating system's airplane mode. Say "the no-network
path", not "I turned on airplane mode".

## Pre-flight (60 seconds, before the take; fail any item -> Script B)

1. `GET https://nextshift-ledger.vercel.app/health` returns `mode=firebase`.
2. Open `https://nextshift-ledger.vercel.app/?judge=1` in a normal (headed)
   Chrome window, not headless. The page runs once by itself.
3. Online column text chip says **Cloud, text only** and the summary says
   `Online: 1 cloud call, text only`. If it says "Not called" or "Cloud call
   failed", the cloud rewrite did not fire: use Script B.
4. Note which photo chip you see. On the policy-blocked machine it reads
   **On-device unavailable, rules fallback**. If it reads **Kept on device**
   with `source on_device`, Nano is working: use the "Nano available" variants
   marked [N] below.

## What the screen shows with the fallback (verified against the code and tests)

- Banner: Firebase project `nextshift-ledger`, App Check initialized with reCAPTCHA Enterprise. Not mock mode.
- Result card: `0 image bytes reached the cloud`; `Airplane mode: 0 cloud calls`; `Online: 1 cloud call, text only`.
- Fallback notice under the result: "On-device model unavailable in this browser. Equipment, reading, and action came from rules on the typed line. The photo was not read and was not sent."
- Both columns, Photo chip: "On-device unavailable, rules fallback". Photo badge: `Photo path: only_on_device · source not_called · on-device unavailable, using rules fallback`.
- Airplane column, Text chip: "Queued offline". Online column, Text chip: "Cloud, text only"; text badge `Text path: only_in_cloud · source in_cloud`.
- Route line: `Photo route: not-called. Text route: cloud. Extraction: rules fallback on the typed note, not the photo.`
- Online Show source: the cloud request text (rewrite instruction, `equipment_id: AHU-3`, `reading: 52F`, `action: check setpoint 55`). No image. Ledger: "On-device unavailable, using rules fallback. The typed note was read by rules, not by a model. The photo was not read and was not sent to the cloud." then "Text fields went to the cloud. The image was not attached."
- Handover note (online): the model's one-sentence rewrite (wording varies per run; read what is on screen, do not recite a fixed sentence).
- CSV preview: header `equipment_id,reading,action,raw_observation,polished_sentence,image_stayed`; row `AHU-3,52F,check setpoint 55,"AHU-3 supply 52F, setpoint 55",<rewrite>,yes`.

## Script A — record the hosted page (fallback labeled)

Capture at least 1280x800. Open `/?judge=1`.

| Time | Picture | Narration |
|---|---|---|
| 0:00–0:16 | Hero, both columns, banner (not mock). | This is NextShift Ledger. A night-shift stationary engineer types one line and photographs a gauge before leaving the basement, where there is no signal. The app turns that into the morning handover, and the photo does not go to the cloud. |
| 0:16–0:32 | Result card after the run: "0 image bytes reached the cloud", airplane 0 calls, online 1 call text only. | One button runs the same synthetic photo and typed line twice: once on the no-network path, once online. The result comes first: zero image bytes reached the cloud. |
| 0:32–0:56 | Point at the photo chip and the fallback notice, then the route line. | This Chrome has the on-device model turned off by policy, and the page says so: on-device unavailable, using a rules fallback. The rules read the typed line. The photo is not read and is not sent. With the on-device model available, the photo step runs only on device. It never falls back to the cloud. [N: In this run the photo step reports on-device, and the image stayed in the browser.] |
| 0:56–1:12 | Airplane card: "Queued offline". Online card: "Cloud, text only" and the rewritten sentence. | On the no-network path the text waits in a queue. Online, only three text fields go to the cloud through Firebase AI Logic hybrid inference, and the model rewrites them into one handover sentence. |
| 1:12–1:28 | Open Show source on the online card. | Show source opens exactly what the cloud request contained: the equipment, the reading, and the action. No image data. |
| 1:28–1:48 | Morning spreadsheet preview, Download CSV. Then Queue offline handover, then Sync text rewrite; the count goes 1 to 0. | The morning spreadsheet is a text-only CSV with no image column. A handover written offline is queued on this device and rewritten when there is signal. |
| 1:48–2:05 | Header banner and Diagnostics, no dwelling on raw JSON. | This is the hosted page with Firebase AI Logic and App Check. All data is synthetic, and no engineer was interviewed. NextShift Ledger, by Igor Eduardo. |

Do not add claims. If the clip ends early, leave the time unfilled.

## Script B — honest backup (use when pre-flight 3 fails)

Same pictures. Replace the 0:56–1:28 lines and the closing with what the
screen shows. Pick the case that matches.

**B1. The cloud call is blocked or fails** (text chip "Not called" with
"App Check did not allow the cloud call", or "Cloud call failed"):

> On the no-network path the text waits in a queue. Online, the app asks
> Firebase App Check for permission before it sends anything. In this
> recording that check did not pass, or the cloud call failed, and the page
> shows it: no text went to the cloud and no handover sentence was written.
> The photo was never sent either way: zero image bytes. The source is wired
> to send only the equipment, the reading, and the action through Firebase AI
> Logic hybrid inference, and the tests cover that path. All data is
> synthetic. NextShift Ledger, by Igor Eduardo.

Skip the "Show source" beat (the excerpt reads "(no cloud call)"). Show the
Ledger line that names the reason instead. Do not play a rewrite you did not
get.

**B2. Host regresses to mock** (`/health` says `mode=mock`): use the v3
Script B closing ("This recording is the mock build...").

Never say the rewrite succeeded, the photo was read on device, or App Check
passed unless that exact result is on screen.

## Checks before upload

- Duration <= 3:00, first impact visible by 0:20. English audio or subtitles.
- No company name, address, keys, or real equipment photos in frame. Close
  DevTools if a key could show.
- Every narration line above has a matching element on screen in the take.
- After upload, open the YouTube URL in a private window and record it in `evidence/rules-submit.yaml`.
