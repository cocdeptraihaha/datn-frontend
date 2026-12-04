import { describe, expect, it } from "vitest";
import { parseVndAmount } from "./format";

describe("parseVndAmount", () => {
  it("accepts plain digits and grouped thousands", () => {
    expect(parseVndAmount("360000")).toBe(360000);
    expect(parseVndAmount("360.000")).toBe(360000);
    expect(parseVndAmount("1.234.567")).toBe(1234567);
    expect(parseVndAmount("360,000")).toBe(360000);
    expect(parseVndAmount("0")).toBe(0);
  });

  it("rejects negatives instead of coercing them to positive", () => {
    // The old regex stripped '-' and turned "-1" into 1.
    expect(parseVndAmount("-1")).toBeNull();
    expect(parseVndAmount("-360000")).toBeNull();
  });

  it("rejects decimals instead of concatenating them", () => {
    // The old regex turned "360000.50" into 36000050.
    expect(parseVndAmount("360000.50")).toBeNull();
    expect(parseVndAmount("10.5")).toBeNull();
  });

  it("rejects junk instead of returning 0", () => {
    expect(parseVndAmount("abc")).toBeNull();
    expect(parseVndAmount("")).toBeNull();
    expect(parseVndAmount(null)).toBeNull();
    expect(parseVndAmount("1,234.567")).toBeNull();
  });
});
