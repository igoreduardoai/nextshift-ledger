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
});
