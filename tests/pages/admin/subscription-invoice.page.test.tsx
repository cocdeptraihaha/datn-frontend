import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { MouseEvent, ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClientProvider, defaultScheduler, notifyManager } from "@tanstack/react-query";
import { toast } from "sonner";
import api from "@/lib/api";
import { QueryWrapper, createTestQueryClient } from "../../support/test-utils";
import AdminSubscriptionInvoicePage from "@/app/(app)/admin/subscription/invoices/[invoiceId]/page";

const { accessState, tokenState, searchParamsState } = vi.hoisted(() => ({
  accessState: {
    tenantId: "shop-a" as string | null,
    tenantName: "Shop A" as string | null,
    role: "owner" as string | null,
    tenantStatus: "active" as string | null,
    canWrite: true,
    loading: false,
  },
  tokenState: { value: "token-123" as string | null },
  searchParamsState: { value: "" },
}));

vi.mock("@/components/admin/AdminAccessProvider", () => ({
  useAdminAccess: () => accessState,
}));

vi.mock("@/lib/useAccessToken", () => ({
  useAccessToken: () => tokenState.value,
}));

vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule(["get", "post"]),
);

vi.mock("sonner", async () =>
  (await import("../../support/test-mocks")).createSonnerMockModule(["success", "error", "info"]),
);

vi.mock("next/navigation", async () => {
  const navigationMock = await import("../../support/test-mocks");
  return {
    ...navigationMock.createNavigationMockModule({
      params: { invoiceId: "5" },
    }),
    useSearchParams: () => new URLSearchParams(searchParamsState.value),
  };
});

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    onClick,
    ...rest
  }: {
    href?: string | { pathname?: string };
    children?: ReactNode;
    onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
  } & Record<string, unknown>) => (
    <a
      href={typeof href === "string" ? href : "#"}
      onClick={(event) => {
        event.preventDefault();
        onClick?.(event);
      }}
      {...rest}
    >
      {children}
    </a>
  ),
}));

const resumeSession = (tenantId: string) =>
  JSON.stringify({
    owner: "owner",
    stage: "plan",
    store: {
      tenantId,
      storeName: "Shop A",
      slug: "shop-a",
      storeUrl: "http://shop-a.localhost",
      themeKitId: "minimal",
    },
  });

const pendingDetail = {
  id: 5,
  invoice_number: "INV-202612-ABC123",
  tenant_id: "shop-a",
  plan_id: 1,
  subtotal: "250000.00",
  discount_amount: "20000.00",
  amount: "230000.00",
  refunded_amount: "0.00",
  currency: "VND",
  coupon_code: "WELCOME",
  status: "pending",
  environment: "sandbox",
  expires_at: "2026-12-30T10:00:00Z",
  paid_at: null,
  created_at: "2026-12-20T09:00:00Z",
  billing_start: "2026-12-20",
  billing_end: "2027-01-20",
  can_simulate: true,
  can_download_pdf: false,
  plan: { id: 1, name: "Starter" },
  tenant: { id: "shop-a", name: "Shop A" },
  payment_instructions_available: true,
  payment_instructions: {
    environment: "sandbox",
    amount: "230000.00",
    currency: "VND",
    reference: "INV-202612-ABC123",
    expires_at: "2026-12-30T10:00:00Z",
    qr_url: "https://img.vietqr.io/image/demo.png",
    transfer_content: "INV-202612-ABC123",
    note: "Chuyển khoản đúng số tiền và nội dung.",
    bank: {
      bank_bin: "970422",
      bank_name: "Ngân hàng Demo",
      account_number: "0000000001",
      account_holder: "DATN E2E",
    },
  },
  reconciliation: null,
};

const paidDetail = {
  ...pendingDetail,
  status: "paid",
  paid_at: "2026-12-20T10:00:00Z",
  can_simulate: false,
  can_download_pdf: true,
  payment_instructions: null,
  payment_instructions_available: null,
};

const mockDetail = (detail: unknown = pendingDetail) => {
  vi.mocked(api.get).mockImplementation(async (url: string) => {
    if (url === "/subscription/invoices/5") {
      return { data: { data: detail } } as never;
    }
    throw new Error(`Unexpected GET ${url}`);
  });
};

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  notifyManager.setScheduler(defaultScheduler);
});

