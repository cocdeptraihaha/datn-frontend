import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import DiscountsPage from "@/app/(app)/admin/discounts/page";

vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule(["get", "post", "put", "delete"], {
    tenantIdKey: true,
  }),
);
vi.mock("sonner", async () =>
  (await import("../../support/test-mocks")).createSonnerMockModule(["error", "success"]),
);

const initialDiscounts = [
  {
    id: 1,
    code: "WELCOME",
    type: "percentage",
    value: "10.00",
    min_requirement: null,
    usage_limit: null,
    start_date: null,
    end_date: null,
  },
];

afterEach(cleanup);

const openDialog = async () => {
  fireEvent.click(screen.getByRole("button", { name: /Tạo mã giảm giá/ }));
  return screen.findByRole("dialog");
};

describe("discount creation validation", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.get).mockResolvedValue({ data: { data: initialDiscounts } });
  });

  it("blocks an invalid percentage with inline errors and never posts", async () => {
    render(<DiscountsPage />, { wrapper: QueryWrapper });
    await screen.findByText("WELCOME");

    await openDialog();

    fireEvent.change(screen.getByLabelText("Mã code"), { target: { value: "SUMMER" } });
    fireEvent.change(screen.getByLabelText("Mức giảm"), { target: { value: "150" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu mã giảm giá" }));

    expect(await screen.findByText("Phần trăm giảm tối đa là 100%.")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("rejects a blank code without posting", async () => {
    render(<DiscountsPage />, { wrapper: QueryWrapper });
    await screen.findByText("WELCOME");

    await openDialog();
    fireEvent.change(screen.getByLabelText("Mức giảm"), { target: { value: "10" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu mã giảm giá" }));

    expect(await screen.findByText("Vui lòng nhập mã giảm giá.")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("submits a valid form with zero minimum order preserved and blank optional fields as null", async () => {
    const saved = { ...initialDiscounts[0], id: 9, code: "SUMMER", value: "10.00" };
    vi.mocked(api.post).mockResolvedValue({ data: { data: saved } });

    render(<DiscountsPage />, { wrapper: QueryWrapper });
    await screen.findByText("WELCOME");

    await openDialog();
    const clearButtons = screen.getAllByRole("button", { name: "Xóa ngày" });
    fireEvent.click(clearButtons[0]);
    fireEvent.click(screen.getAllByRole("button", { name: "Xóa ngày" })[0]);
    fireEvent.change(screen.getByLabelText("Mã code"), { target: { value: "summer" } });
    fireEvent.change(screen.getByLabelText("Mức giảm"), { target: { value: "10.5" } });
    fireEvent.change(screen.getByLabelText("Đơn hàng tối thiểu (VND)"), { target: { value: "0" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu mã giảm giá" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith("/admin/discounts", {
      code: "SUMMER",
      type: "percentage",
      value: 10.5,
      min_requirement: 0,
      usage_limit: null,
      usage_limit_per_customer: null,
      start_date: null,
      end_date: null,
    });
  });

  it("submits the per-customer limit and explains the contact limit", async () => {
    const saved = { ...initialDiscounts[0], id: 12, code: "MEMBER", usage_limit_per_customer: 1 };
    vi.mocked(api.post).mockResolvedValue({ data: { data: saved } });
    render(<DiscountsPage />, { wrapper: QueryWrapper });
    await screen.findByText("WELCOME");
    await openDialog();
    fireEvent.change(screen.getByLabelText("Mã code"), { target: { value: "MEMBER" } });
    fireEvent.change(screen.getByLabelText("Mức giảm"), { target: { value: "10" } });
    fireEvent.change(screen.getByLabelText("Giới hạn lượt sử dụng mỗi khách"), { target: { value: "1" } });
    expect(screen.getByText(/Có giới hạn: tính theo email hoặc số điện thoại/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Lưu mã giảm giá" }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith(
      "/admin/discounts",
      expect.objectContaining({ code: "MEMBER", usage_limit_per_customer: 1 }),
    ));
  });

  it("maps a duplicate-code 422 onto the code field and keeps the dialog values", async () => {
    const rejection = {
      response: {
        status: 422,
        data: {
          message: "The given data was invalid.",
          errors: { code: ["Mã giảm giá đã tồn tại."] },
        },
      },
    };
    vi.mocked(api.post).mockRejectedValue(rejection);

    render(<DiscountsPage />, { wrapper: QueryWrapper });
    await screen.findByText("WELCOME");

    const dialog = await openDialog();
    fireEvent.change(screen.getByLabelText("Mã code"), { target: { value: "welcome" } });
    fireEvent.change(screen.getByLabelText("Mức giảm"), { target: { value: "5" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu mã giảm giá" }));

    expect(await screen.findByText("Mã giảm giá đã tồn tại.")).toBeTruthy();
    await waitFor(() => expect(screen.getByRole("dialog")).toBeTruthy());
    expect((screen.getByLabelText("Mã code") as HTMLInputElement).value).toBe("welcome");
    expect(screen.getByRole("dialog")).toBe(dialog);
  });

  it("initializes fresh dates to VN today/tomorrow and refreshes after successful create", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-21T17:30:00Z"));
    try {
      const saved = { ...initialDiscounts[0], id: 9, code: "NEWYEAR", value: "5.00" };
      vi.mocked(api.post).mockResolvedValue({ data: { data: saved } });
      render(<DiscountsPage />, { wrapper: QueryWrapper });
      await screen.findByText("WELCOME");
      await openDialog();
      expect((screen.getByLabelText("Ngày bắt đầu") as HTMLInputElement).value).toBe("22/12/2026");
      expect((screen.getByLabelText("Ngày kết thúc") as HTMLInputElement).value).toBe("23/12/2026");

      fireEvent.change(screen.getByLabelText("Mã code"), { target: { value: "NEWYEAR" } });
      fireEvent.change(screen.getByLabelText("Mức giảm"), { target: { value: "5" } });
      vi.setSystemTime(new Date("2026-12-24T17:30:00Z"));
      fireEvent.click(screen.getByRole("button", { name: "Lưu mã giảm giá" }));

      await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
      expect(api.post).toHaveBeenCalledWith(
        "/admin/discounts",
        expect.objectContaining({
          start_date: "2026-12-22",
          end_date: "2026-12-23",
        }),
      );

      fireEvent.click(screen.getByRole("button", { name: /Tạo mã giảm giá/ }));
      expect((await screen.findByLabelText("Ngày bắt đầu") as HTMLInputElement).value).toBe(
        "25/12/2026",
      );
      expect((screen.getByLabelText("Ngày kết thúc") as HTMLInputElement).value).toBe("26/12/2026");
    } finally {
      vi.useRealTimers();
    }
  });

  it("submits masked start and end dates as yyyy-MM-dd", async () => {
    const saved = { ...initialDiscounts[0], id: 9, code: "RANGE", value: "5.00" };
    vi.mocked(api.post).mockResolvedValue({ data: { data: saved } });

    render(<DiscountsPage />, { wrapper: QueryWrapper });
    await screen.findByText("WELCOME");
    await openDialog();
    fireEvent.change(screen.getByLabelText("Mã code"), { target: { value: "RANGE" } });
    fireEvent.change(screen.getByLabelText("Mức giảm"), { target: { value: "5" } });
    fireEvent.change(screen.getByLabelText("Ngày bắt đầu"), { target: { value: "10122026" } });
    fireEvent.change(screen.getByLabelText("Ngày kết thúc"), { target: { value: "31122026" } });
    expect((screen.getByLabelText("Ngày bắt đầu") as HTMLInputElement).value).toBe("10/12/2026");
    expect((screen.getByLabelText("Ngày kết thúc") as HTMLInputElement).value).toBe("31/12/2026");
    fireEvent.click(screen.getByRole("button", { name: "Lưu mã giảm giá" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith(
      "/admin/discounts",
      expect.objectContaining({
        start_date: "2026-12-10",
        end_date: "2026-12-31",
      }),
    );
  });

  it("blocks submission when a typed date is impossible", async () => {
    render(<DiscountsPage />, { wrapper: QueryWrapper });
    await screen.findByText("WELCOME");
    await openDialog();
    fireEvent.change(screen.getByLabelText("Mã code"), { target: { value: "BAD" } });
    fireEvent.change(screen.getByLabelText("Mức giảm"), { target: { value: "5" } });
    fireEvent.change(screen.getByLabelText("Ngày bắt đầu"), { target: { value: "31022026" } });
    expect(await screen.findByText("Ngày không hợp lệ.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Lưu mã giảm giá" }));
    expect(api.post).not.toHaveBeenCalled();
  });

  it("picks a discount date from the calendar inside the dialog", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-22T03:00:00Z"));
    try {
      render(<DiscountsPage />, { wrapper: QueryWrapper });
      await screen.findByText("WELCOME");
      await openDialog();
      fireEvent.click(screen.getAllByRole("button", { name: "Mở lịch chọn ngày" })[0]);
      const popover = await screen.findByRole("dialog", { name: "Chọn ngày" });
      const day = Array.from(popover.querySelectorAll("button")).find(
        (button) => button.textContent?.trim() === "15",
      );
      fireEvent.click(day!);
      expect((screen.getByLabelText("Ngày bắt đầu") as HTMLInputElement).value).toBe("15/12/2026");
    } finally {
      vi.useRealTimers();
    }
  });

  it("rejects an end date before the start date", async () => {
    render(<DiscountsPage />, { wrapper: QueryWrapper });
    await screen.findByText("WELCOME");

    await openDialog();
    fireEvent.change(screen.getByLabelText("Mã code"), { target: { value: "RANGE" } });
    fireEvent.change(screen.getByLabelText("Mức giảm"), { target: { value: "5" } });
    fireEvent.change(screen.getByLabelText("Ngày bắt đầu"), { target: { value: "2026-12-10" } });
    fireEvent.change(screen.getByLabelText("Ngày kết thúc"), { target: { value: "2026-12-09" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu mã giảm giá" }));

    expect(
      (await screen.findAllByText("Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.")).length,
    ).toBeGreaterThan(0);
    expect(api.post).not.toHaveBeenCalled();
  });
});
