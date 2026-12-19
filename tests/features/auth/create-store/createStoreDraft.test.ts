import { describe, expect, it } from "vitest";
import { sameDraft, slugifyStoreName } from "@/features/auth/create-store/createStoreDraft";

describe("createStoreDraft", () => {
  it("slugifies Vietnamese store names into DNS-safe labels", () => {
    expect(slugifyStoreName("Giày Nam Cao Cấp!")).toBe("giay-nam-cao-cap");
    expect(slugifyStoreName("  Cửa hàng -- số 1  ")).toBe("cua-hang-so-1");
    expect(slugifyStoreName("---")).toBe("");
  });

  it("compares drafts independent of object key order and undefined fields", () => {
    expect(sameDraft({ a: 1, b: [2, { c: 3 }] }, { b: [2, { c: 3 }], a: 1 })).toBe(true);
    expect(sameDraft({ a: 1, b: undefined }, { a: 1 })).toBe(true);
    expect(sameDraft({ a: 1 }, { a: 2 })).toBe(false);
    expect(sameDraft([1, 2], [2, 1])).toBe(false);
  });
});
