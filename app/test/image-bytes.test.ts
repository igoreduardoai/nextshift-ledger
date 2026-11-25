import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { base64Bytes } from "@spike/ledger";
import { routeHandover } from "@spike/route-handover";
import type { ContentPart } from "@spike/types";
import { createMockModels } from "../src/mock-models";
import { defaultPolicy } from "../src/policy";

describe("image byte comparison", () => {
  it("counts 0 image bytes on the on-device route and the JPEG size for a cloud attachment that is not sent", async () => {
    const file = readFileSync(new URL("../public/synthetic-gauge.jpg", import.meta.url));
    const base64 = file.toString("base64");
    expect(base64Bytes(base64)).toBe(file.length);

    const cloudRequests: Array<string | ContentPart[]> = [];
    const models = createMockModels();
    const inCloud = models.inCloud.generateContent.bind(models.inCloud);
    models.inCloud.generateContent = async (request) => {
      cloudRequests.push(request);
      return inCloud(request);
    };

    const result = await routeHandover(
      {
        online: true,
        appCheckAllowsCloud: true,
        policy: defaultPolicy(),
        observation: "AHU-3 supply 52F, setpoint 55",
        image: { mimeType: "image/jpeg", base64 },
      },
      models,
    );

    const withOnDevice = result.ledger.reduce((sum, row) => sum + row.imageBytesSent, 0);
    const withoutCloudAllowed = file.length;
    const cloudBlob = cloudRequests.map((request) => (typeof request === "string" ? request : JSON.stringify(request))).join("\n");

    expect(withOnDevice).toBe(0);
    expect(withoutCloudAllowed).toBe(22147);
    expect(withOnDevice).not.toBe(withoutCloudAllowed);
    expect(cloudBlob).not.toContain(base64);
    expect(cloudBlob).not.toContain("inlineData");
    expect(result.ledger.every((row) => row.imageBytesSent === 0)).toBe(true);
  });
});
