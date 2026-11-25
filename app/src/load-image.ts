import type { GaugeImage } from "@spike/types";
import { JPEG } from "@spike/constants";

export async function loadGaugeImage(url: string): Promise<GaugeImage> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Could not load the synthetic gauge (${response.status}).`);
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return { mimeType: JPEG, base64: btoa(binary) };
}
