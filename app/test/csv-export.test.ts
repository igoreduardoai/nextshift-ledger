import { describe, expect, it } from "vitest";
import { handoverCsv } from "@spike/ledger";
import { CSV_HEADER, exportHandoverCsv } from "../src/csv-export";

const IMAGE = "IMAGEPAYLOAD9f3c2aSYNTHETICGAUGEBYTES";

const fields = {
  equipment_id: "AHU-3",
  reading: "52F",
  action: "check setpoint",
  raw_observation: "AHU-3 supply 52F, setpoint 55",
};

describe("exportHandoverCsv", () => {
  it("matches the spike CSV and keeps only the text allow-list header", () => {
    const csv = exportHandoverCsv({
      fields,
      polishedSentence: "AHU-3 supply is 52F; check the setpoint.",
      imageStayed: "yes",
    });
    expect(csv).toBe(
      handoverCsv(fields, "AHU-3 supply is 52F; check the setpoint.", "yes"),
    );
    expect(csv.split("\n")[0]).toBe(CSV_HEADER);
    expect(csv).toContain("AHU-3");
    expect(csv).toContain(",yes");
  });

  it("drops image fields and does not write image bytes", () => {
    const csv = exportHandoverCsv({
      fields,
      polishedSentence: "AHU-3 supply is 52F; check the setpoint.",
      imageStayed: "yes",
      image: { mimeType: "image/jpeg", base64: IMAGE },
      inlineData: IMAGE,
      base64: IMAGE,
    });
    expect(csv).not.toContain(IMAGE);
    expect(csv).not.toContain("inlineData");
    expect(csv).not.toContain("mimeType");
    expect(csv).not.toContain("base64");
    expect(csv).not.toContain("image/jpeg");
  });

  it("quotes a text field that contains a comma", () => {
    const csv = exportHandoverCsv({
      fields: { ...fields, reading: "52F, night" },
      polishedSentence: "sentence",
      imageStayed: "yes",
    });
    expect(csv).toContain('"52F, night"');
  });
});
