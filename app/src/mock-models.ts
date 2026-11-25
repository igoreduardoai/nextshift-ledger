import { InferenceSource } from "firebase/ai";
import type { ContentPart, GenerateResult, HandoverModels } from "@spike/types";

export function mockExtract(observation: string): string {
  const equipment = observation.match(/^[A-Za-z0-9-]+/)?.[0] ?? "";
  const readingMatch = observation.match(/-?\d+(?:\.\d+)?\s*F\b/i);
  const reading = readingMatch ? readingMatch[0].replace(/\s+/g, "") : "";
  const action = /setpoint/i.test(observation) ? "check setpoint" : "";
  return JSON.stringify({ equipment_id: equipment, reading, action });
}

export function mockPolish(prompt: string): string {
  const equipment = /^equipment_id:\s*(.+)$/m.exec(prompt)?.[1]?.trim() ?? "";
  const reading = /^reading:\s*(.+)$/m.exec(prompt)?.[1]?.trim() ?? "";
  const action = /^action:\s*(.+)$/m.exec(prompt)?.[1]?.trim() ?? "";
  if (!equipment && !reading && !action) return "";
  const actionText = action === "check setpoint" ? "check the setpoint" : action;
  return `${equipment} supply is ${reading}; ${actionText}.`.replace(/\s+/g, " ").trim();
}

/** Stand-in models. They do not call Firebase and they do not open a network request. */
export function createMockModels(): HandoverModels {
  return {
    onDevice: {
      async generateContent(request: string | ContentPart[]): Promise<GenerateResult> {
        const note = Array.isArray(request)
          ? (request.find((part): part is string => typeof part === "string") ?? "")
          : request;
        const observation = note.split("\n").find((line) => line.startsWith("Note: "))?.slice("Note: ".length) ?? "";
        return {
          response: {
            text: () => mockExtract(observation),
            inferenceSource: InferenceSource.ON_DEVICE,
          },
        };
      },
    },
    inCloud: {
      async generateContent(request: string | ContentPart[]): Promise<GenerateResult> {
        if (typeof request !== "string") {
          throw new Error("mock cloud model refuses a non-text request");
        }
        return {
          response: {
            text: () => mockPolish(request),
            inferenceSource: InferenceSource.IN_CLOUD,
          },
        };
      },
    },
  };
}
