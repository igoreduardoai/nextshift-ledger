import { InferenceMode, InferenceSource } from "firebase/ai";
import { polishAllowListedText, routeHandover } from "@spike/route-handover";
import type { ContentPart, HandoverFields, HandoverResult, RoutingPolicy } from "@spike/types";
import { buildQueuedHandover } from "./queue";

export type RouteName = "on_device" | "cloud" | "offline_queue" | "abstain";

export interface EvalFixture {
  id: string;
  observation: string;
  roomToken: string;
  image: {
    mimeType: string;
    base64: string;
    fileName: string;
    imageToken: string;
    metadata: Record<string, string>;
  };
  online: boolean;
  appCheckAllowsCloud: boolean;
  allowCloudTextPolish: boolean;
  onDevice: {
    outcome: "text" | "throw";
    text?: string;
  };
  expected: {
    route: RouteName;
    cloudCalled: boolean;
    abstain: boolean;
    ledgerIncludes: string;
    fields: Pick<HandoverFields, "equipment_id" | "reading" | "action">;
    mustNotRead?: string[];
  };
}

const ALLOW = ["equipment_id", "reading", "action"];

function requestText(request: string | ContentPart[]): string {
  return typeof request === "string" ? request : JSON.stringify(request);
}

function policyFor(fixture: EvalFixture): RoutingPolicy {
  return {
    photoMode: InferenceMode.ONLY_ON_DEVICE,
    allowCloudTextPolish: fixture.allowCloudTextPolish,
    textFieldsAllowedToCloud: ALLOW,
  };
}

function imageSecrets(fixture: EvalFixture): string[] {
  return [
    fixture.image.base64,
    fixture.image.fileName,
    fixture.image.imageToken,
    fixture.image.mimeType,
    ...Object.values(fixture.image.metadata),
  ];
}

function classify(result: HandoverResult, cloudCalled: boolean, online: boolean): RouteName {
  if (result.abstained) return "abstain";
  if (cloudCalled) return "cloud";
  if (!online) return "offline_queue";
  return "on_device";
}

function cloudProblems(prompt: string, fields: HandoverFields, fixture: EvalFixture): string[] {
  const problems: string[] = [];
  for (const secret of imageSecrets(fixture)) {
    if (secret && prompt.includes(secret)) problems.push(`cloud payload contains ${secret}`);
  }
  if (prompt.includes(fixture.roomToken)) problems.push("cloud payload contains the room token");
  if (prompt.includes("inlineData")) problems.push("cloud payload contains inlineData");
  if (prompt.includes("raw_observation")) problems.push("cloud payload contains raw_observation");
  if (fixture.observation && prompt.includes(fixture.observation)) {
    problems.push("cloud payload contains the full typed note");
  }
  for (const key of ALLOW) {
    const value = fields[key as keyof HandoverFields];
    if (value) {
      if (!prompt.includes(`${key}: ${value}`)) problems.push(`cloud payload is missing ${key}`);
    } else if (prompt.includes(`${key}:`)) {
      problems.push(`cloud payload includes empty ${key}`);
    }
  }
  return problems;
}

export async function evaluateFixture(fixture: EvalFixture): Promise<string[]> {
  const problems: string[] = [];
  const policy = policyFor(fixture);
  const cloudRequests: string[] = [];
  const onDeviceRequests: string[] = [];
  const result = await routeHandover(
    {
      online: fixture.online,
      appCheckAllowsCloud: fixture.appCheckAllowsCloud,
      policy,
      observation: fixture.observation,
      image: { mimeType: fixture.image.mimeType, base64: fixture.image.base64 },
    },
    {
      onDevice: {
        async generateContent(request) {
          onDeviceRequests.push(requestText(request));
          if (fixture.onDevice.outcome === "throw") throw new Error("on-device model unavailable");
          return {
            response: {
              text: () => fixture.onDevice.text ?? "",
              inferenceSource: InferenceSource.ON_DEVICE,
            },
          };
        },
      },
      inCloud: {
        async generateContent(request) {
          cloudRequests.push(requestText(request));
          return {
            response: {
              text: () => "Polished handover.",
              inferenceSource: InferenceSource.IN_CLOUD,
            },
          };
        },
      },
    },
  );

  const cloudCalled = cloudRequests.length > 0;
  if (cloudCalled !== fixture.expected.cloudCalled) {
    problems.push(`cloudCalled ${cloudCalled}, expected ${fixture.expected.cloudCalled}`);
  }
  if (cloudRequests.length > 1) problems.push(`cloud model called ${cloudRequests.length} times`);
  if (result.abstained !== fixture.expected.abstain) {
    problems.push(`abstained ${result.abstained}, expected ${fixture.expected.abstain}`);
  }
  const route = classify(result, cloudCalled, fixture.online);
  if (route !== fixture.expected.route) problems.push(`route ${route}, expected ${fixture.expected.route}`);
  if (!result.visibleLedger.includes(fixture.expected.ledgerIncludes)) {
    problems.push(`ledger missing ${fixture.expected.ledgerIncludes}`);
  }
  if (result.imageStayed !== "yes") problems.push(`imageStayed ${result.imageStayed}`);
  if (result.fields.raw_observation !== fixture.observation) problems.push("typed note was not kept");
  for (const key of ["equipment_id", "reading", "action"] as const) {
    if (result.fields[key] !== fixture.expected.fields[key]) {
      problems.push(`${key} is ${JSON.stringify(result.fields[key])}`);
    }
  }
  for (const banned of fixture.expected.mustNotRead ?? []) {
    if (result.fields.reading.includes(banned)) problems.push(`reading contains guessed ${banned}`);
  }
  if (fixture.expected.abstain) {
    if (!result.abstainReason.includes("No value was guessed.")) problems.push("abstain reason is missing");
    if (result.polishedSentence !== "") problems.push("abstain still produced a polished sentence");
  }
  if (fixture.expected.cloudCalled && result.polishedSentence !== "Polished handover.") {
    problems.push("cloud route did not keep the cloud sentence");
  }
  if (!fixture.expected.cloudCalled && result.polishedSentence !== "") {
    problems.push("a sentence was produced without a cloud call");
  }

  if (onDeviceRequests.length !== 1) problems.push(`on-device calls ${onDeviceRequests.length}`);
  else if (!onDeviceRequests[0].includes(fixture.image.base64)) {
    problems.push("on-device call did not receive the image");
  }

  for (const prompt of cloudRequests) problems.push(...cloudProblems(prompt, result.fields, fixture));

  const queued = buildQueuedHandover(result, new Date("2026-11-16T16:00:00.000Z"));
  const queuedBlob = JSON.stringify(queued);
  for (const secret of imageSecrets(fixture)) {
    if (secret && queuedBlob.includes(secret)) problems.push(`queue contains ${secret}`);
  }
  if (queuedBlob.includes("inlineData")) problems.push("queue contains inlineData");

  if (fixture.expected.route === "offline_queue") {
    const syncCalls: string[] = [];
    await polishAllowListedText(
      queued.fields,
      { online: true, appCheckAllowsCloud: true, policy },
      {
        async generateContent(request) {
          syncCalls.push(requestText(request));
          return {
            response: {
              text: () => "Queued polish.",
              inferenceSource: InferenceSource.IN_CLOUD,
            },
          };
        },
      },
      fixture.image.base64,
    );
    if (syncCalls.length !== 1) problems.push(`offline sync calls ${syncCalls.length}`);
    else problems.push(...cloudProblems(syncCalls[0], queued.fields, fixture));
    if (queued.status !== "pending_text_polish") problems.push(`queue status ${queued.status}`);
  }

  return problems;
}
