/**
 * Accept a gauge reading only when the whole string is a number plus a unit.
 * Returns the trimmed text unchanged. Never fills in a number from surrounding words.
 */
const READING =
  /^(-?\d+(?:\.\d+)?)(\s*°\s*[fc]|\s*(?:inh2o|inhg|psig|psi|kpa|bar|gpm|rpm|cfm|hz|in|%|[fcva]))$/i;

export function parseReading(raw: string): string | null {
  const text = raw.trim();
  if (!text || !READING.test(text)) return null;
  return text;
}
