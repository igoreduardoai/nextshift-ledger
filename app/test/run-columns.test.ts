import { describe, expect, it } from "vitest";
import { TYPED_LINE } from "../src/fixture";
import { createMockModels } from "../src/mock-models";
import { defaultPolicy } from "../src/policy";
import { runColumn } from "../src/run-columns";

const IMAGE = "IMAGEPAYLOAD9f3c2aSYNTHETICGAUGEBYTES";

describe("runColumn", () => {
  it("shows on-device for both columns and sends no image on the online cloud call", async () => {
    const models = createMockModels();
    const shared = {
      observation: TYPED_LINE,
      image: { mimeType: "image/jpeg", base64: IMAGE },
      policy: defaultPolicy(),
      models,
      appCheckAllowsCloud: true,
      mock: true,
    };
    const airplane = await runColumn("airplane", shared);
    const online = await runColumn("online", shared);

    expect(airplane.photoBadge).toContain("only_on_device");
    expect(airplane.photoBadge).toContain("on_device");
    expect(airplane.textBadge).toContain("not called");
    expect(airplane.proof).toContain("Image bytes sent to cloud: 0");
    expect(airplane.proof).toContain("Cloud calls: 0");
    expect(airplane.proof).toContain("Cloud request included the image: no");
    expect(airplane.result.csv).not.toContain(IMAGE);

    expect(online.photoBadge).toContain("only_on_device");
    expect(online.textBadge).toContain("only_in_cloud");
    expect(online.textBadge).toContain("in_cloud");
    expect(online.proof).toContain("Image bytes sent to cloud: 0");
    expect(online.proof).toContain("Cloud calls: 1");
    expect(online.proof).toContain("Cloud request included the image: no");
    expect(online.cloudExcerpt).not.toContain(IMAGE);
    expect(online.cloudExcerpt).not.toContain("inlineData");
    expect(online.cloudExcerpt).toContain("equipment_id: AHU-3");
    expect(online.result.csv).not.toContain(IMAGE);
    expect(online.result.polishedSentence).toContain("AHU-3");
  });

  it("uses the labeled rules fallback when the on-device model is unavailable, and the online cloud rewrite still fires", async () => {
    const mock = createMockModels();
    const models = {
      onDevice: {
        async generateContent(): Promise<never> {
          throw new Error("Chrome built-in AI disabled by policy");
        },
      },
      inCloud: mock.inCloud,
    };
    const shared = {
      observation: TYPED_LINE,
      image: { mimeType: "image/jpeg", base64: IMAGE },
      policy: defaultPolicy(),
      models,
      appCheckAllowsCloud: true,
      mock: false,
    };
    const airplane = await runColumn("airplane", shared);
    const online = await runColumn("online", shared);

    expect(online.result.extraction).toBe("rules-fallback");
    expect(online.photoBadge).toContain("on-device unavailable, using rules fallback");
    expect(online.routeLine).toContain("Extraction: rules fallback on the typed note, not the photo.");
    expect(online.textBadge).toContain("only_in_cloud");
    expect(online.proof).toContain("Image bytes sent to cloud: 0");
    expect(online.proof).toContain("Cloud calls: 1");
    expect(online.proof).toContain("Cloud request included the image: no");
    expect(online.cloudExcerpt).toContain("equipment_id: AHU-3");
    expect(online.cloudExcerpt).toContain("reading: 52F");
    expect(online.cloudExcerpt).not.toContain(IMAGE);
    expect(online.result.csv).toContain("AHU-3,52F,check setpoint 55");
    expect(online.result.polishedSentence).toContain("AHU-3");
    expect(online.result.csv).not.toContain(IMAGE);

    expect(airplane.proof).toContain("Cloud calls: 0");
    expect(airplane.result.extraction).toBe("rules-fallback");
    expect(airplane.textBadge).toContain("the browser is offline");
  });

  it("explains in the text badge why the online text step was not called", async () => {
    const models = createMockModels();
    const online = await runColumn("online", {
      observation: TYPED_LINE,
      image: { mimeType: "image/jpeg", base64: IMAGE },
      policy: defaultPolicy(),
      models,
      appCheckAllowsCloud: false,
      mock: false,
    });
    expect(online.textBadge).toContain("App Check did not allow the cloud call");
    expect(online.proof).toContain("Cloud calls: 0");
  });
});
