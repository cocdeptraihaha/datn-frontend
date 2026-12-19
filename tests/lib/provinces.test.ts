import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildAddressLabel,
  normalizeAdminName,
  parseStoredAddress,
  type Province,
  type Ward,
} from "@/lib/provinces";

const hcm: Province = {
  name: "Thành phố Hồ Chí Minh",
  code: 79,
  division_type: "thành phố trung ương",
};
const benThanh: Ward = {
  name: "Phường Bến Thành",
  code: 26743,
  division_type: "phường",
  province_code: 79,
};

const jsonResponse = (body: unknown) =>
  ({ ok: true, status: 200, json: async () => body }) as Response;

const mockApi = (options?: { provinces?: Province[]; wards?: Ward[] }) => {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("/?depth=1")) {
      return jsonResponse(options?.provinces ?? [hcm]);
    }
    if (url.includes("/p/79?depth=2")) {
      return jsonResponse({ ...hcm, wards: options?.wards ?? [benThanh] });
    }
    return { ok: false, status: 404, json: async () => [] } as Response;
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

describe("provinces", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("normalizes administrative prefixes and diacritics", () => {
    expect(normalizeAdminName("Thành phố Hồ Chí Minh")).toBe("ho chi minh");
    expect(normalizeAdminName("TP. Hồ Chí Minh")).toBe("ho chi minh");
    expect(normalizeAdminName("Phường Bến Nghé")).toBe("ben nghe");
    expect(normalizeAdminName("Tỉnh Bà Rịa - Vũng Tàu")).toBe("ba ria - vung tau");
  });

  it("builds the display address label", () => {
    expect(buildAddressLabel("12 Lê Lợi", "Phường Bến Thành", "Thành phố Hồ Chí Minh")).toBe(
      "12 Lê Lợi, Phường Bến Thành, Thành phố Hồ Chí Minh",
    );
    expect(buildAddressLabel("12 Lê Lợi", "", null)).toBe("12 Lê Lợi");
  });

  it("parses right-to-left from the separate street/ward/province fields", async () => {
    mockApi();

    const parsed = await parseStoredAddress({
      street: "12 Lê Lợi",
      ward: "Phường Bến Thành",
      city: "Thành phố Hồ Chí Minh",
    });

    expect(parsed).toEqual({
      street: "12 Lê Lợi",
      provinceCode: 79,
      provinceName: "Thành phố Hồ Chí Minh",
      wardCode: 26743,
      wardName: "Phường Bến Thành",
    });
  });

  it("parses a full address string right-to-left", async () => {
    mockApi();

    const parsed = await parseStoredAddress({
      address: "12 Lê Lợi, Phường Bến Thành, Thành phố Hồ Chí Minh",
    });

    expect(parsed.street).toBe("12 Lê Lợi");
    expect(parsed.provinceCode).toBe(79);
    expect(parsed.wardCode).toBe(26743);
  });

  it("keeps the whole string as street when the province does not match", async () => {
    mockApi();

    const parsed = await parseStoredAddress({
      address: "12 Lê Lợi, Phường Bến Thành, Tỉnh Không Tồn Tại",
    });

    expect(parsed).toEqual({
      street: "12 Lê Lợi, Phường Bến Thành, Tỉnh Không Tồn Tại",
      provinceCode: null,
      provinceName: "",
      wardCode: null,
      wardName: "",
    });
  });

  it("keeps the province and moves the rest to street when the ward does not match", async () => {
    mockApi();

    const parsed = await parseStoredAddress({
      address: "12 Lê Lợi, Phường Cũ Không Còn, Thành phố Hồ Chí Minh",
    });

    expect(parsed).toEqual({
      street: "12 Lê Lợi, Phường Cũ Không Còn",
      provinceCode: 79,
      provinceName: "Thành phố Hồ Chí Minh",
      wardCode: null,
      wardName: "",
    });
  });

  it("matches API names exactly (already-normalized text is not accepted)", async () => {
    mockApi();

    const parsed = await parseStoredAddress({
      address: "12 Lê Lợi, phường bến thành, Thành phố Hồ Chí Minh",
    });

    expect(parsed.provinceCode).toBe(79);
    expect(parsed.wardCode).toBeNull();
    expect(parsed.street).toBe("12 Lê Lợi, phường bến thành");
  });

  it("treats a single-segment address as street only", async () => {
    mockApi();

    const parsed = await parseStoredAddress({ address: "12 Lê Lợi" });

    expect(parsed.street).toBe("12 Lê Lợi");
    expect(parsed.provinceCode).toBeNull();
    expect(parsed.wardCode).toBeNull();
  });
});
