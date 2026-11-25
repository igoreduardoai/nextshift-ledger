# NextShift Ledger redesign spec (2026-11-23)

Author: Igor Eduardo. Follows the hackathon design standard v1 (result first, one primary action, raw data behind a disclosure, AA contrast, axe 0 at 1280 and 390).

## Problem with the old screen
- Dark dev-tool look; the first thing on screen was a JSON health report.
- Five buttons with equal weight; the yellow "Run" button looked like the others.
- Results were raw tokens (`only_on_device`, `prefer_on_device`) with no plain-language reading.
- CSV and offline queue were full-width panels with code blocks.

## Decisions
- Keep vanilla TypeScript + Vite. The standard says not to migrate an app just to change framework, so shadcn/ui patterns are reproduced with Tailwind v4 utility classes (same tokens, radius, focus ring) instead of React components. Icons: `lucide` (vanilla build). Fonts: Inter Variable, Geist Mono for real code only.
- Light theme, tokens from the standard: bg `#F7F9FB`, surface white, ink `#0F1B2D`, muted `#475467`, primary teal `#0F6B6B`, focus `#2563EB`.
- Header: product name, one-line purpose, mode pill (Mock mode / Firebase). The long runtime note sits in one small info line under the header.
- Hero (first screen): plain claim "The gauge photo stays on this device." plus a result card. Before the run the card holds the one primary button. After the run it shows the result in large type: image bytes that reached the cloud, and calls per column.
- Comparison: two cards, Airplane mode and Online. Each shows the same input (gauge thumbnail + typed line), the handover note, and two status rows (Photo, Text) with icon + word + tint. Raw SDK tokens stay visible as small mono detail under each row because they are the evidence.
- Proof line kept per column in a green tinted box. Cloud request excerpt and ledger behind "Show source".
- CSV and offline queue: two secondary cards side by side; CSV preview behind "Show CSV". Diagnostics JSON behind "Show diagnostics".
- All `data-testid` hooks and texts the tests read are unchanged.

## Not changed
Routing, policy, Firebase adapter, App Check, queue and CSV code. Eval fixtures and checksums.
