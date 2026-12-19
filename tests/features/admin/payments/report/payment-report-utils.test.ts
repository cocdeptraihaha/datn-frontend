import { describe, expect, it } from "vitest";
import {
  buildPaymentReportParams,
  categoryTone,
  errorMessage,
} from "@/features/admin/payments/report/payment-report-utils";
import type { PaymentReportRow } from "@/features/admin/payments/report/types";

const row = (overrides: Partial<PaymentReportRow> = {}): PaymentReportRow => ({
  category: "real_receipt",
  source: "bank_ipn",
  occurred_at: null,
  order_id: 1,
  order_number: "ORD-1",
  payment_method: "banking",
  financial_status: "paid",
  amount_dong: 100000,
  reference: null,
  is_sandbox: false,
  ...overrides,
});

describe("payment report utilities", () => {
  it("builds params only from non-empty filters", () => {
    expect(
      buildPaymentReportParams("2026-12-01", "", "banking", "paid"),
    ).toEqual({
      from: "2026-12-01",
      method: "banking",
      status: "paid",
    });
    expect(buildPaymentReportParams("", "", "", "")).toEqual({});
  });

  it("extracts API error messages and falls back for blanks", () => {
    expect(
      errorMessage(
        { response: { data: { message: "Không thể xuất CSV." } } },
        "fallback",
      ),
    ).toBe("Không thể xuất CSV.");
    expect(
      errorMessage({ response: { data: { message: "  " } } }, "fallback"),
    ).toBe("fallback");
    expect(errorMessage(new Error("network"), "fallback")).toBe("fallback");
  });

  it("tones rows by category and sandbox flag", () => {
    expect(categoryTone(row({ category: "sandbox" }))).toContain(
      "--app-muted",
    );
    expect(categoryTone(row({ is_sandbox: true }))).toContain("--app-muted");
    expect(categoryTone(row({ category: "refunded" }))).toContain(
      "--app-danger",
    );
    expect(categoryTone(row({ category: "awaiting_cod" }))).toContain(
      "--app-warning",
    );
    expect(categoryTone(row())).toContain("--app-success");
  });
});
