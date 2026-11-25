import { InferenceSource } from "firebase/ai";
import type { HandoverFields, LedgerRow } from "./types";

export function base64Bytes(data: string): number {
  const cleaned = data.replace(/\s/g, "");
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(cleaned) || cleaned.length === 0 || cleaned.length % 4 !== 0) {
    return cleaned.length;
  }
  const padding = cleaned.endsWith("==") ? 2 : cleaned.endsWith("=") ? 1 : 0;
  return (cleaned.length * 3) / 4 - padding;
}

export function imageStayFromLedger(rows: LedgerRow[]): "yes" | "no" | "unconfirmed" {
  const leaked = rows.some(
    (row) => row.imageAttachedToThisCall && row.inferenceSource === InferenceSource.IN_CLOUD,
  );
  if (leaked) return "no";
  const photo = rows.find((row) => row.step === "photo");
  if (!photo) return "unconfirmed";
  if (!photo.imageAttachedToThisCall) return "yes";
  if (photo.inferenceSource === InferenceSource.ON_DEVICE) return "yes";
  return "unconfirmed";
}

function cell(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function handoverCsv(fields: HandoverFields, polishedSentence: string, imageStayed: string): string {
  const header = [
    "equipment_id",
    "reading",
    "action",
    "raw_observation",
    "polished_sentence",
    "image_stayed",
  ];
  const row = [
    fields.equipment_id,
    fields.reading,
    fields.action,
    fields.raw_observation,
    polishedSentence,
    imageStayed,
  ];
  return `${header.join(",")}\n${row.map(cell).join(",")}\n`;
}

export function visibleLedger(rows: LedgerRow[]): string {
  return rows.map((row) => row.headline).join("\n");
}
