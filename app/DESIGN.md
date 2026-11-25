# NextShift Ledger design tokens

Format follows google-labs-code/design.md. Mirrored in `src/style.css` `@theme`.

## Color (light)
| Token | Hex | Use |
|---|---|---|
| bg | #F7F9FB | page |
| surface | #FFFFFF | cards |
| subtle | #F2F4F7 | input tile, icon wells |
| ink | #0F1B2D | text |
| muted | #475467 | secondary text (AA on bg and surface) |
| line | #D0D5DD | dividers only |
| control | #667085 | outline button border |
| primary | #0F6B6B | the one primary action |
| focus | #2563EB | 2px focus ring, 2px offset |
| ok | #067647 on #ECFDF3 | kept on device, proof box |
| wait | #93370D on #FFFAEB | queued offline |
| cloud | #175CD3 on #EFF8FF | cloud call, text only |
| mock | #5925DC on #F4F3FF | mock mode |
| err | #B42318 on #FEF3F2 | alert |

Status is never color alone: icon + word.

## Type
Inter Variable (UI), Geist Mono (real SDK tokens, CSV, JSON only). Sizes 12/14/16/18/30/36/48.

## Shape
Cards radius 16px, buttons 8px, chips full. One shadow: 0 1px 2px rgba(16,24,40,.06).

## Layout
Max width 1152px. Hero 7/5 split at ≥1024px; stacked below. Columns 2-up at ≥768px.
