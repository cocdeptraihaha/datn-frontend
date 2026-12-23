import { describe, expect, it } from "vitest";
import {
  appendCheckoutAddress,
  buildAddressesPutPayload,
  createAddressId,
  normalizeAddressList,
  parseCustomerAddressesResponse,
  type SavedCustomerAddress,
} from "@/lib/customer-addresses";

const first: SavedCustomerAddress = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "An",
  phone: "0901111111",
  street: "1 Lê Lợi",
  city: "TP.HCM",
  ward: "Bến Thành",
  province_code: 79,
  ward_code: 26743,
  is_default: false,
};

const second: SavedCustomerAddress = {
  ...first,
  id: "22222222-2222-4222-8222-222222222222",
  name: "Bình",
  phone: "0902222222",
  street: "2 Hàm Nghi",
  is_default: true,
};
describe("parseCustomerAddressesResponse", () => {
  it("reads meta.addresses and keeps exactly one default", () => {
    const result = parseCustomerAddressesResponse({
      data: { street: "legacy" },
      meta: {
        addresses: [
          { ...first, is_default: false },
          { ...second, is_default: true },
          { ...first, id: "33333333-3333-4333-8333-333333333333", name: "Cường", is_default: true },
        ],
      },
    });
    expect(result).toHaveLength(3);
    expect(result.filter((item) => item.is_default)).toHaveLength(1);
    expect(result.find((item) => item.is_default)?.name).toBe("Bình");
  });

  it("falls back to legacy data object when meta.addresses is missing", () => {
    const result = parseCustomerAddressesResponse(
      {
        data: {
          street: "12 Lê Lợi",
          city: "TP.HCM",
          ward: "Bến Thành",
          province_code: "79",
          ward_code: 26743,
        },
      },
      { name: "Buyer", phone: "0901234567" },
    );
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      name: "Buyer",
      phone: "0901234567",
      street: "12 Lê Lợi",
      city: "TP.HCM",
      ward: "Bến Thành",
      province_code: 79,
      ward_code: 26743,
      is_default: true,
    });
    expect(result[0].id).toMatch(/^[0-9a-f-]{36}$/i);
  });

  it("returns empty when meta.addresses is an empty array or legacy data is empty", () => {
    expect(parseCustomerAddressesResponse({ data: { street: "old" }, meta: { addresses: [] } })).toEqual([]);
    expect(parseCustomerAddressesResponse({ data: [] })).toEqual([]);
    expect(parseCustomerAddressesResponse({ data: {} })).toEqual([]);
  });
});
describe("buildAddressesPutPayload", () => {
  it("keeps legacy address for the default and sends the full addresses array", () => {
    const payload = buildAddressesPutPayload([first, second]);
    expect(payload.address).toEqual({
      street: "2 Hàm Nghi",
      city: "TP.HCM",
      ward: "Bến Thành",
      province_code: 79,
      ward_code: 26743,
    });
    expect(payload.addresses).toHaveLength(2);
    expect(payload.addresses[0]).toMatchObject({ id: first.id, name: "An", phone: "0901111111", is_default: false });
    expect(payload.addresses[1]).toMatchObject({ id: second.id, name: "Bình", phone: "0902222222", is_default: true });
  });

  it("omits the legacy address when the list is empty and forces the first item default", () => {
    expect(buildAddressesPutPayload([])).toEqual({ addresses: [] });
    const normalized = normalizeAddressList([first, { ...second, is_default: false }]);
    expect(normalized.map((item) => item.is_default)).toEqual([true, false]);
  });
});

describe("appendCheckoutAddress", () => {
  it("adds a new address as default only for an empty book", () => {
    const input = { name: "Cường", phone: "0903334444", street: "34 Hai Bà Trưng", city: "TP.HCM", ward: "Bến Thành", province_code: 79, ward_code: 26743 };
    const fresh = appendCheckoutAddress([], input);
    expect(fresh).toHaveLength(1);
    expect(fresh[0].is_default).toBe(true);
    expect(fresh[0].id).toMatch(/^[0-9a-f-]{36}$/i);

    const appended = appendCheckoutAddress([first, second], input);
    expect(appended).toHaveLength(3);
    expect(appended.filter((item) => item.is_default)).toHaveLength(1);
    expect(appended.find((item) => item.name === "Cường")?.is_default).toBe(false);
  });

  it("returns the same list when the checkout address already exists", () => {
    const existing = [first];
    const result = appendCheckoutAddress(existing, {
      name: " An ",
      phone: "0901111111",
      street: "1 Lê Lợi",
      city: "TP.HCM",
      ward: "Bến Thành",
      province_code: 79,
      ward_code: 26743,
    });
    expect(result).toBe(existing);
    expect(createAddressId()).toMatch(/^[0-9a-f-]{36}$/i);
  });
});