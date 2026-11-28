import type { HybridCaller } from "@spike/types";

export interface CloudSnapshot {
  calls: number;
  includedImage: boolean;
  excerpt: string;
}

export interface CloudProof {
  caller: HybridCaller;
  snapshot(): CloudSnapshot;
}

/** Watches the cloud model. The request is forwarded unchanged. */
export function attachCloudProof(model: HybridCaller, imageBase64: string): CloudProof {
  let calls = 0;
  let includedImage = false;
  let excerpt = "";
  return {
    caller: {
      generateContent(request) {
        calls += 1;
        const blob = typeof request === "string" ? request : JSON.stringify(request);
        if ((imageBase64.length > 0 && blob.includes(imageBase64)) || blob.includes("inlineData")) {
          includedImage = true;
        }
        excerpt = blob.slice(0, 400);
        return model.generateContent(request);
      },
    },
    snapshot() {
      return { calls, includedImage, excerpt };
    },
  };
}
