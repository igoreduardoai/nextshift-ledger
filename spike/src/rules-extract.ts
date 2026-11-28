import type { HandoverFields } from "./types";

/**
 * Deterministic fallback used only when the on-device model is unavailable.
 * It reads the typed note, never the photo. It does not guess: a note with no
 * number-plus-unit yields an empty reading, and the caller abstains.
 */
const READING_IN_NOTE =
  /-?\d+(?:\.\d+)?(?:\s*°\s*[FC]\b|\s*(?:inH2O|inHg|psig|psi|kPa|bar|gpm|rpm|cfm|Hz)\b|\s*%|\s*(?:in|[FCVA])\b)/i;

export function extractByRules(observation: string): HandoverFields {
  const note = observation.trim();
  const equipment = note.match(/^[A-Za-z0-9-]+/)?.[0] ?? "";
  const hit = READING_IN_NOTE.exec(note);
  let reading = "";
  let action = "";
  if (hit) {
    reading = hit[0].replace(/\s+/g, "");
    const rest = note
      .slice(hit.index + hit[0].length)
      .replace(/^[\s,;:.\-–]+/, "")
      .replace(/[\s,;:.]+$/, "");
    if (rest) action = /^setpoint\b/i.test(rest) ? `check ${rest}` : rest;
  }
  return { equipment_id: equipment, reading, action, raw_observation: observation };
}
