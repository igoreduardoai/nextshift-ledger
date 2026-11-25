import { InferenceMode } from "firebase/ai";
import type { RoutingPolicy } from "@spike/types";

/** Local stand-in for Remote Config. This build does not fetch Remote Config. */
export function defaultPolicy(): RoutingPolicy {
  return {
    photoMode: InferenceMode.ONLY_ON_DEVICE,
    allowCloudTextPolish: true,
    textFieldsAllowedToCloud: ["equipment_id", "reading", "action"],
  };
}
