import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const script = fileURLToPath(new URL("../scripts/write-health.mjs", import.meta.url));

function run(env: NodeJS.ProcessEnv, out: string) {
  return spawnSync(process.execPath, [script, out], {
    encoding: "utf8",
    env,
  });
}

describe("write-health", () => {
  test("writes mock when required Firebase vars are missing", () => {
    const out = join(mkdtempSync(join(tmpdir(), "ns-health-")), "health");
    const result = run({ ...process.env, VITE_FIREBASE_API_KEY: "", VITE_FIREBASE_AUTH_DOMAIN: "", VITE_FIREBASE_PROJECT_ID: "", VITE_FIREBASE_APP_ID: "" }, out);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("mode=mock");
    expect(result.stdout).not.toMatch(/AIza|sk-|BEGIN /);
    expect(JSON.parse(readFileSync(out, "utf8"))).toEqual({
      status: "ok",
      service: "nextshift-ledger",
      mode: "mock",
    });
  });

  test("writes firebase when the four required vars are present", () => {
    const out = join(mkdtempSync(join(tmpdir(), "ns-health-")), "health");
    const result = run(
      {
        ...process.env,
        VITE_FIREBASE_API_KEY: "test-api-key-not-real",
        VITE_FIREBASE_AUTH_DOMAIN: "example.firebaseapp.com",
        VITE_FIREBASE_PROJECT_ID: "example-project",
        VITE_FIREBASE_APP_ID: "1:0:web:test",
      },
      out,
    );
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("mode=firebase");
    expect(result.stdout).not.toContain("test-api-key-not-real");
    expect(JSON.parse(readFileSync(out, "utf8"))).toEqual({
      status: "ok",
      service: "nextshift-ledger",
      mode: "firebase",
    });
  });

  test("treats placeholder values as missing", () => {
    const out = join(mkdtempSync(join(tmpdir(), "ns-health-")), "health");
    const result = run(
      {
        ...process.env,
        VITE_FIREBASE_API_KEY: "your-api-key",
        VITE_FIREBASE_AUTH_DOMAIN: "example.firebaseapp.com",
        VITE_FIREBASE_PROJECT_ID: "example-project",
        VITE_FIREBASE_APP_ID: "1:0:web:test",
      },
      out,
    );
    expect(result.status).toBe(0);
    expect(JSON.parse(readFileSync(out, "utf8")).mode).toBe("mock");
  });
});
