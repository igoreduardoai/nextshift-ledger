import { describe, expect, it } from "vitest";
import { parseReading } from "../src/reading";
import { extractByRules } from "../src/rules-extract";

describe("extractByRules", () => {
  it("reads equipment, reading, and action from the demo line", () => {
    const fields = extractByRules("AHU-3 supply 52F, setpoint 55");
    expect(fields).toEqual({
      equipment_id: "AHU-3",
      reading: "52F",
      action: "check setpoint 55",
      raw_observation: "AHU-3 supply 52F, setpoint 55",
    });
    expect(parseReading(fields.reading)).toBe("52F");
  });

  it("normalizes spacing and keeps units the app parser accepts", () => {
    expect(extractByRules("CHWP-1 discharge 86 psi. Leave the suction valve as found.")).toMatchObject({
      equipment_id: "CHWP-1",
      reading: "86psi",
      action: "Leave the suction valve as found",
    });
  });

  it("returns an empty reading when there is no number and unit, and never guesses", () => {
    const fields = extractByRules("HW-1 handover. Leave the isolation valve closed.");
    expect(fields.reading).toBe("");
    expect(fields.action).toBe("");
  });

  it("does not turn a bare number into a reading", () => {
    expect(extractByRules("AHU-3 setpoint 55").reading).toBe("");
  });
});
