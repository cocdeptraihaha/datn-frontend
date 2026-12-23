import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import AdminPaymentReportPage from "@/app/(app)/admin/payments/report/page";

const { accessState } = vi.hoisted(() => ({
  accessState: {
    tenantId: "shop-a" as string | null,
    role: "owner" as string | null,
    loading: false,
    can: (() => true) as (permission: string) => boolean,
  },
}));

vi.mock("@/components/admin/AdminAccessProvider", () => ({
  useAdminAccess: () => accessState,
}));

vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule(["get"]),
);

const report = {
  filters: { from: null, to: null, method: null, status: null },
  summary: {
    real_receipt_dong: 500000,
    cod_remitted_dong: 200000,
    bank_received_dong: 300000,
    refunded_dong: 50000,
    awaiting_cod_dong: 120000,
    sandbox_received_dong: 999000,
    sandbox_refunded_dong: 1000,
    sandbox_excluded_from_real: true,
    counts: {
      real_receipt: 2,
      refunded: 1,
      awaiting_cod: 1,
      sandbox_received: 3,
      sandbox_refunded: 1,
    },
  },
  rows: [
    {
      category: "real_receipt",
      source: "bank_ipn",
      occurred_at: "2026-12-18T09:00:00.000Z",
      order_id: 1,
      order_number: "ORD-1",
      payment_method: "banking",
      financial_status: "paid",
      amount_dong: 300000,
      reference: "REF-1",
      is_sandbox: false,
    },
    {
      category: "sandbox",
      source: "sandbox_ipn",
      occurred_at: "2026-12-18T10:00:00.000Z",
      order_id: 2,
      order_number: "ORD-2",
      payment_method: "banking",
      financial_status: "paid",
      amount_dong: 999000,
      reference: "REF-2",
      is_sandbox: true,
    },
  ],
};

afterEach(cleanup);

