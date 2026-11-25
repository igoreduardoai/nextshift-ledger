import "fake-indexeddb/auto";
import { InferenceSource } from "firebase/ai";
import { describe, expect, it } from "vitest";
import { routeHandover } from "@spike/route-handover";
import type { ContentPart, HandoverResult } from "@spike/types";
import { createMockModels } from "../src/mock-models";
import { defaultPolicy } from "../src/policy";
import {
  buildQueuedHandover,
  createIdbQueue,
  pendingCount,
  syncQueuedText,
  type QueuedHandover,
} from "../src/queue";

const IMAGE = "IMAGEPAYLOAD9f3c2aSYNTHETICGAUGEBYTES";
const TYPED = "AHU-3 supply 52F, setpoint 55";

async function drafted(): Promise<HandoverResult> {
  return routeHandover(
    {
      online: false,
      appCheckAllowsCloud: false,
      policy: defaultPolicy(),
      observation: TYPED,
      image: { mimeType: "image/jpeg", base64: IMAGE },
    },
    createMockModels(),
  );
}

describe("offline queue", () => {
  it("stores the text handover and drops an image payload", async () => {
    const queue = createIdbQueue(indexedDB, `queue-drop-${crypto.randomUUID()}`);
    const queued = buildQueuedHandover(await drafted());
    const tampered = { ...queued, image: { base64: IMAGE }, inlineData: IMAGE } as QueuedHandover;
    await queue.save(tampered);
    const stored = await queue.list();
    const blob = JSON.stringify(stored);
    expect(stored).toHaveLength(1);
    expect(stored[0].fields.equipment_id).toBe("AHU-3");
    expect(stored[0].fields.raw_observation).toBe(TYPED);
    expect(stored[0].status).toBe("pending_text_polish");
    expect(blob).not.toContain(IMAGE);
    expect(blob).not.toContain("inlineData");
    expect(pendingCount(stored)).toBe(1);
  });

  it("syncs allow-listed text when online and does not send the image", async () => {
    const queue = createIdbQueue(indexedDB, `queue-sync-${crypto.randomUUID()}`);
    await queue.save(buildQueuedHandover(await drafted()));
    const calls: string[] = [];
    const inCloud = {
      async generateContent(request: string | ContentPart[]) {
        calls.push(typeof request === "string" ? request : JSON.stringify(request));
        return {
          response: {
            text: () => "AHU-3 supply is 52F; check the setpoint.",
            inferenceSource: InferenceSource.IN_CLOUD,
          },
        };
      },
    };
    const synced = await syncQueuedText(
      queue,
      { online: true, appCheckAllowsCloud: true, policy: defaultPolicy() },
      inCloud,
    );
    expect(calls).toHaveLength(1);
    expect(calls[0]).not.toContain(IMAGE);
    expect(calls[0]).not.toContain("inlineData");
    expect(calls[0]).toContain("equipment_id: AHU-3");
    expect(calls[0]).not.toContain("raw_observation");
    expect(synced[0].status).toBe("synced");
    expect(synced[0].polishedSentence).toContain("AHU-3");
    expect(pendingCount(synced)).toBe(0);
    expect(JSON.stringify(synced)).not.toContain(IMAGE);
  });

  it("leaves the row pending when App Check does not allow the cloud call", async () => {
    const queue = createIdbQueue(indexedDB, `queue-block-${crypto.randomUUID()}`);
    await queue.save(buildQueuedHandover(await drafted()));
    const inCloud = {
      generateContent: async () => {
        throw new Error("cloud should not be called");
      },
    };
    const rows = await syncQueuedText(
      queue,
      { online: true, appCheckAllowsCloud: false, policy: defaultPolicy() },
      inCloud,
    );
    expect(rows[0].status).toBe("pending_text_polish");
    expect(rows[0].polishedSentence).toBe("");
    expect(rows[0].syncHeadline).toContain("App Check did not allow the cloud call");
    expect(pendingCount(rows)).toBe(1);
  });
});
