import { describe, expect, it } from "vitest";
import { judgeModeRequested } from "../src/judge-mode";

describe("judgeModeRequested", () => {
  it("is true only for judge=1", () => {
    expect(judgeModeRequested("?judge=1")).toBe(true);
    expect(judgeModeRequested("?judge=1&from=gallery")).toBe(true);
    expect(judgeModeRequested("?judge=0")).toBe(false);
    expect(judgeModeRequested("")).toBe(false);
    expect(judgeModeRequested("?sample=1")).toBe(false);
  });
});
