import { InferenceMode, InferenceSource } from "firebase/ai";
import { describe, expect, it, vi } from "vitest";
import { HEADLINES } from "../src/constants";
import { routeHandover } from "../src/route-handover";
import type { ContentPart, GenerateResult, HandoverInput, HandoverModels } from "../src/types";

const IMAGE_B64 = Buffer.from("synthetic-image").toString("base64");

function response(text: string, inferenceSource?: string): GenerateResult {
  return { response: { text: () => text, inferenceSource } };
}

const EXTRACTED = '{"equipment_id":"AHU-3","reading":"52F","action":"check setpoint"}';

function models(options?: {
  onDeviceText?: string;
  onDeviceSource?: string;
  omitOnDeviceSource?: boolean;
  throwOnDevice?: boolean;
  throwCloud?: boolean;
  cloudSource?: string;
  omitCloudSource?: boolean;
}) {
  const onDevice = vi.fn(async (_request: string | ContentPart[]): Promise<GenerateResult> => {
    if (options?.throwOnDevice) throw new Error("nano unavailable");
    return response(
      options?.onDeviceText ?? EXTRACTED,
      options?.omitOnDeviceSource ? undefined : options?.onDeviceSource ?? InferenceSource.ON_DEVICE,
    );
  });
  const inCloud = vi.fn(async (_request: string | ContentPart[]): Promise<GenerateResult> => {
    if (options?.throwCloud) throw new Error("cloud down");
    return response(
      "AHU-3 supply is 52F; check the setpoint.",
      options?.omitCloudSource ? undefined : options?.cloudSource ?? InferenceSource.IN_CLOUD,
    );
  });
  const callers: HandoverModels = {
    onDevice: { generateContent: onDevice },
    inCloud: { generateContent: inCloud },
  };
  return { callers, onDevice, inCloud };
}

function input(overrides: Partial<HandoverInput> = {}): HandoverInput {
  return {
    online: false,
    appCheckAllowsCloud: false,
    policy: {
      photoMode: InferenceMode.ONLY_ON_DEVICE,
      allowCloudTextPolish: true,
      textFieldsAllowedToCloud: ["equipment_id", "reading", "action"],
    },
    observation: "AHU-3 supply 52F, setpoint 55",
    image: { mimeType: "image/jpeg", base64: IMAGE_B64 },
    ...overrides,
  };
}

function cloudText(request: string | ContentPart[]): string {
  return typeof request === "string" ? request : JSON.stringify(request);
}

