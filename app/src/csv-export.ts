import { handoverCsv } from "@spike/ledger";
import type { HandoverFields } from "@spike/types";

export const CSV_HEADER = "equipment_id,reading,action,raw_observation,polished_sentence,image_stayed";

export interface CsvSource {
  fields: HandoverFields;
  polishedSentence: string;
  imageStayed: string;
}

/**
 * Text columns only. Extra properties on the source object, including an image
 * payload, are not read. Formatting is the spike's handoverCsv.
 */
export function exportHandoverCsv(source: CsvSource & Record<string, unknown>): string {
  const fields: HandoverFields = {
    equipment_id: source.fields.equipment_id,
    reading: source.fields.reading,
    action: source.fields.action,
    raw_observation: source.fields.raw_observation,
  };
  const csv = handoverCsv(fields, source.polishedSentence, source.imageStayed);
  const header = csv.split("\n")[0];
  if (header !== CSV_HEADER) {
    throw new Error("CSV header is not the text allow-list");
  }
  return csv;
}

export function downloadTextFile(filename: string, contents: string): void {
  const blob = new Blob([contents], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
