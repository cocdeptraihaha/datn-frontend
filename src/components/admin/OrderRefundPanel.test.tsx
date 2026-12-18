import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import OrderRefundPanel from "@/components/admin/OrderRefundPanel";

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

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: { href: string; children: ReactNode } & Record<string, unknown>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const baseOrder = {
  id: 11,
  order_number: "ORD-11",
  financial_status: "paid",
  grand_total: 360000,
  returns: [{ id: 5, reason: "Lỗi kéo khóa" }],
  refunds: [],
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.mocked(api.post).mockReset();
});

beforeEach(() => {
  accessState.role = "owner";
  accessState.tenantId = "shop-a";
  accessState.loading = false;
  accessState.permissions = ["*"];
});

describe("OrderRefundPanel", () => {
  it("submits a partial refund with the optional return link and shows the new request", async () => {
    vi.mocked(api.post).mockResolvedValue({
      data: {
        data: {
          id: 3,
          order_id: 11,
          order_number: "ORD-11",
          amount_dong: 100000,
          reason: "Khách trả một phần",
          status: "pending",
          return_id: 5,
        },
      },
    } as never);

    render(<OrderRefundPanel order={baseOrder} />);

    fireEvent.click(screen.getByRole("button", { name: "Yêu cầu hoàn tiền" }));
    const dialog = await screen.findByRole("dialog");
    expect(
      (within(dialog).getByLabelText("Số tiền hoàn (VND)") as HTMLInputElement).value,
    ).toBe("360.000");

    fireEvent.change(within(dialog).getByLabelText("Số tiền hoàn (VND)"), {
      target: { value: "100.000" },
    });
    fireEvent.change(within(dialog).getByLabelText("Lý do hoàn tiền"), {
      target: { value: "  Khách trả một phần  " },
    });
    fireEvent.change(within(dialog).getByLabelText("Liên kết trả hàng (tùy chọn)"), {
      target: { value: "5" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Gửi yêu cầu" }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/admin/orders/11/refunds", {
        amount: 100000,
        reason: "Khách trả một phần",
        return_id: 5,
      }),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await screen.findByText("Chờ duyệt")).toBeTruthy();
    expect(screen.getByText(/100\.000/)).toBeTruthy();
  });

  it("rejects an over-limit amount and a missing reason without posting", async () => {
    render(<OrderRefundPanel order={baseOrder} />);
    fireEvent.click(screen.getByRole("button", { name: "Yêu cầu hoàn tiền" }));
    const dialog = await screen.findByRole("dialog");

    fireEvent.change(within(dialog).getByLabelText("Số tiền hoàn (VND)"), {
      target: { value: "400000" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Gửi yêu cầu" }));

    expect(await within(dialog).findByText(/Số tiền không được vượt quá/)).toBeTruthy();
    expect(await within(dialog).findByText("Vui lòng nhập lý do hoàn tiền.")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("keeps the dialog open and maps a server 422 onto the fields", async () => {
    vi.mocked(api.post).mockRejectedValue({
      response: {
        status: 422,
        data: {
          message: "Số tiền hoàn vượt quá số tiền đã thu còn có thể hoàn.",
          errors: { amount: ["Số tiền hoàn vượt quá số tiền đã thu còn có thể hoàn."] },
        },
      },
    } as never);

    render(<OrderRefundPanel order={baseOrder} />);
    fireEvent.click(screen.getByRole("button", { name: "Yêu cầu hoàn tiền" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Lý do hoàn tiền"), {
      target: { value: "Hoàn một phần" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Gửi yêu cầu" }));

    expect(
      await within(dialog).findByText("Số tiền hoàn vượt quá số tiền đã thu còn có thể hoàn."),
    ).toBeTruthy();
    expect(screen.getByRole("dialog")).toBe(dialog);
  });

  it("hides the request action without update permission or before payment", () => {
    accessState.permissions = ["orders.view"];
    const { rerender } = render(<OrderRefundPanel order={baseOrder} />);
    expect(screen.queryByRole("button", { name: "Yêu cầu hoàn tiền" })).toBeNull();

    accessState.permissions = ["*"];
    rerender(<OrderRefundPanel order={{ ...baseOrder, financial_status: "pending" }} />);
    expect(screen.queryByRole("button", { name: "Yêu cầu hoàn tiền" })).toBeNull();
  });
});