describe("routeHandover", () => {
  it("keeps the image on device in airplane mode and does not call the cloud model", async () => {
    const { callers, onDevice, inCloud } = models();
    const result = await routeHandover(input(), callers);

    expect(onDevice).toHaveBeenCalledOnce();
    expect(inCloud).not.toHaveBeenCalled();
    const parts = onDevice.mock.calls[0][0];
    expect(parts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ inlineData: { data: IMAGE_B64, mimeType: "image/jpeg" } }),
      ]),
    );
    expect(result.imageStayed).toBe("yes");
    expect(result.abstained).toBe(false);
    expect(result.visibleLedger).toContain(HEADLINES.imageStayed);
    expect(result.visibleLedger).toContain("the browser is offline");
    expect(result.ledger[0].imageBytesSent).toBe(0);
    expect(result.csv).toContain("AHU-3");
    expect(result.csv).toContain("image_stayed");
    expect(result.csv).toContain(",yes");
    expect(result.csv).not.toContain(IMAGE_B64);
    expect(result.fields.raw_observation).toBe("AHU-3 supply 52F, setpoint 55");
  });

  it("sends only allow-listed text when online and still records that the image stayed", async () => {
    const { callers, onDevice, inCloud } = models();
    const result = await routeHandover(
      input({ online: true, appCheckAllowsCloud: true }),
      callers,
    );

    expect(onDevice).toHaveBeenCalledOnce();
    expect(inCloud).toHaveBeenCalledOnce();
    const cloudRequest = cloudText(inCloud.mock.calls[0][0]);
    expect(cloudRequest).not.toContain(IMAGE_B64);
    expect(cloudRequest).toContain("equipment_id: AHU-3");
    expect(cloudRequest).toContain("reading: 52F");
    expect(cloudRequest).not.toContain("inlineData");
    expect(result.imageStayed).toBe("yes");
    expect(result.visibleLedger).toContain(HEADLINES.imageStayed);
    expect(result.visibleLedger).toContain(HEADLINES.textToCloud);
    expect(result.polishedSentence).toContain("AHU-3");
    expect(result.ledger.every((row) => row.imageBytesSent === 0)).toBe(true);
    expect(result.csv).not.toContain(IMAGE_B64);
  });

  it("does not fall back to the cloud when the on-device model throws", async () => {
    const { callers, inCloud } = models({ throwOnDevice: true });
    const result = await routeHandover(
      input({ online: true, appCheckAllowsCloud: true }),
      callers,
    );

    expect(inCloud).not.toHaveBeenCalled();
    expect(result.imageStayed).toBe("yes");
    expect(result.visibleLedger).toContain(HEADLINES.onDeviceUnavailable);
    expect(result.csv).toContain("AHU-3 supply 52F, setpoint 55");
    expect(result.csv).not.toContain(IMAGE_B64);
  });

  describe("rules fallback when the on-device model is unavailable", () => {
    it("reads the typed note by rules, labels it, and still fires the cloud rewrite with text only", async () => {
      const { callers, inCloud } = models({ throwOnDevice: true });
      const result = await routeHandover(
        input({ online: true, appCheckAllowsCloud: true, ruleFallback: true }),
        callers,
      );

      expect(result.extraction).toBe("rules-fallback");
      expect(result.fields.equipment_id).toBe("AHU-3");
      expect(result.fields.reading).toBe("52F");
      expect(result.fields.action).toBe("check setpoint 55");
      expect(inCloud).toHaveBeenCalledTimes(1);
      const cloudRequest = cloudText(inCloud.mock.calls[0][0]);
      expect(cloudRequest).toContain("equipment_id: AHU-3");
      expect(cloudRequest).toContain("reading: 52F");
      expect(cloudRequest).not.toContain("inlineData");
      expect(cloudRequest).not.toContain(IMAGE_B64);
      expect(result.visibleLedger).toContain(HEADLINES.onDeviceUnavailableRules);
      expect(result.visibleLedger).toContain(HEADLINES.textToCloud);
      expect(result.polishedSentence).toContain("AHU-3");
      expect(result.imageStayed).toBe("yes");
      expect(result.ledger.every((row) => row.imageBytesSent === 0)).toBe(true);
      expect(result.csv).toContain("AHU-3,52F,check setpoint 55");
      expect(result.csv).not.toContain(IMAGE_B64);
    });

    it("keeps the offline column queued: rules fill the fields, no cloud call", async () => {
      const { callers, inCloud } = models({ throwOnDevice: true });
      const result = await routeHandover(input({ online: false, ruleFallback: true }), callers);

      expect(inCloud).not.toHaveBeenCalled();
      expect(result.extraction).toBe("rules-fallback");
      expect(result.fields.reading).toBe("52F");
      expect(result.visibleLedger).toContain("the browser is offline");
    });

    it("abstains when the typed note has no number and unit, and does not call the cloud", async () => {
      const { callers, inCloud } = models({ throwOnDevice: true });
      const result = await routeHandover(
        input({
          online: true,
          appCheckAllowsCloud: true,
          ruleFallback: true,
          observation: "CHWP-1 handover. Leave the suction valve as found.",
        }),
        callers,
      );

      expect(inCloud).not.toHaveBeenCalled();
      expect(result.abstained).toBe(true);
      expect(result.fields.reading).toBe("");
      expect(result.abstainReason).toBe(HEADLINES.readingUnparsed);
    });

    it("does not use the rules path when the on-device model works", async () => {
      const { callers } = models();
      const result = await routeHandover(
        input({ online: true, appCheckAllowsCloud: true, ruleFallback: true }),
        callers,
      );
      expect(result.extraction).toBe("on-device");
      expect(result.visibleLedger).not.toContain(HEADLINES.onDeviceUnavailableRules);
    });
  });

  it("does not call the cloud model when App Check has not allowed it", async () => {
    const { callers, inCloud } = models();
    const result = await routeHandover(
      input({ online: true, appCheckAllowsCloud: false }),
      callers,
    );

    expect(inCloud).not.toHaveBeenCalled();
    expect(result.visibleLedger).toContain("App Check did not allow the cloud call");
    expect(result.imageStayed).toBe("yes");
  });

  it("does not call the cloud model when Remote Config disables text polish", async () => {
    const { callers, inCloud } = models();
    const result = await routeHandover(
      input({
        online: true,
        appCheckAllowsCloud: true,
        policy: {
          photoMode: InferenceMode.ONLY_ON_DEVICE,
          allowCloudTextPolish: false,
          textFieldsAllowedToCloud: ["equipment_id", "reading", "action"],
        },
      }),
      callers,
    );

    expect(inCloud).not.toHaveBeenCalled();
    expect(result.visibleLedger).toContain("Remote Config turned cloud text polish off");
  });

  it("refuses a photo policy that is not only-on-device and calls neither model", async () => {
    const { callers, onDevice, inCloud } = models();
    const result = await routeHandover(
      input({
        online: true,
        appCheckAllowsCloud: true,
        policy: {
          photoMode: InferenceMode.PREFER_IN_CLOUD,
          allowCloudTextPolish: true,
          textFieldsAllowedToCloud: ["equipment_id", "reading", "action"],
        },
      }),
      callers,
    );

    expect(onDevice).not.toHaveBeenCalled();
    expect(inCloud).not.toHaveBeenCalled();
    expect(result.visibleLedger).toContain(HEADLINES.policyRefused);
    expect(result.imageStayed).toBe("yes");
    expect(result.csv).not.toContain(IMAGE_B64);
  });

  it("does not claim the image stayed when the photo step reports in-cloud inference", async () => {
    const { callers, inCloud } = models({ onDeviceSource: InferenceSource.IN_CLOUD });
    const result = await routeHandover(input(), callers);

    expect(inCloud).not.toHaveBeenCalled();
    expect(result.imageStayed).toBe("no");
    expect(result.visibleLedger).toContain(HEADLINES.imageMayHaveLeft);
    expect(result.visibleLedger).not.toContain(HEADLINES.imageStayed);
    expect(result.ledger[0].imageBytesSent).toBe(Buffer.from("synthetic-image").length);
  });

  it("marks device execution unconfirmed when the SDK omits inferenceSource", async () => {
    const { callers, inCloud } = models({ omitOnDeviceSource: true });
    const result = await routeHandover(
      input({ online: true, appCheckAllowsCloud: true }),
      callers,
    );

    expect(result.imageStayed).toBe("unconfirmed");
    expect(result.visibleLedger).toContain(HEADLINES.imageUnconfirmed);
    expect(inCloud).toHaveBeenCalledOnce();
    expect(cloudText(inCloud.mock.calls[0][0])).not.toContain(IMAGE_B64);
  });

  it("does not send a non JPEG or PNG image to either model", async () => {
    const { callers, onDevice, inCloud } = models();
    const result = await routeHandover(
      input({ image: { mimeType: "image/gif", base64: IMAGE_B64 } }),
      callers,
    );

    expect(onDevice).not.toHaveBeenCalled();
    expect(inCloud).not.toHaveBeenCalled();
    expect(result.visibleLedger).toContain(HEADLINES.badImageType);
    expect(result.imageStayed).toBe("yes");
  });

  it("keeps the typed note when the on-device text is not JSON and skips the cloud", async () => {
    const { callers, inCloud } = models({ onDeviceText: "not json" });
    const result = await routeHandover(
      input({ online: true, appCheckAllowsCloud: true }),
      callers,
    );

    expect(inCloud).not.toHaveBeenCalled();
    expect(result.abstained).toBe(true);
    expect(result.abstainReason).toBe(HEADLINES.readingUnparsed);
    expect(result.fields.equipment_id).toBe("");
    expect(result.fields.reading).toBe("");
    expect(result.fields.raw_observation).toBe("AHU-3 supply 52F, setpoint 55");
    expect(result.visibleLedger).toContain(HEADLINES.readingUnparsed);
    expect(result.visibleLedger).toContain("no allow-listed text fields were extracted");
    expect(result.csv).toContain("AHU-3 supply 52F, setpoint 55");
  });

  it("abstains on an unparseable reading and does not send the other text fields", async () => {
    const { callers, inCloud } = models({
      onDeviceText: '{"equipment_id":"CHWP-2","reading":"about 100 psi","action":"leave it"}',
    });
    const result = await routeHandover(
      input({
        online: true,
        appCheckAllowsCloud: true,
        observation: "CHWP-2 discharge 86 psi",
      }),
      callers,
    );

    expect(inCloud).not.toHaveBeenCalled();
    expect(result.abstained).toBe(true);
    expect(result.fields.equipment_id).toBe("CHWP-2");
    expect(result.fields.reading).toBe("");
    expect(result.fields.action).toBe("leave it");
    expect(result.polishedSentence).toBe("");
    expect(result.visibleLedger).toContain(HEADLINES.readingUnparsed);
    expect(result.visibleLedger).toContain("Allow-listed text was not sent.");
    expect(result.csv).toContain("CHWP-2 discharge 86 psi");
    expect(result.csv).not.toContain("100 psi");
    expect(result.csv.split("\n")[1]?.startsWith("CHWP-2,,leave it,")).toBe(true);
  });

  it("does not retry with the image when the cloud text polish throws", async () => {
    const { callers, inCloud } = models({ throwCloud: true });
    const result = await routeHandover(
      input({ online: true, appCheckAllowsCloud: true }),
      callers,
    );

    expect(inCloud).toHaveBeenCalledOnce();
    expect(cloudText(inCloud.mock.calls[0][0])).not.toContain(IMAGE_B64);
    expect(result.visibleLedger).toContain(HEADLINES.textFailed);
    expect(result.imageStayed).toBe("yes");
    expect(result.polishedSentence).toBe("");
  });

  it("accepts a PNG on the on-device step the same way as a JPEG", async () => {
    const { callers, onDevice, inCloud } = models();
    const result = await routeHandover(
      input({ image: { mimeType: "image/png", base64: IMAGE_B64 } }),
      callers,
    );

    expect(onDevice).toHaveBeenCalledOnce();
    expect(inCloud).not.toHaveBeenCalled();
    const parts = onDevice.mock.calls[0][0];
    const png = Array.isArray(parts) && parts.some(
      (part) => typeof part !== "string" && part.inlineData.mimeType === "image/png",
    );
    expect(png).toBe(true);
    expect(result.imageStayed).toBe("yes");
  });
});