describe("AdminPaymentReportPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    accessState.tenantId = "shop-a";
    accessState.role = "owner";
    accessState.loading = false;
    vi.mocked(api.get).mockResolvedValue({ data: { data: report } } as never);
  });

  it("shows real, COD, refund and sandbox totals separately and renders rows", async () => {
    render(<AdminPaymentReportPage />, { wrapper: QueryWrapper });

    expect(await screen.findByText("Báo cáo thanh toán")).toBeTruthy();
    expect(await screen.findByText("ORD-1")).toBeTruthy();
    expect(screen.getAllByText(/500\.000/).length).toBeGreaterThan(0);
    expect(screen.getByText(/120\.000/)).toBeTruthy();
    expect(screen.getAllByText(/50\.000/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/999\.000/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Không cộng vào tiền thực/)).toBeTruthy();
    expect(screen.getByText("Tiền thực")).toBeTruthy();
    expect(screen.getByText("Sandbox")).toBeTruthy();
    expect(screen.getByText(/Ngân hàng:/)).toBeTruthy();
  });

  it("passes from, to, method and status filters to the API", async () => {
    render(<AdminPaymentReportPage />, { wrapper: QueryWrapper });
    await screen.findByText("ORD-1");

    fireEvent.change(screen.getByLabelText("Từ ngày"), { target: { value: "2026-12-01" } });
    fireEvent.change(screen.getByLabelText("Đến ngày"), { target: { value: "2026-12-18" } });
    fireEvent.change(screen.getByLabelText("Phương thức"), { target: { value: "cod" } });
    fireEvent.change(screen.getByLabelText("Trạng thái đơn"), { target: { value: "paid" } });

    await waitFor(() => {
      const call = vi.mocked(api.get).mock.calls.filter(([url]) => url === "/admin/payment-report").at(-1);
      expect(call?.[1]).toMatchObject({
        params: { from: "2026-12-01", to: "2026-12-18", method: "cod", status: "paid" },
        headers: { "X-Tenant-Id": "shop-a" },
      });
    });
  });

  it("initializes the date pair to VN today/tomorrow and applies quick presets", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-21T17:30:00Z"));
    try {
      render(<AdminPaymentReportPage />, { wrapper: QueryWrapper });
      await screen.findByText("ORD-1");
      await waitFor(() => {
        const call = vi.mocked(api.get).mock.calls.filter(([url]) => url === "/admin/payment-report").at(-1);
        expect(call?.[1]).toMatchObject({
          params: { from: "2026-12-22", to: "2026-12-23" },
        });
      });
      expect((screen.getByLabelText("Từ ngày") as HTMLInputElement).value).toBe("22/12/2026");
      expect((screen.getByLabelText("Đến ngày") as HTMLInputElement).value).toBe("23/12/2026");

      fireEvent.click(screen.getByRole("button", { name: "Hôm qua" }));
      await waitFor(() => {
        const call = vi.mocked(api.get).mock.calls.filter(([url]) => url === "/admin/payment-report").at(-1);
        expect(call?.[1]).toMatchObject({
          params: { from: "2026-12-21", to: "2026-12-21" },
        });
      });

      fireEvent.click(screen.getByRole("button", { name: "Tháng này" }));
      await waitFor(() => {
        const call = vi.mocked(api.get).mock.calls.filter(([url]) => url === "/admin/payment-report").at(-1);
        expect(call?.[1]).toMatchObject({
          params: { from: "2026-12-01", to: "2026-12-22" },
        });
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("exports CSV with the active filters", async () => {
    const createObjectURL = vi.fn(() => "blob:report");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", { ...URL, createObjectURL, revokeObjectURL });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    render(<AdminPaymentReportPage />, { wrapper: QueryWrapper });
    await screen.findByText("ORD-1");
    fireEvent.change(screen.getByLabelText("Phương thức"), { target: { value: "banking" } });
    await waitFor(() => {
      expect(vi.mocked(api.get).mock.calls.some(([url]) => url === "/admin/payment-report")).toBe(true);
    });
    vi.mocked(api.get).mockResolvedValueOnce({ data: new Blob(["category,source\n"]) } as never);

    fireEvent.click(screen.getByRole("button", { name: "Xuất CSV" }));

    await waitFor(() => expect(clickSpy).toHaveBeenCalledTimes(1));
    const exportCall = vi.mocked(api.get).mock.calls.find(([url]) => url === "/admin/payment-report/export");
    expect(exportCall?.[1]).toMatchObject({
      params: { method: "banking" },
      headers: { "X-Tenant-Id": "shop-a" },
      responseType: "blob",
    });
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:report");

    clickSpy.mockRestore();
    vi.unstubAllGlobals();
  });

  it("blocks staff from reading reports", async () => {
    accessState.role = "staff";

    render(<AdminPaymentReportPage />, { wrapper: QueryWrapper });
    expect(screen.getByText(/Chỉ chủ cửa hàng và quản trị viên/)).toBeTruthy();
    expect(api.get).not.toHaveBeenCalled();
  });

  it("allows admin role to read reports", async () => {
    accessState.role = "admin";

    render(<AdminPaymentReportPage />, { wrapper: QueryWrapper });

    expect(await screen.findByText("ORD-1")).toBeTruthy();
    expect(api.get).toHaveBeenCalledWith(
      "/admin/payment-report",
      expect.objectContaining({ headers: { "X-Tenant-Id": "shop-a" } }),
    );
  });

  it("keeps filter values, shows load errors and retries the report", async () => {
    vi.mocked(api.get)
      .mockRejectedValueOnce({
        response: { status: 500, data: { message: "Lỗi máy chủ báo cáo." } },
      })
      .mockRejectedValueOnce({
        response: { status: 503, data: { message: "Tạm thời không tải được." } },
      });

    render(<AdminPaymentReportPage />, { wrapper: QueryWrapper });

    expect(await screen.findByText("Không tải được báo cáo thanh toán.")).toBeTruthy();
    expect(screen.getByText("Lỗi máy chủ báo cáo.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Từ ngày"), {
      target: { value: "2026-12-01" },
    });

    await waitFor(() => {
      const call = vi
        .mocked(api.get)
        .mock.calls.filter(([url]) => url === "/admin/payment-report")
        .at(-1);
      expect(call?.[1]).toMatchObject({ params: { from: "2026-12-01" } });
    });
    expect(await screen.findByText("Tạm thời không tải được.")).toBeTruthy();
    expect((screen.getByLabelText("Từ ngày") as HTMLInputElement).value).toBe(
      "01/12/2026",
    );

    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));

    expect(await screen.findByText("ORD-1")).toBeTruthy();
    const retryCall = vi
      .mocked(api.get)
      .mock.calls.filter(([url]) => url === "/admin/payment-report")
      .at(-1);
    expect(retryCall?.[1]).toMatchObject({ params: { from: "2026-12-01" } });
    expect(screen.queryByText("Không tải được báo cáo thanh toán.")).toBeNull();
  });

  it("keeps filters and shows export errors without losing values", async () => {
    const createObjectURL = vi.fn(() => "blob:report");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", { ...URL, createObjectURL, revokeObjectURL });

    render(<AdminPaymentReportPage />, { wrapper: QueryWrapper });
    await screen.findByText("ORD-1");
    fireEvent.change(screen.getByLabelText("Từ ngày"), {
      target: { value: "2026-12-01" },
    });
    fireEvent.change(screen.getByLabelText("Phương thức"), {
      target: { value: "banking" },
    });
    await waitFor(() => {
      const call = vi
        .mocked(api.get)
        .mock.calls.filter(([url]) => url === "/admin/payment-report")
        .at(-1);
      expect(call?.[1]).toMatchObject({
        params: { from: "2026-12-01", method: "banking" },
      });
    });
    vi.mocked(api.get).mockRejectedValueOnce({
      response: { data: { message: "Không thể xuất CSV." } },
    });

    fireEvent.click(screen.getByRole("button", { name: "Xuất CSV" }));

    expect(await screen.findByText("Không thể xuất CSV.")).toBeTruthy();
    expect((screen.getByLabelText("Từ ngày") as HTMLInputElement).value).toBe(
      "01/12/2026",
    );
    expect((screen.getByLabelText("Phương thức") as HTMLSelectElement).value).toBe(
      "banking",
    );
    expect(revokeObjectURL).not.toHaveBeenCalled();

    vi.unstubAllGlobals();
  });
});
