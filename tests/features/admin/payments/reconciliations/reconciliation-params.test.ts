import { describe, expect, it } from "vitest";
import { buildReconciliationParams } from "@/features/admin/payments/reconciliations/reconciliation-params";

describe("buildReconciliationParams", () => {
  it("includes the status filter and page", () => {
    expect(buildReconciliationParams("open", "", 1)).toEqual({
      page: 1,
      status: "open",
    });
  });

  it("adds a positive numeric order id filter after trimming", () => {
    expect(buildReconciliationParams("resolved", " 42 ", 2)).toEqual({
      page: 2,
      status: "resolved",
      order_id: 42,
    });
  });

  it("ignores non-numeric or non-positive order ids", () => {
    expect(buildReconciliationParams("open", "abc", 1)).toEqual({
      page: 1,
      status: "open",
    });
    expect(buildReconciliationParams("open", "0", 1)).toEqual({
      page: 1,
      status: "open",
    });
  });
});
