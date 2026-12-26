import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper, createSuperAdminAccess } from "../../support/test-utils";
import { SuperAdminAccessProvider } from "@/components/superadmin/SuperAdminAccess";
import PlatformInvoicesPage from "@/app/(app)/superadmin/invoices/page";

vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

const invoiceRow = {
  id: 10,
  invoice_number: "INV-001",
  amount: "199000",
  status: "paid",
  billing_start: "2026-12-01",
  billing_end: "2026-12-31",
  paid_at: "2026-12-01T10:00:00Z",
  created_at: "2026-12-01T09:00:00Z",
  tenant: { id: "shop-a", name: "Shop A" },
  plan: { id: 1, name: "Basic" },
};

const pdfBlob = () => new Blob(["%PDF-1.4"], { type: "application/pdf" });

const createObjectURL = vi.fn((blob: Blob) => {
  void blob;
  return "blob:invoice-pdf";
});
const revokeObjectURL = vi.fn();
const originalCreateObjectURL = URL.createObjectURL;
const originalRevokeObjectURL = URL.revokeObjectURL;

const renderPage = (access = createSuperAdminAccess()) =>
  render(
    <SuperAdminAccessProvider initialAccess={access}>
      <PlatformInvoicesPage />
    </SuperAdminAccessProvider>,
    { wrapper: QueryWrapper },
  );

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    writable: true,
    value: createObjectURL,
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    writable: true,
    value: revokeObjectURL,
  });
  vi.mocked(api.get).mockImplementation((url: string) => {
    if (url === "/superadmin/invoices") {
      return Promise.resolve({ data: { data: [invoiceRow] } });
    }
    if (url === "/superadmin/invoices/10/pdf") {
      return Promise.resolve({ data: pdfBlob() });
    }
    return Promise.reject(new Error(`Unexpected GET ${url}`));
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    writable: true,
    value: originalCreateObjectURL,
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    writable: true,
    value: originalRevokeObjectURL,
  });
});

describe("superadmin invoices PDF action", () => {
  it("downloads the invoice PDF as a blob using billing.view", async () => {
    const anchorClicks: Array<{ href: string; download: string }> = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      anchorClicks.push({
        href: this.getAttribute("href") ?? "",
        download: this.download,
      });
    });

    renderPage(createSuperAdminAccess({ permissions: ["billing.view"] }));
    await screen.findByText("INV-001");

    fireEvent.click(
      screen.getByRole("button", { name: "Tải PDF hóa đơn INV-001" }),
    );

    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith("/superadmin/invoices/10/pdf", {
        responseType: "blob",
      }),
    );
    await waitFor(() => expect(createObjectURL).toHaveBeenCalledTimes(1));
    expect(createObjectURL.mock.calls[0][0]).toBeInstanceOf(Blob);
    expect(anchorClicks).toEqual([{ href: "blob:invoice-pdf", download: "INV-001.pdf" }]);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:invoice-pdf");
  });

  it("hides the page and PDF action without billing.view", async () => {
    renderPage(createSuperAdminAccess({ permissions: ["platform.view"] }));

    expect(
      await screen.findByText(/Bạn không có quyền xem hóa đơn nền tảng/),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Tải PDF hóa đơn/ })).toBeNull();
    expect(api.get).not.toHaveBeenCalled();
  });
  it("filters invoices by cancelled status", async () => {
    renderPage();
    await screen.findByText("INV-001");

    expect(screen.getByRole("option", { name: "Đã hủy" })).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Trạng thái"), {
      target: { value: "cancelled" },
    });

    await waitFor(() => {
      const lastCall = vi
        .mocked(api.get)
        .mock.calls.filter(([url]) => url === "/superadmin/invoices")
        .at(-1);
      expect(lastCall?.[1]).toMatchObject({
        params: expect.objectContaining({ status: "cancelled", page: 1 }),
      });
    });
  });

  it("cancels a pending invoice from a confirmation showing its number and refreshes the list", async () => {
    const pendingRow = { ...invoiceRow, status: "pending" };
    let listRequests = 0;
    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url === "/superadmin/invoices") {
        listRequests += 1;
        return Promise.resolve({
          data: {
            data: [listRequests === 1 ? pendingRow : { ...pendingRow, status: "cancelled" }],
          },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });
    vi.mocked(api.post).mockResolvedValue({
      data: { data: { ...pendingRow, status: "cancelled" } },
    } as never);

    renderPage();
    await screen.findByText("INV-001");

    fireEvent.click(screen.getByRole("button", { name: "Hủy hóa đơn" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Hủy hóa đơn INV-001")).toBeTruthy();
    expect(within(dialog).getByText(/Hóa đơn INV-001/)).toBeTruthy();

    fireEvent.click(within(dialog).getByRole("button", { name: "Hủy hóa đơn" }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/superadmin/invoices/10/cancel"),
    );
    await waitFor(() => expect(listRequests).toBe(2));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    const table = screen.getByRole("table");
    expect(within(table).getByText("Đã hủy")).toBeTruthy();
  });  it("hides cancel for non-pending invoices and users without billing.manage", async () => {
    const pendingRow = { ...invoiceRow, status: "pending" };
    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url === "/superadmin/invoices") {
        return Promise.resolve({ data: { data: [pendingRow] } });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    renderPage(createSuperAdminAccess({ permissions: ["billing.view"] }));
    await screen.findByText("INV-001");
    expect(screen.queryByRole("button", { name: "Hủy hóa đơn" })).toBeNull();
  });

  it("shows cancel only for pending invoices when billing.manage is granted", async () => {
    renderPage(createSuperAdminAccess({ permissions: ["billing.view", "billing.manage"] }));
    await screen.findByText("INV-001");
    expect(screen.queryByRole("button", { name: "Hủy hóa đơn" })).toBeNull();
  });

  it("hides the create invoice action from billing managers while keeping other actions", async () => {
    renderPage(createSuperAdminAccess({ permissions: ["billing.view", "billing.manage"] }));
    await screen.findByText("INV-001");

    expect(screen.queryByRole("button", { name: "Tạo hóa đơn" })).toBeNull();
    expect(screen.getByRole("button", { name: "Làm mới" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Tải PDF hóa đơn INV-001" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Đối soát" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Hoàn phí" })).toBeTruthy();
  });
});
