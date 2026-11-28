import { InferenceMode, InferenceSource } from "firebase/ai";
import { HEADLINES, JPEG, PNG } from "./constants";
import { base64Bytes, handoverCsv, imageStayFromLedger, visibleLedger } from "./ledger";
import { parseReading } from "./reading";
import { extractByRules } from "./rules-extract";
import type {
  ContentPart,
  GaugeImage,
  HandoverFields,
  HandoverInput,
  HandoverModels,
  HandoverResult,
  HybridCaller,
  LedgerRow,
} from "./types";

const FIELD_KEYS = ["equipment_id", "reading", "action", "raw_observation"] as const;

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function parseHandoverFields(modelText: string, observation: string): HandoverFields {
  const empty: HandoverFields = {
    equipment_id: "",
    reading: "",
    action: "",
    raw_observation: observation,
  };
  const match = modelText.match(/\{[\s\S]*\}/);
  if (!match) return empty;
  try {
    const data = JSON.parse(match[0]) as Record<string, unknown>;
    return {
      equipment_id: asString(data.equipment_id),
      reading: asString(data.reading),
      action: asString(data.action),
      raw_observation: observation,
    };
  } catch {
    return empty;
  }
}

export function cloudPayload(fields: HandoverFields, allow: string[]): Record<string, string> {
  const source: Record<string, string> = {
    equipment_id: fields.equipment_id,
    reading: fields.reading,
    action: fields.action,
    raw_observation: fields.raw_observation,
  };
  const payload: Record<string, string> = {};
  for (const key of allow) {
    if (!FIELD_KEYS.includes(key as (typeof FIELD_KEYS)[number])) continue;
    const value = source[key];
    if (value) payload[key] = value;
  }
  return payload;
}

function usableImage(image: GaugeImage | null): GaugeImage | null {
  if (!image) return null;
  if (image.mimeType !== JPEG && image.mimeType !== PNG) return null;
  if (!image.base64.trim()) return null;
  return image;
}

function photoPrompt(observation: string): string {
  return [
    "Extract a mechanical-room handover from the typed note and the attached gauge image.",
    "Return only a JSON object with keys equipment_id, reading, and action.",
    "Do not include the image bytes in the JSON.",
    `Note: ${observation}`,
  ].join("\n");
}

function cloudPrompt(payload: Record<string, string>): string {
  const lines = Object.entries(payload).map(([key, value]) => `${key}: ${value}`);
  return [
    "Rewrite this handover as one plain sentence for the morning engineer.",
    "Use only these text fields. There is no image in this request.",
    ...lines,
  ].join("\n");
}

function row(partial: LedgerRow): LedgerRow {
  return partial;
}

function photoFromResponse(source: string | undefined, image: GaugeImage | null): LedgerRow {
  const attached = image !== null;
  if (!attached) {
    const onDevice = source === InferenceSource.ON_DEVICE;
    return row({
      step: "photo",
      requestedMode: InferenceMode.ONLY_ON_DEVICE,
      inferenceSource: source || "unreported",
      cloudModelCalled: false,
      imageAttachedToThisCall: false,
      imageBytesSent: 0,
      headline: onDevice ? HEADLINES.noImageOnDevice : HEADLINES.noImageUnconfirmed,
    });
  }
  if (source === InferenceSource.ON_DEVICE) {
    return row({
      step: "photo",
      requestedMode: InferenceMode.ONLY_ON_DEVICE,
      inferenceSource: source,
      cloudModelCalled: false,
      imageAttachedToThisCall: true,
      imageBytesSent: 0,
      headline: HEADLINES.imageStayed,
    });
  }
  if (source === InferenceSource.IN_CLOUD) {
    return row({
      step: "photo",
      requestedMode: InferenceMode.ONLY_ON_DEVICE,
      inferenceSource: source,
      cloudModelCalled: false,
      imageAttachedToThisCall: true,
      imageBytesSent: base64Bytes(image.base64),
      headline: HEADLINES.imageMayHaveLeft,
    });
  }
  return row({
    step: "photo",
    requestedMode: InferenceMode.ONLY_ON_DEVICE,
    inferenceSource: "unreported",
    cloudModelCalled: false,
    imageAttachedToThisCall: true,
    imageBytesSent: 0,
    headline: HEADLINES.imageUnconfirmed,
  });
}

