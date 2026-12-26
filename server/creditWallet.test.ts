import { describe, expect, it } from "vitest";
import { weightedCredits } from "./creditWallet";

describe("weighted AI credits", () => {
  it("weights each output token five times more than input", () => {
    expect(weightedCredits(100, 20)).toBe(200);
  });

  it("supports input-only and output-only usage", () => {
    expect(weightedCredits(250, 0)).toBe(250);
    expect(weightedCredits(0, 100)).toBe(500);
  });

  it("rejects negative, fractional, and unsafe token counts", () => {
    expect(() => weightedCredits(-1, 0)).toThrow();
    expect(() => weightedCredits(1.5, 0)).toThrow();
    expect(() => weightedCredits(Number.MAX_SAFE_INTEGER, 1)).toThrow();
  });
});
