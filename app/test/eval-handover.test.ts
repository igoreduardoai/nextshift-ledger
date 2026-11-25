import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { evaluateFixture, type EvalFixture } from "../src/evaluate-fixture";

const evalRoot = fileURLToPath(new URL("../../eval/", import.meta.url));

function jsonFiles(dir: string): string[] {
  return readdirSync(path.join(evalRoot, dir))
    .filter((name) => name.endsWith(".json"))
    .sort()
    .map((name) => path.posix.join(dir, name));
}

function checksumLines(): Array<{ hex: string; rel: string }> {
  const text = readFileSync(path.join(evalRoot, "SHA256SUMS"), "utf8");
  return text
    .split("\n")
    .filter((line) => line.trim().length > 0)
    .map((line) => {
      const match = /^([a-f0-9]{64})  (.+)$/.exec(line);
      if (!match) throw new Error(`bad SHA256SUMS line: ${line}`);
      return { hex: match[1], rel: match[2] };
    });
}

function load(rel: string): EvalFixture {
  return JSON.parse(readFileSync(path.join(evalRoot, rel), "utf8")) as EvalFixture;
}

async function runDir(dir: string): Promise<{ passed: number; total: number; failures: Array<{ id: string; problems: string[] }> }> {
  const files = jsonFiles(dir);
  const failures: Array<{ id: string; problems: string[] }> = [];
  for (const rel of files) {
    const fixture = load(rel);
    const problems = await evaluateFixture(fixture);
    if (problems.length > 0) failures.push({ id: fixture.id, problems });
  }
  return { passed: files.length - failures.length, total: files.length, failures };
}

describe("handover evaluation sets", () => {
  it("freezes dev and holdout bytes in SHA256SUMS", () => {
    const lines = checksumLines();
    const onDisk = [...jsonFiles("dev"), ...jsonFiles("holdout")];
    expect(onDisk.length).toBe(lines.length);
    expect(jsonFiles("dev").length).toBeGreaterThanOrEqual(20);
    expect(jsonFiles("holdout").length).toBeGreaterThanOrEqual(8);
    for (const line of lines) {
      const digest = createHash("sha256").update(readFileSync(path.join(evalRoot, line.rel))).digest("hex");
      expect(digest, line.rel).toBe(line.hex);
    }
    expect(lines.map((line) => line.rel).sort()).toEqual(onDisk);
  });

  it("does not special-case a fixture id in the evaluator", () => {
    const source = readFileSync(fileURLToPath(new URL("../src/evaluate-fixture.ts", import.meta.url)), "utf8");
    expect(source).not.toMatch(/dev-\d|holdout-\d/);
  });

  it("dev set", async () => {
    const result = await runDir("dev");
    console.log(`DEV ${result.passed}/${result.total}`);
    expect(result.failures).toEqual([]);
  });

  it("holdout set", async () => {
    const result = await runDir("holdout");
    console.log(`HOLDOUT ${result.passed}/${result.total}`);
    expect(result.failures).toEqual([]);
  });
});
