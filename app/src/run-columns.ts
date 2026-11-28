import { routeHandover } from "@spike/route-handover";
import type { GaugeImage, HandoverModels, HandoverResult, RoutingPolicy } from "@spike/types";
import { attachCloudProof } from "./cloud-proof";
import { columnRouteLine } from "./firebase-ai-adapter";

export interface ColumnView {
  kind: "airplane" | "online";
  result: HandoverResult;
  photoBadge: string;
  textBadge: string;
  proof: string;
  cloudExcerpt: string;
  routeLine: string;
}

export function proofLine(result: HandoverResult, cloudCalls: number, includedImage: boolean): string {
  const bytes = result.ledger.reduce((sum, row) => sum + row.imageBytesSent, 0);
  const imageWord = includedImage ? "yes" : "no";
  return `Image bytes sent to cloud: ${bytes}. Cloud calls: ${cloudCalls}. Cloud request included the image: ${imageWord}.`;
}

export async function runColumn(
  kind: "airplane" | "online",
  args: {
    observation: string;
    image: GaugeImage;
    policy: RoutingPolicy;
    models: HandoverModels;
    appCheckAllowsCloud: boolean;
    mock: boolean;
  },
): Promise<ColumnView> {
  const proof = attachCloudProof(args.models.inCloud, args.image.base64);
  const result = await routeHandover(
    {
      online: kind === "online",
      appCheckAllowsCloud: kind === "online" && args.appCheckAllowsCloud,
      policy: args.policy,
      observation: args.observation,
      image: args.image,
      // If Gemini Nano is unavailable, rules read the typed note (not the photo) so the text step can still run.
      ruleFallback: true,
    },
    { onDevice: args.models.onDevice, inCloud: proof.caller },
  );
  const snap = proof.snapshot();
  const photo = result.ledger.find((row) => row.step === "photo");
  const text = result.ledger.find((row) => row.step === "text_polish");
  const mockNote = args.mock ? " · mock" : "";
  const fallback = result.extraction === "rules-fallback";
  const fallbackNote = fallback ? " · on-device unavailable, using rules fallback" : "";
  const skipReason =
    !text?.cloudModelCalled && text?.headline ? /\(([^)]+)\)\.?$/.exec(text.headline)?.[1] : undefined;
  const textBadge = text?.cloudModelCalled
    ? `Text path: ${text.requestedMode} · source ${text.inferenceSource}${mockNote}`
    : `Text path: not called · requested ${text?.requestedMode ?? "unreported"}${skipReason ? ` · ${skipReason}` : ""}${mockNote}`;
  return {
    kind,
    result,
    photoBadge: `Photo path: ${photo?.requestedMode ?? "unreported"} · source ${photo?.inferenceSource ?? "unreported"}${fallbackNote}${mockNote}`,
    textBadge,
    proof: proofLine(result, snap.calls, snap.includedImage),
    cloudExcerpt: snap.calls === 0 ? "(no cloud call)" : snap.excerpt,
    routeLine: `${columnRouteLine({
      mock: args.mock,
      offline: kind === "airplane",
      photoSource: photo?.inferenceSource,
      textCalled: Boolean(text?.cloudModelCalled),
      textSource: text?.inferenceSource,
    })}${fallback ? " Extraction: rules fallback on the typed note, not the photo." : ""}`,
  };
}
