import { describe, expect, it } from "vitest";
import { parseReading } from "../src/reading";

const ACCEPT = [
  "86 psi",
  "92 psi",
  "90 psig",
  "74%",
  "68%",
  "52F",
  "48F",
  "110F",
  "140 F",
  "55°F",
  "1800 rpm",
  "1500 rpm",
  "40 kPa",
  "55 kPa",
  "60 Hz",
  "2.4 in",
  "1.8 in",
  "3.1 inH2O",
  "480 V",
  "208 V",
  "12.5 gpm",
  "15 cfm",
];

const REJECT = [
  "",
  "   ",
  "high",
  "normal",
  "high side",
  "see the gauge",
  "needle looks high",
  "about 100 psi",
  "approx 86 psi",
  "86",
  "118 psi approx",
  "86 psi (approx)",
  "N/A",
  "see photo",
];

describe("parseReading", () => {
  it("keeps a number-plus-unit reading as written", () => {
    for (const reading of ACCEPT) {
      expect(parseReading(reading), reading).toBe(reading.trim());
    }
  });

  it("rejects prose, bare numbers, and trailing words", () => {
    for (const reading of REJECT) {
      expect(parseReading(reading), reading).toBeNull();
    }
  });
});
