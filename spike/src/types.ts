export interface GaugeImage {
  mimeType: string;
  base64: string;
}

/** Values a later Remote Config fetch would supply. The spike takes them as input. */
export interface RoutingPolicy {
  photoMode: string;
  allowCloudTextPolish: boolean;
  textFieldsAllowedToCloud: string[];
}

export interface HandoverInput {
  online: boolean;
  /** True only when Firebase App Check has accepted this client for a cloud call. */
  appCheckAllowsCloud: boolean;
  policy: RoutingPolicy;
  observation: string;
  image: GaugeImage | null;
}

export interface InlineImagePart {
  inlineData: {
    data: string;
    mimeType: string;
  };
}

export type ContentPart = string | InlineImagePart;

export interface GenerateResult {
  response: {
    text: () => string;
    inferenceSource?: string;
  };
}

/** The slice of GenerativeModel this spike calls. Tests substitute a fake. */
export interface HybridCaller {
  generateContent(request: string | ContentPart[]): Promise<GenerateResult>;
}

export interface HandoverModels {
  onDevice: HybridCaller;
  inCloud: HybridCaller;
}

export interface HandoverFields {
  equipment_id: string;
  reading: string;
  action: string;
  raw_observation: string;
}

export interface LedgerRow {
  step: "photo" | "text_polish";
  requestedMode: string;
  /** SDK InferenceSource value, or not_called, error, or unreported. */
  inferenceSource: string;
  cloudModelCalled: boolean;
  imageAttachedToThisCall: boolean;
  /** Bytes included in a call the SDK reported as in-cloud. Zero when the image stayed or was never sent. */
  imageBytesSent: number;
  headline: string;
}

export interface HandoverResult {
  ledger: LedgerRow[];
  /** Headlines in order, one per line, for the on-screen ledger. */
  visibleLedger: string;
  fields: HandoverFields;
  polishedSentence: string;
  csv: string;
  imageStayed: "yes" | "no" | "unconfirmed";
  /** True when the on-device text had no parseable reading. The reading was not guessed. */
  abstained: boolean;
  abstainReason: string;
}
