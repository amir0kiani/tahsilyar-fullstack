import { describe, expect, it } from "vitest";
import { totalTokenUsage } from "./creditWallet";

describe("token-based AI quota", () => {
  it("charges one quota unit per input and output token", () => {
    expect(totalTokenUsage(100, 20)).toBe(120);
  });

  it("supports input-only and output-only usage", () => {
    expect(totalTokenUsage(250, 0)).toBe(250);
    expect(totalTokenUsage(0, 100)).toBe(100);
  });

  it("rejects negative, fractional, and unsafe token counts", () => {
    expect(() => totalTokenUsage(-1, 0)).toThrow();
    expect(() => totalTokenUsage(1.5, 0)).toThrow();
    expect(() => totalTokenUsage(Number.MAX_SAFE_INTEGER, 1)).toThrow();
  });
});
