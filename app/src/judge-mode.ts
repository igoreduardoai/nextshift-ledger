export const JUDGE_NOTE =
  "Judge mode: this URL opened the synthetic sample. No key is required.";

/** `?judge=1` runs the committed synthetic handover without a Firebase key. */
export function judgeModeRequested(search: string): boolean {
  return new URLSearchParams(search).get("judge") === "1";
}
