import { describe, expect, it } from "vitest";
import {
  unwrapData,
  unwrapEntity,
  unwrapList,
  unwrapMessage,
  unwrapMeta,
  type ApiEnvelope,
} from "@/lib/apiEnvelope";

type Item = { id: number; name: string };

const listEnvelope: ApiEnvelope<Item[]> = {
  data: [
    { id: 1, name: "a" },
    { id: 2, name: "b" },
  ],
  meta: { current_page: 2, last_page: 5, per_page: 2, total: 10, tenant: "store-abc" },
};

describe("unwrapData", () => {
  it("returns the data of an envelope", () => {
    expect(unwrapData<Item[]>(listEnvelope)).toEqual(listEnvelope.data);
  });

  it("returns the entity for a singleton envelope", () => {
    const envelope: ApiEnvelope<Item> = { data: { id: 7, name: "solo" } };
    expect(unwrapData<Item>(envelope).id).toBe(7);
  });

  it("returns undefined for an empty payload", () => {
    expect(unwrapData<Item>(undefined)).toBeUndefined();
    expect(unwrapData<Item>(null)).toBeUndefined();
  });
});

describe("unwrapMeta", () => {
  it("returns pagination and extras", () => {
    const meta = unwrapMeta(listEnvelope);
    expect(meta.current_page).toBe(2);
    expect(meta.total).toBe(10);
    expect(meta["tenant"]).toBe("store-abc");
  });

  it("returns an empty object when the endpoint sends no meta", () => {
    expect(unwrapMeta({ data: [] })).toEqual({});
    expect(unwrapMeta(undefined)).toEqual({});
  });
});

describe("unwrapList", () => {
  it("returns the array inside data", () => {
    expect(unwrapList<Item>(listEnvelope)).toHaveLength(2);
  });

  it("returns an empty array when data is not a list", () => {
    expect(unwrapList<Item>({ data: { id: 1 } })).toEqual([]);
    expect(unwrapList<Item>({})).toEqual([]);
    expect(unwrapList<Item>(undefined)).toEqual([]);
  });
});

describe("unwrapEntity", () => {
  it("returns the entity", () => {
    expect(unwrapEntity<Item>({ data: { id: 3, name: "c" } })).toEqual({ id: 3, name: "c" });
  });

  it("maps null to undefined", () => {
    expect(unwrapEntity<Item>({ data: null })).toBeUndefined();
  });
});

describe("unwrapMessage", () => {
  it("returns the message when present", () => {
    expect(unwrapMessage({ message: "Đã tạo", data: {} })).toBe("Đã tạo");
  });

  it("returns undefined when absent", () => {
    expect(unwrapMessage({ data: {} })).toBeUndefined();
  });
});
