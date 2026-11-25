# NextShift Ledger — demo video script v3

English. Keep the finished file at or under 3 minutes. Official rules
evaluate only the first 3 minutes. Show the product working on Chrome.
Author on screen or in the last line: Igor Eduardo. Do not say or show
a company name. Do not invent users, interviews, pilots, metrics, or partners.
All on-screen data is the synthetic gauge and the typed line
`AHU-3 supply 52F, setpoint 55`.

Do not upload the 2026-11-23 v1 or v2 cuts as they stand. Both say
"the hosted page runs with a Firebase project, Firebase AI Logic hybrid
inference, and App Check." On 2026-11-25,
https://nextshift-ledger.vercel.app/health still returned `mode=mock`,
and the built JavaScript had no Firebase config literals. That line
would be false.

Record after the night rebuild only if a private-window check shows
both of these:

1. `GET https://nextshift-ledger.vercel.app/health` returns
   `{"status":"ok","service":"nextshift-ledger","mode":"firebase"}`
2. The page banner is not mock mode.

If either check fails, use Script B, or wait and record Script A.

No spoken claim should outrun the screen. If a cloud call errors, show
the error; do not keep a line that says the rewrite succeeded.

Suggested title: NextShift Ledger — #BuildHybridAI 2026 demo
Suggested YouTube visibility: Official rules say "publicly visible."
The standing preference is Unlisted. Prefer Public for this form, or
accept that Unlisted is a residual Stage 1 risk. Add English subtitles
either way (the official rule allows English audio or English subtitles).
Label on-screen if the voice is synthetic.

## Script A — record the configured hosted page

Open `https://nextshift-ledger.vercel.app/?judge=1` so the synthetic
sample runs without a second click. Capture at least 1280×800.

| Time | Picture | Narration |
|---|---|---|
| 0:00–0:17 | Hero and the two columns on the hosted URL. Badge is not Mock mode. | This is NextShift Ledger. A night-shift stationary engineer types one line and photographs a gauge before leaving the basement. The app turns that into the morning handover, and the photo never leaves the device. |
| 0:17–0:30 | Result card after the run: large "0 image bytes reached the cloud," airplane 0 cloud calls, online 1 cloud call text only. | One button runs the same synthetic photo and typed line twice: once in airplane mode, once online. The result comes first. Zero image bytes were in the cloud request. |
| 0:30–0:49 | Airplane card, then Online card. Photo chip "Kept on device." Online text chip "Cloud, text only." | In airplane mode, the photo is read on the device, and the text waits in an offline queue. Online, only the text may go to the cloud, rewritten into one handover sentence. The photo step is only on device, so a cloud fallback cannot take the image. |
| 0:49–0:58 | Click Show source on the online column. Excerpt shows equipment, reading, action. No image. | Show source opens exactly what the cloud request contained: the equipment, the reading, and the action. No image data. |
| 0:58–1:08 | Morning spreadsheet preview and Download CSV. Then the offline queue row. | The morning spreadsheet is a text-only CSV with no image column. A handover written offline is queued on this device, and rewritten when there is signal. |
| 1:08–1:28 | Brief return to the header badge and Diagnostics, without dwelling on raw JSON. | This is the hosted page, with Firebase AI Logic hybrid inference and App Check. All data is synthetic. No engineer was interviewed. NextShift Ledger, by Igor Eduardo. |

End by 2:00 if the takes are clean. Leave unused time unfilled rather
than adding claims.

## Script B — mock host only, fallback

Same pictures on `https://nextshift-ledger.vercel.app/?judge=1` (or a
local preview) while `/health` is still `mode=mock`. Use the 0:00–1:08
narration from Script A, except the 0:17–0:30 line should say "the
ledger shows zero image bytes in the cloud request," not that a live
cloud call happened. Replace the closing with:

"This recording is the mock build. It uses stand-in replies and no live
Firebase call, so a judge can click through it without a key. The source
is wired to call Firebase AI Logic hybrid inference and App Check when
config is present. All data is synthetic. NextShift Ledger, by Igor Eduardo."

Do not say the hosted page already runs Firebase.

## Checks before upload

- Duration ≤ 3:00, first impact visible by 0:20.
- English audio or English subtitles.
- No company name, no street address, no API keys, no real equipment photos.
- The closing matches the `/health` mode of the URL on screen.
- After upload, open the YouTube URL in a private window and save that
  check in `evidence/rules-submit.yaml`.