function textSkipReason(
  input: Pick<HandoverInput, "online" | "appCheckAllowsCloud" | "policy">,
  payloadEmpty: boolean,
): string {
  if (!input.online) return "the browser is offline";
  if (!input.appCheckAllowsCloud) return "App Check did not allow the cloud call";
  if (!input.policy.allowCloudTextPolish) return "Remote Config turned cloud text polish off";
  if (payloadEmpty) return "no allow-listed text fields were extracted";
  return "cloud polish was not requested";
}

function finish(
  ledger: LedgerRow[],
  fields: HandoverFields,
  polishedSentence: string,
  abstained = false,
  abstainReason = "",
  extraction: HandoverResult["extraction"] = "none",
): HandoverResult {
  const imageStayed = imageStayFromLedger(ledger);
  return {
    ledger,
    visibleLedger: visibleLedger(ledger),
    fields,
    polishedSentence,
    csv: handoverCsv(fields, polishedSentence, imageStayed),
    imageStayed,
    abstained,
    abstainReason,
    extraction,
  };
}

/**
 * Cloud half of a handover. There is no image argument, so the caller cannot
 * attach one here. `imagePayload`, when passed, is only a refusal check: if
 * that exact string appears in the text prompt, the cloud model is not called.
 */
export async function polishAllowListedText(
  fields: HandoverFields,
  input: Pick<HandoverInput, "online" | "appCheckAllowsCloud" | "policy">,
  inCloud: HybridCaller,
  imagePayload?: string,
): Promise<{ row: LedgerRow; polishedSentence: string }> {
  const payload = cloudPayload(fields, input.policy.textFieldsAllowedToCloud);
  const payloadEmpty = Object.keys(payload).length === 0;
  const allowCloud =
    input.online && input.appCheckAllowsCloud && input.policy.allowCloudTextPolish && !payloadEmpty;

  if (!allowCloud) {
    return {
      polishedSentence: "",
      row: row({
        step: "text_polish",
        requestedMode: InferenceMode.ONLY_IN_CLOUD,
        inferenceSource: "not_called",
        cloudModelCalled: false,
        imageAttachedToThisCall: false,
        imageBytesSent: 0,
        headline: `${HEADLINES.textStayed} (${textSkipReason(input, payloadEmpty)}).`,
      }),
    };
  }

  const prompt = cloudPrompt(payload);
  if (imagePayload && prompt.includes(imagePayload)) {
    return {
      polishedSentence: "",
      row: row({
        step: "text_polish",
        requestedMode: InferenceMode.ONLY_IN_CLOUD,
        inferenceSource: "not_called",
        cloudModelCalled: false,
        imageAttachedToThisCall: false,
        imageBytesSent: 0,
        headline: HEADLINES.textRefusedImage,
      }),
    };
  }

  try {
    const result = await inCloud.generateContent(prompt);
    const source = result.response.inferenceSource;
    let headline: string = HEADLINES.textUnconfirmed;
    if (source === InferenceSource.IN_CLOUD) headline = HEADLINES.textToCloud;
    else if (source === InferenceSource.ON_DEVICE) headline = HEADLINES.textOnDevice;
    return {
      polishedSentence: result.response.text(),
      row: row({
        step: "text_polish",
        requestedMode: InferenceMode.ONLY_IN_CLOUD,
        inferenceSource: source || "unreported",
        cloudModelCalled: true,
        imageAttachedToThisCall: false,
        imageBytesSent: 0,
        headline,
      }),
    };
  } catch {
    return {
      polishedSentence: "",
      row: row({
        step: "text_polish",
        requestedMode: InferenceMode.ONLY_IN_CLOUD,
        inferenceSource: "error",
        cloudModelCalled: true,
        imageAttachedToThisCall: false,
        imageBytesSent: 0,
        headline: HEADLINES.textFailed,
      }),
    };
  }
}

/**
 * Route one handover. The image is eligible only for the ONLY_ON_DEVICE model.
 * The ONLY_IN_CLOUD model receives allow-listed text fields, or it is not called.
 * initializeDeviceModel is intentionally not called here: the SDK requires a user gesture.
 */
