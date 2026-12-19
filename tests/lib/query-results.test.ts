import { describe, expect, it } from "vitest";
import { adminPageInfo, adminRows } from "@/lib/query-results";

describe("query results", () => {
  it("normalizes admin list responses from arrays or { data }", () => {
    expect(adminRows([1, 2])).toEqual([1, 2]);
    expect(adminRows({ data: [1] })).toEqual([1]);
    expect(adminRows(undefined)).toEqual([]);
    expect(adminRows({ data: "nope" })).toEqual([]);
  });

  it("reads pagination metadata from a paginator or a meta envelope", () => {
    expect(
      adminPageInfo({ data: [], current_page: 2, last_page: 5, per_page: 20, total: 94 }),
    ).toEqual({ page: 2, lastPage: 5, perPage: 20, total: 94 });
    expect(
      adminPageInfo({
        data: [],
        meta: { current_page: 1, last_page: 3, per_page: 15, total: 40 },
      }),
    ).toEqual({ page: 1, lastPage: 3, perPage: 15, total: 40 });
    expect(adminPageInfo({ data: [1] })).toBeNull();
    expect(adminPageInfo(undefined)).toBeNull();
  });
});
