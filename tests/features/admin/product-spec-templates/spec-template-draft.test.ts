import { describe, expect, it } from "vitest";
import {
  makeDraftKey,
  normalizeKey,
  normalizeText,
  parseDraft,
} from "@/features/admin/product-spec-templates/spec-template-draft";

describe("spec template draft parsing", () => {
  it("trims the name and keeps unique keys in order", () => {
    const result = parseDraft("  Thông số điện thoại  ", [
      makeDraftKey("  Dung lượng pin "),
      makeDraftKey(""),
      makeDraftKey("Màn hình"),
    ]);

    expect(result).toEqual({
      ok: true,
      name: "Thông số điện thoại",
      fields: ["Dung lượng pin", "Màn hình"],
    });
  });

  it("rejects blank names, empty key lists and duplicate keys", () => {
    expect(parseDraft("   ", [makeDraftKey("Pin")])).toEqual({
      ok: false,
      error: "Vui lòng nhập tên mẫu thông số.",
    });
    expect(parseDraft("Mẫu", [makeDraftKey("  ")])).toEqual({
      ok: false,
      error: "Cần ít nhất 1 khóa thông số.",
    });
    expect(parseDraft("Mẫu", [makeDraftKey("Pin"), makeDraftKey("pin")])).toEqual({
      ok: false,
      error: 'Khóa "pin" bị trùng với khóa khác.',
    });
  });

  it("normalizes text and keys consistently for search and duplicate checks", () => {
    expect(normalizeText("Đường dẫn")).toBe("duong dan");
    expect(normalizeKey("Pin")).toBe("pin");
  });
});
