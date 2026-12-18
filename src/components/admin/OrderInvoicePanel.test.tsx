import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import OrderInvoicePanel from "@/components/admin/OrderInvoicePanel";

const accessState = vi.hoisted(() => ({
  role: "owner" as string | null,
  tenantId: "shop-a" as string | null,
  loading: false,
  permissions: ["*"] as string[],
}));

vi.mock("@/components/admin/AdminAccessProvider", () => ({
  useAdminAccess: () => ({
    ...accessState,
    can: (permission: string) =>
      accessState.permissions.includes("*") || accessState.permissions.includes(permission),
  }),
}));

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const invoice = {
  id: 7,
  order_id: 42,
  invoice_number: "HD-0007",
  status: "issued",
  kind: "slip",
  sandbox: false,
  paid_amount: 0,
  outstanding_amount: 360000,
  total_amount: 360000,
};

const stubBlobApis = () => {
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: vi.fn(() => "blob:mock-invoice"),
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    value: vi.fn(),
  });
  vi.spyOn(window, "open").mockImplementation(() => null);
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.mocked(api.get).mockReset();
  vi.mocked(api.post).mockReset();
});

beforeEach(() => {
  accessState.role = "owner";
  accessState.tenantId = "shop-a";
  accessState.loading = false;
  accessState.permissions = ["*"];
});

describe("OrderInvoicePanel", () => {
  it("issues an invoice once for the order and prevents double submission", async () => {
    accessState.permissions = ["invoices.view", "invoices.create"];
    vi.mocked(api.get).mockResolvedValue({ data: { data: [], meta: {} } } as never);

    let resolvePost: ((value: unknown) => void) | undefined;
    vi.mocked(api.post).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvePost = resolve;
        }) as never,
    );

    render(<OrderInvoicePanel order={{ id: 42, order_number: "ORD-42" }} />);

    const button = screen.getByRole("button", { name: "Xuất hóa đơn" });
    fireEvent.click(button);
    fireEvent.click(button);

    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post).toHaveBeenCalledWith("/admin/invoices", { order_id: 42 });

    resolvePost?.({ data: { data: invoice } });
    expect(await screen.findByText("HD-0007")).toBeTruthy();
    expect(screen.getByText("Đã xuất")).toBeTruthy();
    expect(screen.getByText("Phiếu bán hàng")).toBeTruthy();
    expect(screen.getByText(/Còn phải thu/)).toBeTruthy();
  });

  it("opens the authenticated print view as a blob using the selected paper format", async () => {
    accessState.permissions = ["invoices.view", "invoices.print"];
    stubBlobApis();
    vi.mocked(api.get).mockResolvedValue({
      data: new Blob(["<html></html>"], { type: "text/html" }),
    } as never);

    render(
      <OrderInvoicePanel order={{ id: 42, order_number: "ORD-42", invoice }} />,
    );

    fireEvent.change(screen.getByLabelText("Khổ giấy"), { target: { value: "K80" } });
    fireEvent.click(screen.getByRole("button", { name: "Xem / in" }));

    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith(
        "/admin/invoices/7/print",
        expect.objectContaining({
          params: { format: "K80" },
          responseType: "blob",
        }),
      ),
    );
    expect(window.open).toHaveBeenCalledWith("blob:mock-invoice", "_blank", "noopener,noreferrer");
  });

  it("downloads the PDF blob for A4 without exposing the bearer token in a URL", async () => {
    accessState.permissions = ["invoices.view", "invoices.print"];
    stubBlobApis();
    vi.mocked(api.get).mockResolvedValue({
      data: new Blob(["%PDF"], { type: "application/pdf" }),
    } as never);

    render(
      <OrderInvoicePanel order={{ id: 42, order_number: "ORD-42", invoice }} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Tải PDF" }));

    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith(
        "/admin/invoices/7/pdf",
        expect.objectContaining({
          params: { format: "A4" },
          responseType: "blob",
        }),
      ),
    );
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:mock-invoice");
  });

  it("requires a void reason before posting and then updates the status", async () => {
    accessState.permissions = ["invoices.view", "invoices.void"];
    vi.mocked(api.post).mockResolvedValue({
      data: { data: { ...invoice, status: "voided", void_reason: "Sai thông tin" } },
    } as never);

    render(
      <OrderInvoicePanel order={{ id: 42, order_number: "ORD-42", invoice }} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Hủy hóa đơn" }));
    const dialog = await screen.findByRole("dialog");

    fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận hủy hóa đơn" }));
    expect(await within(dialog).findByText("Vui lòng nhập lý do hủy hóa đơn.")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText("Lý do hủy"), {
      target: { value: "  Sai thông tin  " },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận hủy hóa đơn" }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/admin/invoices/7/void", {
        reason: "Sai thông tin",
      }),
    );
    expect(await screen.findByText("Đã hủy")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Hủy hóa đơn" })).toBeNull();
  });

  it("does not offer create, print or void actions to a view-only member", async () => {
    accessState.permissions = ["invoices.view"];
    vi.mocked(api.get).mockResolvedValue({ data: { data: [], meta: {} } } as never);

    render(<OrderInvoicePanel order={{ id: 42, order_number: "ORD-42" }} />);

    expect(screen.queryByRole("button", { name: "Xuất hóa đơn" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Xem / in" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Tải PDF" })).toBeNull();
  });
});
