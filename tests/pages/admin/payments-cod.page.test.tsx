import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import AdminCodSettlementsPage from "@/app/(app)/admin/payments/cod/page";

const accessState = vi.hoisted(() => ({
  role: "owner" as string | null,
  tenantId: "shop-a" as string | null,
  loading: false,
  permissions: ["*"] as string[],
}));

vi.mock("@/components/admin/AdminAccessProvider", async () =>
  (await import("../../support/test-mocks")).createPermissionsAccessMockModule(accessState),
);
vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule(["get", "post"]),
);
vi.mock("sonner", async () =>
  (await import("../../support/test-mocks")).createSonnerMockModule(["success", "error"]),
);

const settlement = {
  id: 5,
  status: "discrepancy",
  reference: "BANK-COD-SHORT",
  note: "Thiếu tiền",
  expected_dong: 250000,
  received_dong: 240000,
  difference_dong: -10000,
  created_at: "2026-12-01T09:00:00Z",
  items: [
    {
      id: 1,
      order_id: 41,
      order_number: "ORD-C41",
      expected_dong: 100000,
      matched_dong: 0,
      difference_dong: 100000,
      status: "discrepancy",
    },
  ],
};

const mockGets = () => {
  vi.mocked(api.get).mockImplementation(async (url: string) => {
    if (url === "/admin/cod-settlements") {
      return {
        data: {
          data: [settlement],
          meta: { current_page: 1, last_page: 1, per_page: 15, total: 1 },
        },
      } as never;
    }
    if (url === "/admin/orders") {
      return {
        data: {
          data: [
            { id: 42, order_number: "ORD-C42", payment_method: "cod" },
            { id: 43, order_number: "ORD-OTHER", payment_method: "vnpay" },
          ],
          meta: {},
        },
      } as never;
    }
    if (url === "/admin/orders/42") {
      return {
        data: {
          data: {
            id: 42,
            order_number: "ORD-C42",
            payment_method: "cod",
            customer_name: "Khách COD",
            cod: {
              pending_remittance: true,
              collected_at: "2026-12-01T08:00:00Z",
              remitted_at: null,
              collected_dong: 350000,
            },
          },
        },
      } as never;
    }
    throw new Error(`Unexpected GET ${url}`);
  });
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

describe("admin COD settlement page", () => {
  it("loads COD history and posts a batch with the manual/selected order ids", async () => {
    mockGets();
    vi.mocked(api.post).mockResolvedValue({
      data: {
        message: "Đã ghi nhận đối soát COD có chênh lệch; chưa ghi nhận tiền cho đơn.",
        data: {
          id: 6,
          status: "discrepancy",
          reference: "BANK-9",
          expected_dong: 350000,
          received_dong: 300000,
          difference_dong: -50000,
          items: [],
        },
      },
    } as never);

    render(<AdminCodSettlementsPage />, { wrapper: QueryWrapper });

    expect(await screen.findByText(/BANK-COD-SHORT/)).toBeTruthy();
    expect(screen.getAllByText("Có chênh lệch").length).toBeGreaterThan(0);
    expect(api.get).toHaveBeenCalledWith(
      "/admin/cod-settlements",
      expect.objectContaining({
        params: { page: 1 },
        headers: { "X-Tenant-Id": "shop-a" },
      }),
    );

    const checkbox = await screen.findByRole("checkbox");
    const orderLink = screen.getByRole("link", { name: "ORD-C42" });
    expect(orderLink.getAttribute("href")).toBe("/admin/orders/42");
    expect(screen.getByRole("link", { name: "ORD-C41" }).getAttribute("href")).toBe("/admin/orders/41");
    // Clicking the order link should not toggle its separate COD checkbox.
    orderLink.addEventListener("click", event => event.preventDefault(), { once: true });
    fireEvent.click(orderLink);
    expect((checkbox as HTMLInputElement).checked).toBe(false);
    fireEvent.click(checkbox);
    expect((screen.getByLabelText("Mã đơn COD (cách nhau dấu phẩy)") as HTMLInputElement).value).toBe(
      "42",
    );

    fireEvent.change(screen.getByLabelText("Số tiền thực nhận (VND)"), {
      target: { value: "300.000" },
    });
    fireEvent.change(screen.getByLabelText("Mã chứng từ"), {
      target: { value: "BANK-9" },
    });
    fireEvent.change(screen.getByLabelText("Ghi chú (tùy chọn)"), {
      target: { value: "Đợt test" },
    });

    expect(await screen.findByText(/Chênh lệch tạm tính/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Ghi nhận đợt đối soát" }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/admin/cod-settlements", {
        order_ids: [42],
        received_amount: 300000,
        reference: "BANK-9",
        note: "Đợt test",
      }),
    );

    const result = await screen.findByTestId("cod-settlement-result");
    expect(within(result).getByText(/Chênh lệch/)).toBeTruthy();
    expect(result.textContent).toContain("50.000");
    expect(result.textContent).toContain("Có chênh lệch");
  });

  it("validates order ids, received amount and reference before posting", async () => {
    mockGets();

    render(<AdminCodSettlementsPage />, { wrapper: QueryWrapper });
    await screen.findByText(/BANK-COD-SHORT/);

    fireEvent.click(screen.getByRole("button", { name: "Ghi nhận đợt đối soát" }));

    expect(
      await screen.findByText("Vui lòng chọn hoặc nhập ít nhất một đơn COD."),
    ).toBeTruthy();
    expect(
      await screen.findByText("Số tiền thực nhận phải là số nguyên VND không âm."),
    ).toBeTruthy();
    expect(await screen.findByText("Vui lòng nhập mã chứng từ đối soát.")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("is restricted to owner/admin roles", () => {
    mockGets();
    accessState.role = "staff";

    render(<AdminCodSettlementsPage />, { wrapper: QueryWrapper });

    expect(
      screen.getByText("Chỉ chủ cửa hàng hoặc quản trị viên được đối soát COD theo đợt."),
    ).toBeTruthy();
    expect(api.get).not.toHaveBeenCalled();
  });

  it("allows the admin role to load COD settlements", async () => {
    mockGets();
    accessState.role = "admin";

    render(<AdminCodSettlementsPage />, { wrapper: QueryWrapper });

    expect(await screen.findByText(/BANK-COD-SHORT/)).toBeTruthy();
    expect(api.get).toHaveBeenCalledWith(
      "/admin/cod-settlements",
      expect.objectContaining({ headers: { "X-Tenant-Id": "shop-a" } }),
    );
  });

  it("keeps form values, maps 422 field errors and allows retrying", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockGets();
    vi.mocked(api.post)
      .mockRejectedValueOnce({
        response: {
          status: 422,
          data: {
            message: "Dữ liệu không hợp lệ",
            errors: {
              order_ids: ["Đơn không hợp lệ"],
              received_amount: ["Số tiền lỗi"],
              reference: ["Mã chứng từ lỗi"],
              note: ["Ghi chú lỗi"],
            },
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          message: "Đã ghi nhận.",
          data: {
            id: 6,
            status: "matched",
            expected_dong: 350000,
            received_dong: 350000,
            difference_dong: 0,
            items: [],
          },
        },
      } as never);

    render(<AdminCodSettlementsPage />, { wrapper: QueryWrapper });
    await screen.findByText(/BANK-COD-SHORT/);

    fireEvent.click(await screen.findByRole("checkbox"));
    fireEvent.change(screen.getByLabelText("Số tiền thực nhận (VND)"), {
      target: { value: "350000" },
    });
    fireEvent.change(screen.getByLabelText("Mã chứng từ"), {
      target: { value: "BANK-ERR" },
    });
    fireEvent.change(screen.getByLabelText("Ghi chú (tùy chọn)"), {
      target: { value: "Giữ nguyên" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Ghi nhận đợt đối soát" }));

    expect(await screen.findByText("Đơn không hợp lệ")).toBeTruthy();
    expect(screen.getByText("Số tiền lỗi")).toBeTruthy();
    expect(screen.getByText("Mã chứng từ lỗi")).toBeTruthy();
    expect(screen.getByText("Ghi chú lỗi")).toBeTruthy();
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("cod-settlement-result")).toBeNull();
    expect(
      (screen.getByLabelText("Mã đơn COD (cách nhau dấu phẩy)") as HTMLInputElement).value,
    ).toBe("42");
    expect(
      (screen.getByLabelText("Số tiền thực nhận (VND)") as HTMLInputElement).value,
    ).toBe("350000");
    expect((screen.getByLabelText("Mã chứng từ") as HTMLInputElement).value).toBe("BANK-ERR");
    expect((screen.getByLabelText("Ghi chú (tùy chọn)") as HTMLTextAreaElement).value).toBe(
      "Giữ nguyên",
    );
    expect(
      (screen.getByRole("button", { name: "Ghi nhận đợt đối soát" }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Ghi nhận đợt đối soát" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(await screen.findByTestId("cod-settlement-result")).toBeTruthy();
  });

  it("ignores a duplicate submit while the batch request is in flight", async () => {
    mockGets();
    let resolvePost: (value: unknown) => void = () => {};
    vi.mocked(api.post).mockReturnValue(
      new Promise((resolve) => {
        resolvePost = resolve;
      }) as never,
    );

    render(<AdminCodSettlementsPage />, { wrapper: QueryWrapper });
    await screen.findByText(/BANK-COD-SHORT/);

    fireEvent.click(await screen.findByRole("checkbox"));
    fireEvent.change(screen.getByLabelText("Số tiền thực nhận (VND)"), {
      target: { value: "350000" },
    });
    fireEvent.change(screen.getByLabelText("Mã chứng từ"), {
      target: { value: "BANK-DUP" },
    });

    const form = document.querySelector("form") as HTMLFormElement;
    fireEvent.submit(form);
    fireEvent.submit(form);

    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post).toHaveBeenCalledWith("/admin/cod-settlements", {
      order_ids: [42],
      received_amount: 350000,
      reference: "BANK-DUP",
    });

    resolvePost({
      data: {
        message: "Đã ghi nhận.",
        data: {
          id: 6,
          status: "matched",
          expected_dong: 350000,
          received_dong: 350000,
          difference_dong: 0,
          items: [],
        },
      },
    });

    expect(await screen.findByTestId("cod-settlement-result")).toBeTruthy();
    expect(api.post).toHaveBeenCalledTimes(1);
  });
});