describe("AdminSubscriptionInvoicePage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    notifyManager.setScheduler(queueMicrotask);
    accessState.tenantId = "shop-a";
    accessState.tenantName = "Shop A";
    accessState.role = "owner";
    accessState.tenantStatus = "active";
    accessState.canWrite = true;
    accessState.loading = false;
    tokenState.value = "token-123";
    searchParamsState.value = "";
    window.sessionStorage.clear();
  });

  it("renders the service invoice breakdown and sandbox payment instructions", async () => {
    mockDetail();

    render(<AdminSubscriptionInvoicePage />, { wrapper: QueryWrapper });

    expect(
      await screen.findByRole("heading", { level: 1, name: "Hóa đơn dịch vụ" }),
    ).toBeTruthy();
    expect(await screen.findByText("Sandbox")).toBeTruthy();
    expect(screen.getByText("Chờ thanh toán")).toBeTruthy();
    expect(screen.getAllByText("Shop A").length).toBeGreaterThan(0);
    expect(screen.getByText("Starter")).toBeTruthy();
    expect(screen.getAllByText("INV-202612-ABC123").length).toBeGreaterThan(0);
    expect(screen.getByText("Ngân hàng Demo (970422)")).toBeTruthy();
    expect(screen.getByText("0000000001")).toBeTruthy();
    expect(screen.getByText("DATN E2E")).toBeTruthy();
    expect(screen.getAllByText(/230\.000/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/250\.000/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/20\.000/).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Giả lập thanh toán" })).toBeTruthy();

    const detailCall = vi
      .mocked(api.get)
      .mock.calls.find(([url]) => url === "/subscription/invoices/5");
    expect(detailCall?.[1]).toMatchObject({
      headers: { "X-Tenant-Id": "shop-a" },
    });
  });

  it("copies the transfer content and shows copy feedback", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    mockDetail();

    render(<AdminSubscriptionInvoicePage />, { wrapper: QueryWrapper });
    await screen.findByText("Sandbox");

    fireEvent.click(
      screen.getByRole("button", { name: "Sao chép nội dung chuyển khoản" }),
    );

    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith("INV-202612-ABC123"),
    );
    expect(
      await screen.findByText("Đã sao chép nội dung chuyển khoản."),
    ).toBeTruthy();
  });

  it("hides the simulate button unless the server allows simulation", async () => {
    mockDetail({ ...pendingDetail, can_simulate: false });

    render(<AdminSubscriptionInvoicePage />, { wrapper: QueryWrapper });
    await screen.findByText("Sandbox");

    expect(screen.queryByRole("button", { name: "Giả lập thanh toán" })).toBeNull();
    expect(
      screen.getByText("Hiện chưa thể giả lập thanh toán cho hóa đơn này."),
    ).toBeTruthy();
  });

  it("fails closed when payment instructions are unavailable", async () => {
    mockDetail({
      ...pendingDetail,
      payment_instructions_available: false,
      payment_instructions: null,
    });

    render(<AdminSubscriptionInvoicePage />, { wrapper: QueryWrapper });

    expect(
      await screen.findByText(/chưa cấu hình tài khoản ngân hàng sandbox/i),
    ).toBeTruthy();
    expect(screen.queryByAltText("Mã VietQR sandbox cho hóa đơn")).toBeNull();
  });

  it("shows an explanatory fallback when the VietQR image fails to load", async () => {
    mockDetail();

    render(<AdminSubscriptionInvoicePage />, { wrapper: QueryWrapper });

    expect(
      await screen.findByText(
        "Chỉ dùng để thử nghiệm. Không chuyển tiền thật.",
      ),
    ).toBeTruthy();
    const qrImage = await screen.findByAltText(
      "Mã VietQR sandbox cho hóa đơn",
    );
    fireEvent.error(qrImage);

    expect(await screen.findByText("Không tải được mã VietQR.")).toBeTruthy();
    expect(
      screen.getByText(/vẫn có thể dùng nút Giả lập thanh toán/i),
    ).toBeTruthy();
    expect(
      screen.queryByAltText("Mã VietQR sandbox cho hóa đơn"),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: "Giả lập thanh toán" }),
    ).toBeTruthy();
    expect(screen.getByText("0000000001")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Sao chép nội dung chuyển khoản" }),
    ).toBeTruthy();
  });

  it("posts simulate with no body once, stays pending on 202 and refetches detail", async () => {
    mockDetail();
    let resolvePost: (value: unknown) => void = () => {};
    vi.mocked(api.post).mockReturnValue(
      new Promise((resolve) => {
        resolvePost = resolve;
      }) as never,
    );

    render(<AdminSubscriptionInvoicePage />, { wrapper: QueryWrapper });
    const simulateButton = (await screen.findByRole("button", {
      name: "Giả lập thanh toán",
    })) as HTMLButtonElement;
    fireEvent.click(simulateButton);
    fireEvent.click(simulateButton);

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith(
      "/subscription/invoices/5/simulate",
      undefined,
      { headers: { "X-Tenant-Id": "shop-a" } },
    );
    expect(simulateButton.disabled).toBe(true);

    const detailCallsBefore = vi
      .mocked(api.get)
      .mock.calls.filter(([url]) => url === "/subscription/invoices/5").length;

    resolvePost({
      status: 202,
      data: { data: { ...pendingDetail, status: "paid" } },
    });

    await waitFor(() =>
      expect(
        vi
          .mocked(api.get)
          .mock.calls.filter(([url]) => url === "/subscription/invoices/5").length,
      ).toBeGreaterThan(detailCallsBefore),
    );
    expect(screen.getByText("Chờ thanh toán")).toBeTruthy();
    expect(screen.queryByText("Thanh toán thành công")).toBeNull();
    const waitingButton = screen.getByRole("button", {
      name: /Đang chờ xác nhận/,
    }) as HTMLButtonElement;
    expect(waitingButton.disabled).toBe(true);
    expect(
      screen.getByText(
        /Hóa đơn chỉ chuyển sang đã thanh toán khi hệ thống xác nhận/,
      ),
    ).toBeTruthy();
    expect(toast.success).toHaveBeenCalled();
  });

  it("surfaces simulate errors and unlocks the button for retry", async () => {
    mockDetail();
    vi.mocked(api.post).mockRejectedValueOnce({
      response: {
        status: 422,
        data: { message: "Chưa thể giả lập giao dịch này." },
      },
    });

    render(<AdminSubscriptionInvoicePage />, { wrapper: QueryWrapper });
    const simulateButton = (await screen.findByRole("button", {
      name: "Giả lập thanh toán",
    })) as HTMLButtonElement;

    fireEvent.click(simulateButton);

    expect(
      await screen.findByText("Chưa thể giả lập giao dịch này."),
    ).toBeTruthy();
    expect(toast.error).toHaveBeenCalledWith("Chưa thể giả lập giao dịch này.");
    await waitFor(() => expect(simulateButton.disabled).toBe(false));
  });

  it("reaches paid only from the detail refetch and invalidates subscription, plans and list", async () => {
    let detailRequests = 0;
    const paidDetail = {
      ...pendingDetail,
      status: "paid",
      paid_at: "2026-12-20T10:00:00Z",
      can_simulate: false,
      can_download_pdf: true,
      payment_instructions: null,
      payment_instructions_available: null,
    };
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/subscription/invoices/5") {
        detailRequests += 1;
        const row = detailRequests === 1 ? pendingDetail : paidDetail;
        return { data: { data: row } } as never;
      }
      throw new Error(`Unexpected GET ${url}`);
    });
    vi.mocked(api.post).mockResolvedValue({ status: 202, data: { data: {} } } as never);

    const client = createTestQueryClient();
    const invalidateSpy = vi.spyOn(client, "invalidateQueries");

    render(<AdminSubscriptionInvoicePage />, {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });

    fireEvent.click(
      await screen.findByRole("button", { name: "Giả lập thanh toán" }),
    );

    expect(await screen.findByText("Thanh toán thành công")).toBeTruthy();
    expect(screen.getAllByText("Đã thanh toán").length).toBeGreaterThan(0);
    await waitFor(() => {
      const keys = invalidateSpy.mock.calls.map(([options]) =>
        JSON.stringify(options?.queryKey),
      );
      expect(keys).toContain(
        JSON.stringify(["admin", "subscription", "shop-a", "current"]),
      );
      expect(keys).toContain(
        JSON.stringify(["admin", "subscription", "shop-a", "plans"]),
      );
      expect(keys).toContain(
        JSON.stringify(["admin", "subscription", "shop-a", "invoices"]),
      );
      expect(keys).toContain(JSON.stringify(["subscription", "state"]));
      expect(keys).toContain(JSON.stringify(["subscription", "plans"]));
    });
  });

  it("prints A4 and downloads the paid invoice PDF via an authenticated blob", async () => {
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: vi.fn(() => "blob:invoice"),
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: vi.fn(),
    });
    const anchorClick = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});
    const paidDetail = {
      ...pendingDetail,
      status: "paid",
      paid_at: "2026-12-20T10:00:00Z",
      can_simulate: false,
      can_download_pdf: true,
      payment_instructions: null,
      payment_instructions_available: null,
    };
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/subscription/invoices/5") {
        return { data: { data: paidDetail } } as never;
      }
      if (url === "/subscription/invoices/5/pdf") {
        return {
          data: new Blob(["pdf"], { type: "application/pdf" }),
        } as never;
      }
      throw new Error(`Unexpected GET ${url}`);
    });

    render(<AdminSubscriptionInvoicePage />, { wrapper: QueryWrapper });
    await screen.findByText("Thanh toán thành công");

    fireEvent.click(screen.getByRole("button", { name: "In hóa đơn" }));
    expect(printSpy).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Tải PDF" }));

    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith("/subscription/invoices/5/pdf", {
        responseType: "blob",
        headers: { "X-Tenant-Id": "shop-a" },
      }),
    );
    await waitFor(() => expect(anchorClick).toHaveBeenCalledTimes(1));
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:invoice");
    anchorClick.mockRestore();
    printSpy.mockRestore();
  });

  it("renders a print-only A4 invoice sheet with safe break and wrapping styles", async () => {
    mockDetail(paidDetail);

    render(<AdminSubscriptionInvoicePage />, { wrapper: QueryWrapper });
    await screen.findByText("Thanh toán thành công");

    const sheet = document.querySelector(
      ".merchant-invoice-print-sheet",
    ) as HTMLElement | null;
    expect(sheet).toBeTruthy();
    expect(sheet?.getAttribute("aria-hidden")).toBe("true");
    expect(sheet?.textContent).toContain("Hóa đơn dịch vụ");
    expect(sheet?.textContent).toContain("INV-202612-ABC123");
    expect(sheet?.textContent).toContain("Shop A");
    expect(sheet?.textContent).toContain("Starter");
    expect(sheet?.textContent).toContain("Đây là hóa đơn dịch vụ mô phỏng");
    expect(
      sheet?.querySelector(".merchant-invoice-print-total-row")?.textContent,
    ).toContain("Tổng thanh toán");

    const styles = sheet?.querySelector("style")?.textContent ?? "";
    expect(styles).toContain("@page { size: A4; margin: 14mm; }");
    expect(styles).toContain("@media print");
    expect(styles).toContain("display: none !important");
    expect(styles).toContain(":has(.merchant-invoice-print-sheet)");
    expect(styles).toContain("overflow-wrap: anywhere");
    expect(styles).toContain("break-inside: avoid");
    expect(styles).toContain("text-align: right");
    expect(document.querySelectorAll(".merchant-invoice-print-sheet")).toHaveLength(1);
  });

  it("does not render the print sheet before the invoice is paid", async () => {
    mockDetail();

    render(<AdminSubscriptionInvoicePage />, { wrapper: QueryWrapper });
    await screen.findByText("Chờ thanh toán");

    expect(document.querySelector(".merchant-invoice-print-sheet")).toBeNull();
  });

  it("hides PDF download when the server disallows it", async () => {
    mockDetail({
      ...pendingDetail,
      status: "paid",
      paid_at: "2026-12-20T10:00:00Z",
      can_simulate: false,
      can_download_pdf: false,
      payment_instructions: null,
      payment_instructions_available: null,
    });

    render(<AdminSubscriptionInvoicePage />, { wrapper: QueryWrapper });
    await screen.findByText("Thanh toán thành công");

    expect(screen.getByRole("button", { name: "In hóa đơn" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Tải PDF" })).toBeNull();
  });

  it("surfaces a PDF download error without leaving the busy state locked", async () => {
    mockDetail({
      ...pendingDetail,
      status: "paid",
      paid_at: "2026-12-20T10:00:00Z",
      can_simulate: false,
      can_download_pdf: true,
      payment_instructions: null,
      payment_instructions_available: null,
    });
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/subscription/invoices/5") {
        return {
          data: {
            data: {
              ...pendingDetail,
              status: "paid",
              paid_at: "2026-12-20T10:00:00Z",
              can_simulate: false,
              can_download_pdf: true,
              payment_instructions: null,
              payment_instructions_available: null,
            },
          },
        } as never;
      }
      if (url === "/subscription/invoices/5/pdf") {
        throw {
          response: { status: 500, data: { message: "Không tải được PDF." } },
        };
      }
      throw new Error(`Unexpected GET ${url}`);
    });

    render(<AdminSubscriptionInvoicePage />, { wrapper: QueryWrapper });
    await screen.findByText("Thanh toán thành công");
    const pdfButton = screen.getByRole("button", {
      name: "Tải PDF",
    }) as HTMLButtonElement;

    fireEvent.click(pdfButton);

    expect(await screen.findByText("Không tải được PDF.")).toBeTruthy();
    expect(toast.error).toHaveBeenCalledWith("Không tải được PDF.");
    await waitFor(() => expect(pdfButton.disabled).toBe(false));
  });

  it("hides payment details when the loaded invoice belongs to a stale shop", async () => {
    accessState.tenantId = "shop-b";
    mockDetail({ ...pendingDetail, tenant_id: "shop-a" });

    render(<AdminSubscriptionInvoicePage />, { wrapper: QueryWrapper });

    expect(
      await screen.findByText(/không thuộc cửa hàng đang chọn/i),
    ).toBeTruthy();
    expect(screen.queryByAltText("Mã VietQR sandbox cho hóa đơn")).toBeNull();
    expect(screen.queryByRole("button", { name: "Giả lập thanh toán" })).toBeNull();
    expect(
      screen.getByRole("button", { name: "Làm mới" }),
    ).toBeTruthy();
    const detailCall = vi
      .mocked(api.get)
      .mock.calls.find(([url]) => url === "/subscription/invoices/5");
    expect(detailCall?.[1]).toMatchObject({
      headers: { "X-Tenant-Id": "shop-b" },
    });
  });

  it("requires owner role, token and tenant context before loading an invoice", async () => {
    mockDetail();

    accessState.role = "staff";
    const { rerender } = render(<AdminSubscriptionInvoicePage />, {
      wrapper: QueryWrapper,
    });
    expect(screen.getByText(/Chỉ chủ cửa hàng/)).toBeTruthy();

    accessState.role = "owner";
    tokenState.value = null;
    rerender(<AdminSubscriptionInvoicePage />);
    expect(await screen.findByText(/Không thể xác thực phiên đăng nhập/)).toBeTruthy();

    tokenState.value = "token-123";
    accessState.tenantId = null;
    rerender(<AdminSubscriptionInvoicePage />);
    expect(await screen.findByText(/Chưa xác định được cửa hàng đang chọn/)).toBeTruthy();
    expect(api.get).not.toHaveBeenCalled();
  });

  it("shows the detail error and reloads the invoice on retry", async () => {
    vi.mocked(api.get)
      .mockRejectedValueOnce({
        response: {
          status: 403,
          data: { message: "Hóa đơn không thuộc cửa hàng của bạn." },
        },
      })
      .mockImplementation(async () => ({ data: { data: pendingDetail } }) as never);

    render(<AdminSubscriptionInvoicePage />, { wrapper: QueryWrapper });

    expect(
      await screen.findByText("Hóa đơn không thuộc cửa hàng của bạn."),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));

    expect(await screen.findByText("Chờ thanh toán")).toBeTruthy();
    expect(
      vi.mocked(api.get).mock.calls.filter(([url]) => url === "/subscription/invoices/5"),
    ).toHaveLength(2);
  });

  it("stops payment actions when the invoice is in a failed terminal state", async () => {
    mockDetail({
      ...pendingDetail,
      status: "failed",
      can_simulate: true,
      can_download_pdf: false,
      payment_instructions: null,
      payment_instructions_available: null,
    });

    render(<AdminSubscriptionInvoicePage />, { wrapper: QueryWrapper });

    expect(
      await screen.findByText(/Thanh toán hóa đơn dịch vụ thất bại/),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Giả lập thanh toán" })).toBeNull();
    expect(screen.queryByAltText("Mã VietQR sandbox cho hóa đơn")).toBeNull();
  });

  it("bounds automatic pending polling after the attempt budget", async () => {
    vi.useFakeTimers();
    const farPending = {
      ...pendingDetail,
      expires_at: "2099-01-01T00:00:00Z",
      payment_instructions: {
        ...pendingDetail.payment_instructions,
        expires_at: "2099-01-01T00:00:00Z",
      },
    };
    mockDetail(farPending);

    render(<AdminSubscriptionInvoicePage />, { wrapper: QueryWrapper });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByText("Chờ thanh toán")).toBeTruthy();

    const detailCalls = () =>
      vi
        .mocked(api.get)
        .mock.calls.filter(([url]) => url === "/subscription/invoices/5").length;
    expect(detailCalls()).toBe(1);

    for (let attempt = 0; attempt < 20; attempt += 1) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(4_000);
      });
    }

    expect(detailCalls()).toBe(15);
    expect(
      screen.getByText(/Đã tạm dừng tự động kiểm tra sau 60 giây/),
    ).toBeTruthy();
  });

  it("polls a pending invoice to paid and stops polling at the terminal state", async () => {
    vi.useFakeTimers();
    const farPending = {
      ...pendingDetail,
      expires_at: "2099-01-01T00:00:00Z",
      payment_instructions: {
        ...pendingDetail.payment_instructions,
        expires_at: "2099-01-01T00:00:00Z",
      },
    };
    const paid = {
      ...farPending,
      status: "paid",
      paid_at: "2026-12-20T10:00:00Z",
      can_simulate: false,
      can_download_pdf: true,
      payment_instructions: null,
      payment_instructions_available: null,
    };
    let detailRequests = 0;
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/subscription/invoices/5") {
        detailRequests += 1;
        return {
          data: { data: detailRequests === 1 ? farPending : paid },
        } as never;
      }
      throw new Error(`Unexpected GET ${url}`);
    });

    render(<AdminSubscriptionInvoicePage />, { wrapper: QueryWrapper });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(detailRequests).toBe(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(4_000);
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(detailRequests).toBe(2);
    expect(screen.getByText("Thanh toán thành công")).toBeTruthy();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(20_000);
    });
    expect(detailRequests).toBe(2);
  });

  it("ignores a simulate response after the active shop has changed", async () => {
    vi.mocked(api.get).mockImplementation(async (_url: string, config?: unknown) => {
      const tenantHeader = (
        config as { headers?: Record<string, string> } | undefined
      )?.headers?.["X-Tenant-Id"];
      return {
        data: {
          data: {
            ...pendingDetail,
            tenant_id: tenantHeader,
            tenant: { id: tenantHeader, name: tenantHeader === "shop-b" ? "Shop B" : "Shop A" },
          },
        },
      } as never;
    });
    let resolvePost: (value: unknown) => void = () => {};
    vi.mocked(api.post).mockReturnValue(
      new Promise((resolve) => {
        resolvePost = resolve;
      }) as never,
    );

    const { rerender } = render(<AdminSubscriptionInvoicePage />, {
      wrapper: QueryWrapper,
    });
    fireEvent.click(
      await screen.findByRole("button", { name: "Giả lập thanh toán" }),
    );
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));

    accessState.tenantId = "shop-b";
    accessState.tenantName = "Shop B";
    rerender(<AdminSubscriptionInvoicePage />);
    expect(await screen.findByText("Shop B")).toBeTruthy();

    const shopAGetCalls = () =>
      vi
        .mocked(api.get)
        .mock.calls.filter(
          ([, config]) =>
            (config as { headers?: Record<string, string> } | undefined)?.headers?.[
              "X-Tenant-Id"
            ] === "shop-a",
        ).length;
    const callsBeforeResolve = shopAGetCalls();

    await act(async () => {
      resolvePost({ status: 202, data: { data: {} } });
      await Promise.resolve();
    });

    expect(toast.success).not.toHaveBeenCalled();
    expect(shopAGetCalls()).toBe(callsBeforeResolve);
  });

  it("shows the Hoàn tất thiết lập link to /admin for a paid onboarding invoice after refresh", async () => {
    searchParamsState.value = "onboarding=1";
    mockDetail({
      ...pendingDetail,
      status: "paid",
      paid_at: "2026-12-20T10:00:00Z",
      can_simulate: false,
      can_download_pdf: true,
      payment_instructions: null,
      payment_instructions_available: null,
    });

    render(<AdminSubscriptionInvoicePage />, { wrapper: QueryWrapper });

    expect(await screen.findByText("Thanh toán thành công")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: /Hoàn tất thiết lập/ }).getAttribute("href"),
    ).toBe("/admin");
    expect(
      screen.getByRole("link", { name: /Chọn gói cước/ }).getAttribute("href"),
    ).toBe("/auth/create-store?resume=plan");
  });

  it("keeps QR simulation available on pending onboarding invoices and reveals Hoàn tất thiết lập once paid", async () => {
    searchParamsState.value = "onboarding=1";
    const paidDetail = {
      ...pendingDetail,
      status: "paid",
      paid_at: "2026-12-20T10:00:00Z",
      can_simulate: false,
      can_download_pdf: true,
      payment_instructions: null,
      payment_instructions_available: null,
    };
    let detailRequests = 0;
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/subscription/invoices/5") {
        detailRequests += 1;
        return {
          data: { data: detailRequests === 1 ? pendingDetail : paidDetail },
        } as never;
      }
      throw new Error(`Unexpected GET ${url}`);
    });
    vi.mocked(api.post).mockResolvedValue({
      status: 202,
      data: { data: {} },
    } as never);

    render(<AdminSubscriptionInvoicePage />, { wrapper: QueryWrapper });

    expect(await screen.findByText("Chờ thanh toán")).toBeTruthy();
    expect(screen.getByAltText("Mã VietQR sandbox cho hóa đơn")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Giả lập thanh toán" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("link", { name: /Hoàn tất thiết lập/ }),
    ).toBeNull();

    fireEvent.click(
      screen.getByRole("button", { name: "Giả lập thanh toán" }),
    );

    expect(await screen.findByText("Thanh toán thành công")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: /Hoàn tất thiết lập/ }).getAttribute("href"),
    ).toBe("/admin");
  });

  it("does not show the onboarding completion link for normal billing invoices", async () => {
    mockDetail({
      ...pendingDetail,
      status: "paid",
      paid_at: "2026-12-20T10:00:00Z",
      can_simulate: false,
      can_download_pdf: true,
      payment_instructions: null,
      payment_instructions_available: null,
    });

    render(<AdminSubscriptionInvoicePage />, { wrapper: QueryWrapper });

    expect(await screen.findByText("Thanh toán thành công")).toBeTruthy();
    expect(
      screen.queryByRole("link", { name: /Hoàn tất thiết lập/ }),
    ).toBeNull();
    expect(
      screen.getByRole("link", { name: /Gói cước/ }).getAttribute("href"),
    ).toBe("/admin/subscription");
  });

  it("clears the create-store resume session when clicking paid onboarding completion for the matching tenant", async () => {
    searchParamsState.value = "onboarding=1";
    window.sessionStorage.setItem(
      "create_store_plan_resume",
      resumeSession("shop-a"),
    );
    mockDetail(paidDetail);

    render(<AdminSubscriptionInvoicePage />, { wrapper: QueryWrapper });
    await screen.findByText("Thanh toán thành công");
    fireEvent.click(screen.getByRole("link", { name: /Hoàn tất thiết lập/ }));

    expect(
      window.sessionStorage.getItem("create_store_plan_resume"),
    ).toBeNull();
  });

  it("keeps the create-store resume session when it belongs to another tenant", async () => {
    searchParamsState.value = "onboarding=1";
    const otherTenantSession = resumeSession("shop-other");
    window.sessionStorage.setItem(
      "create_store_plan_resume",
      otherTenantSession,
    );
    mockDetail(paidDetail);

    render(<AdminSubscriptionInvoicePage />, { wrapper: QueryWrapper });
    await screen.findByText("Thanh toán thành công");
    fireEvent.click(screen.getByRole("link", { name: /Hoàn tất thiết lập/ }));

    expect(
      window.sessionStorage.getItem("create_store_plan_resume"),
    ).toBe(otherTenantSession);
  });

  it("does not clear the create-store resume session for normal billing invoices", async () => {
    const storedSession = resumeSession("shop-a");
    window.sessionStorage.setItem("create_store_plan_resume", storedSession);
    mockDetail(paidDetail);

    render(<AdminSubscriptionInvoicePage />, { wrapper: QueryWrapper });
    await screen.findByText("Thanh toán thành công");
    expect(
      screen.queryByRole("link", { name: /Hoàn tất thiết lập/ }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("link", { name: /Gói cước/ }));

    expect(
      window.sessionStorage.getItem("create_store_plan_resume"),
    ).toBe(storedSession);
  });

  it("does not poll a pending invoice whose payment expiry has passed", async () => {
    vi.useFakeTimers();
    mockDetail({
      ...pendingDetail,
      expires_at: "2000-01-01T00:00:00Z",
      payment_instructions: {
        ...pendingDetail.payment_instructions,
        expires_at: "2000-01-01T00:00:00Z",
      },
    });

    render(<AdminSubscriptionInvoicePage />, { wrapper: QueryWrapper });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(
      screen.getByRole("heading", { level: 2, name: "Hóa đơn đã hết hạn" }),
    ).toBeTruthy();
    expect(screen.getByText("Đã hết hạn")).toBeTruthy();
    expect(
      screen.getByText(/Không hiển thị mã QR hoặc cho phép giả lập thanh toán/),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Giả lập thanh toán" })).toBeNull();
    expect(screen.queryByAltText("Mã VietQR sandbox cho hóa đơn")).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Sao chép nội dung chuyển khoản" }),
    ).toBeNull();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(16_000);
    });
    expect(
      vi
        .mocked(api.get)
        .mock.calls.filter(([url]) => url === "/subscription/invoices/5"),
    ).toHaveLength(1);
  });
  it("renders an expired invoice as terminal without QR, simulation, or payment actions", async () => {
    mockDetail({
      ...pendingDetail,
      status: "expired",
      can_simulate: true,
      can_download_pdf: true,
      payment_instructions: {
        ...pendingDetail.payment_instructions,
      },
      payment_instructions_available: true,
    });

    render(<AdminSubscriptionInvoicePage />, { wrapper: QueryWrapper });

    expect(
      await screen.findByRole("heading", { level: 2, name: "Hóa đơn đã hết hạn" }),
    ).toBeTruthy();
    expect(screen.getAllByText("Đã hết hạn").length).toBeGreaterThan(0);
    expect(
      screen.getByText(/Hóa đơn dịch vụ đã hết hạn thanh toán/),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Giả lập thanh toán" })).toBeNull();
    expect(screen.queryByAltText("Mã VietQR sandbox cho hóa đơn")).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Sao chép nội dung chuyển khoản" }),
    ).toBeNull();
    expect(screen.queryByText("Thanh toán thành công")).toBeNull();
    expect(screen.queryByRole("button", { name: "In hóa đơn" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Tải PDF" })).toBeNull();
  });

  it("renders a cancelled invoice as terminal without QR, simulation, or paid/expired messaging", async () => {
    mockDetail({
      ...pendingDetail,
      status: "cancelled",
      can_simulate: true,
      can_download_pdf: true,
      payment_instructions: {
        ...pendingDetail.payment_instructions,
      },
      payment_instructions_available: true,
    });

    render(<AdminSubscriptionInvoicePage />, { wrapper: QueryWrapper });

    expect(
      await screen.findByRole("heading", { level: 2, name: "Hóa đơn đã hủy" }),
    ).toBeTruthy();
    expect(screen.getAllByText("Đã hủy").length).toBeGreaterThan(0);
    expect(
      screen.getByText(/Hóa đơn dịch vụ đã bị hủy và không thể thanh toán/),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Giả lập thanh toán" })).toBeNull();
    expect(screen.queryByAltText("Mã VietQR sandbox cho hóa đơn")).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Sao chép nội dung chuyển khoản" }),
    ).toBeNull();
    expect(screen.queryByText("Thanh toán thành công")).toBeNull();
    expect(screen.queryByText(/Hóa đơn đã hết hạn/)).toBeNull();
    expect(screen.queryByRole("button", { name: "In hóa đơn" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Tải PDF" })).toBeNull();
  });

  it("does not poll a cancelled invoice", async () => {
    vi.useFakeTimers();
    mockDetail({ ...pendingDetail, status: "cancelled" });

    render(<AdminSubscriptionInvoicePage />, { wrapper: QueryWrapper });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByText("Đã hủy")).toBeTruthy();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(16_000);
    });
    expect(
      vi
        .mocked(api.get)
        .mock.calls.filter(([url]) => url === "/subscription/invoices/5"),
    ).toHaveLength(1);
  });

  it("switches a pending invoice to expired exactly at expires_at after polling stops", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-30T10:00:00Z"));
    const expiresAt = "2026-12-30T10:01:05.000Z";
    mockDetail({
      ...pendingDetail,
      expires_at: expiresAt,
      payment_instructions: {
        ...pendingDetail.payment_instructions,
        expires_at: expiresAt,
      },
    });

    render(<AdminSubscriptionInvoicePage />, { wrapper: QueryWrapper });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByText("Chờ thanh toán")).toBeTruthy();
    expect(screen.getByAltText("Mã VietQR sandbox cho hóa đơn")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Giả lập thanh toán" })).toBeTruthy();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(64_999);
    });
    expect(screen.getByText("Chờ thanh toán")).toBeTruthy();
    expect(screen.getByAltText("Mã VietQR sandbox cho hóa đơn")).toBeTruthy();
    expect(screen.queryByText("Đã hết hạn")).toBeNull();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(
      screen.getByRole("heading", { level: 2, name: "Hóa đơn đã hết hạn" }),
    ).toBeTruthy();
    expect(screen.getByText("Đã hết hạn")).toBeTruthy();
    expect(
      screen.getByText(/Không hiển thị mã QR hoặc cho phép giả lập thanh toán/),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Giả lập thanh toán" })).toBeNull();
    expect(screen.queryByAltText("Mã VietQR sandbox cho hóa đơn")).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Sao chép nội dung chuyển khoản" }),
    ).toBeNull();
  });
});