export async function routeHandover(input: HandoverInput, models: HandoverModels): Promise<HandoverResult> {
  const ledger: LedgerRow[] = [];
  let fields: HandoverFields = {
    equipment_id: "",
    reading: "",
    action: "",
    raw_observation: input.observation,
  };
  const image = usableImage(input.image);
  let extraction: HandoverResult["extraction"] = "none";

  if (input.image && !image) {
    ledger.push(
      row({
        step: "photo",
        requestedMode: input.policy.photoMode,
        inferenceSource: "not_called",
        cloudModelCalled: false,
        imageAttachedToThisCall: false,
        imageBytesSent: 0,
        headline: HEADLINES.badImageType,
      }),
    );
  } else if (input.policy.photoMode !== InferenceMode.ONLY_ON_DEVICE) {
    ledger.push(
      row({
        step: "photo",
        requestedMode: input.policy.photoMode,
        inferenceSource: "not_called",
        cloudModelCalled: false,
        imageAttachedToThisCall: false,
        imageBytesSent: 0,
        headline: HEADLINES.policyRefused,
      }),
    );
  } else {
    const parts: ContentPart[] = [photoPrompt(input.observation)];
    if (image) {
      parts.push({ inlineData: { data: image.base64, mimeType: image.mimeType } });
    }
    try {
      const result = await models.onDevice.generateContent(parts);
      fields = parseHandoverFields(result.response.text(), input.observation);
      extraction = "on-device";
      ledger.push(photoFromResponse(result.response.inferenceSource, image));
      if (parseReading(fields.reading) === null) {
        const cleared: HandoverFields = { ...fields, reading: "" };
        const payloadEmpty =
          Object.keys(cloudPayload(cleared, input.policy.textFieldsAllowedToCloud)).length === 0;
        const detail = payloadEmpty
          ? `${HEADLINES.textStayed} (no allow-listed text fields were extracted).`
          : "Allow-listed text was not sent.";
        ledger.push(
          row({
            step: "text_polish",
            requestedMode: InferenceMode.ONLY_IN_CLOUD,
            inferenceSource: "not_called",
            cloudModelCalled: false,
            imageAttachedToThisCall: false,
            imageBytesSent: 0,
            headline: `${HEADLINES.readingUnparsed} ${detail}`,
          }),
        );
        return finish(ledger, cleared, "", true, HEADLINES.readingUnparsed, extraction);
      }
    } catch {
      if (input.ruleFallback) {
        // The photo is not read here and no image goes to any model. Rules read the typed note only.
        fields = extractByRules(input.observation);
        extraction = "rules-fallback";
        ledger.push(
          row({
            step: "photo",
            requestedMode: InferenceMode.ONLY_ON_DEVICE,
            inferenceSource: "not_called",
            cloudModelCalled: false,
            imageAttachedToThisCall: false,
            imageBytesSent: 0,
            headline: HEADLINES.onDeviceUnavailableRules,
          }),
        );
        if (parseReading(fields.reading) === null) {
          const cleared: HandoverFields = { ...fields, reading: "" };
          ledger.push(
            row({
              step: "text_polish",
              requestedMode: InferenceMode.ONLY_IN_CLOUD,
              inferenceSource: "not_called",
              cloudModelCalled: false,
              imageAttachedToThisCall: false,
              imageBytesSent: 0,
              headline: `${HEADLINES.readingUnparsed} Allow-listed text was not sent.`,
            }),
          );
          return finish(ledger, cleared, "", true, HEADLINES.readingUnparsed, extraction);
        }
      } else {
        ledger.push(
          row({
            step: "photo",
            requestedMode: InferenceMode.ONLY_ON_DEVICE,
            inferenceSource: "not_called",
            cloudModelCalled: false,
            imageAttachedToThisCall: false,
            imageBytesSent: 0,
            headline: HEADLINES.onDeviceUnavailable,
          }),
        );
      }
    }
  }

  const polished = await polishAllowListedText(fields, input, models.inCloud, image?.base64);
  ledger.push(polished.row);
  return finish(ledger, fields, polished.polishedSentence, false, "", extraction);
}
