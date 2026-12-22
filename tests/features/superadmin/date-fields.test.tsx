import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import AnnouncementCreateDialog from "@/features/superadmin/announcements/AnnouncementCreateDialog";
import CouponFormDialog from "@/features/superadmin/coupons/CouponFormDialog";
import CreateInvoiceDialog from "@/features/superadmin/invoices/CreateInvoiceDialog";
import { announcementDateTime } from "@/features/superadmin/announcements/types";
import { couponDateTime, couponToForm } from "@/features/superadmin/coupons/types";

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(api.post).mockResolvedValue({ data: { data: {} } });
  vi.mocked(api.put).mockResolvedValue({ data: { data: {} } });
  vi.mocked(api.get).mockImplementation((url: string) => {
    if (url === "/superadmin/tenants") {
      return Promise.resolve({ data: { data: [{ id: "shop-a", store_name: "Shop A" }] } });
    }
    if (url === "/superadmin/plans") {
      return Promise.resolve({ data: { data: [] } });
    }
    return Promise.reject(new Error(`Unexpected GET ${url}`));
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("superadmin datetime fields", () => {
  it("submits announcement scheduled_at as UTC ISO from Vietnam wall clock", async () => {
    const onDone = vi.fn();
    render(<AnnouncementCreateDialog onClose={vi.fn()} onDone={onDone} />);

    fireEvent.change(screen.getByLabelText(/Tiêu đề/), { target: { value: "Bảo trì" } });
    fireEvent.change(screen.getByLabelText(/Nội dung/), { target: { value: "Nội dung thông báo" } });
    fireEvent.change(screen.getByLabelText(/Lên lịch phát/), {
      target: { value: "221220260830" },
    });
    expect((screen.getByLabelText(/Lên lịch phát/) as HTMLInputElement).value).toBe(
      "22/12/2026 08:30",
    );
    fireEvent.click(screen.getByRole("button", { name: "Lưu và lên lịch" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith(
      "/superadmin/announcements",
      expect.objectContaining({ scheduled_at: "2026-12-22T01:30:00.000Z" }),
    );
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("blocks announcement creation on impossible dates", async () => {
    render(<AnnouncementCreateDialog onClose={vi.fn()} onDone={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/Tiêu đề/), { target: { value: "Bảo trì" } });
    fireEvent.change(screen.getByLabelText(/Nội dung/), { target: { value: "Nội dung thông báo" } });
    fireEvent.change(screen.getByLabelText(/Lên lịch phát/), {
      target: { value: "310220260830" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Lưu/ }));

    expect(await screen.findByText("Ngày giờ không hợp lệ.")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("initializes a fresh coupon to VN today/tomorrow at 00:00 and preserves empty edit values", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-21T17:30:00Z"));
    try {
      render(<CouponFormDialog coupon={null} onClose={vi.fn()} onDone={vi.fn()} />);
      expect((screen.getByLabelText("Bắt đầu hiệu lực") as HTMLInputElement).value).toBe(
        "22/12/2026 00:00",
      );
      expect((screen.getByLabelText("Hết hạn") as HTMLInputElement).value).toBe(
        "23/12/2026 00:00",
      );
      fireEvent.change(screen.getByLabelText("Mã giảm giá *"), { target: { value: "NEW10" } });
      vi.setSystemTime(new Date("2026-12-24T17:30:00Z"));
      fireEvent.click(screen.getByRole("button", { name: "Tạo mã giảm giá" }));

      await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
      expect(api.post).toHaveBeenCalledWith(
        "/superadmin/coupons",
        expect.objectContaining({
          starts_at: "2026-12-21T17:00:00.000Z",
          expires_at: "2026-12-22T17:00:00.000Z",
        }),
      );
      await waitFor(() => {
        expect((screen.getByLabelText("Bắt đầu hiệu lực") as HTMLInputElement).value).toBe(
          "25/12/2026 00:00",
        );
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("preserves empty start/expiry values when editing an existing coupon", async () => {
    render(
      <CouponFormDialog
        coupon={{
          id: 10,
          code: "SAVE10",
          discount_type: "percent",
          value: "10",
          starts_at: null,
          expires_at: null,
          is_active: true,
        }}
        onClose={vi.fn()}
        onDone={vi.fn()}
      />,
    );
    expect((screen.getByLabelText("Bắt đầu hiệu lực") as HTMLInputElement).value).toBe("");
    expect((screen.getByLabelText("Hết hạn") as HTMLInputElement).value).toBe("");
    fireEvent.click(screen.getByRole("button", { name: "Cập nhật mã" }));

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(api.put).toHaveBeenCalledWith(
      "/superadmin/coupons/10",
      expect.objectContaining({ starts_at: null, expires_at: null }),
    );
  });

  it("blocks submit on invalid popup time and clears the error after correction", async () => {
    const coupon = {
      id: 10,
      code: "SAVE10",
      discount_type: "percent",
      value: "10",
      starts_at: "2026-12-22T01:00:00.000Z",
      expires_at: "2027-01-01T00:00:00.000Z",
      is_active: true,
    };
    render(<CouponFormDialog coupon={coupon} onClose={vi.fn()} onDone={vi.fn()} />);

    fireEvent.click(screen.getAllByRole("button", { name: "Mở lịch chọn ngày giờ" })[0]);
    const timeInput = (await screen.findByLabelText("Giờ (HH:mm)")) as HTMLInputElement;
    fireEvent.change(timeInput, { target: { value: "2500" } });
    expect(screen.getByText("Giờ không hợp lệ.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cập nhật mã" }));
    expect(api.put).not.toHaveBeenCalled();

    fireEvent.change(timeInput, { target: { value: "0930" } });
    expect(screen.queryByText("Giờ không hợp lệ.")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Cập nhật mã" }));
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(api.put).toHaveBeenCalledWith(
      "/superadmin/coupons/10",
      expect.objectContaining({ starts_at: "2026-12-22T02:30:00.000Z" }),
    );
  });

  it("keeps announcement scheduling optional and empty by default", () => {
    render(<AnnouncementCreateDialog onClose={vi.fn()} onDone={vi.fn()} />);
    expect((screen.getByLabelText(/Lên lịch phát/) as HTMLInputElement).value).toBe("");
  });

  it("round-trips coupon VN wall clock when editing and submits UTC ISO", async () => {
    const onDone = vi.fn();
    const coupon = {
      id: 10,
      code: "SAVE10",
      discount_type: "percent",
      value: "10",
      max_redemptions: null,
      starts_at: "2026-12-21T17:30:00.000Z",
      expires_at: "2026-12-22T17:30:00.000Z",
      is_active: true,
    };
    render(<CouponFormDialog coupon={coupon} onClose={vi.fn()} onDone={onDone} />);

    expect((screen.getByLabelText("Bắt đầu hiệu lực") as HTMLInputElement).value).toBe(
      "22/12/2026 00:30",
    );
    expect((screen.getByLabelText("Hết hạn") as HTMLInputElement).value).toBe(
      "23/12/2026 00:30",
    );

    fireEvent.change(screen.getByLabelText("Bắt đầu hiệu lực"), {
      target: { value: "211220260800" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Cập nhật mã" }));

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(api.put).toHaveBeenCalledWith(
      "/superadmin/coupons/10",
      expect.objectContaining({
        starts_at: "2026-12-21T01:00:00.000Z",
        expires_at: "2026-12-22T17:30:00.000Z",
      }),
    );
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("rejects a coupon expiry not after start", async () => {
    const coupon = {
      id: 10,
      code: "SAVE10",
      discount_type: "percent",
      value: "10",
      max_redemptions: null,
      starts_at: "2026-12-22T01:00:00.000Z",
      expires_at: "2026-12-22T02:00:00.000Z",
      is_active: true,
    };
    render(<CouponFormDialog coupon={coupon} onClose={vi.fn()} onDone={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Hết hạn"), {
      target: { value: "221220260800" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Cập nhật mã" }));
    expect(
      await screen.findByText("Thời điểm hết hạn phải sau thời điểm bắt đầu."),
    ).toBeTruthy();
    expect(api.put).not.toHaveBeenCalled();
  });

  it("keeps the superadmin modal open when Escape only closes the date popover", async () => {
    render(
      <CouponFormDialog
        coupon={{
          id: 10,
          code: "SAVE10",
          discount_type: "percent",
          value: "10",
          starts_at: null,
          expires_at: null,
          is_active: true,
        }}
        onClose={vi.fn()}
        onDone={vi.fn()}
      />,
      { wrapper: QueryWrapper },
    );

    fireEvent.click(screen.getAllByRole("button", { name: "Mở lịch chọn ngày giờ" })[0]);
    const popover = await screen.findByRole("dialog", { name: "Chọn ngày giờ" });
    fireEvent.keyDown(popover, { key: "Escape" });

    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Chọn ngày giờ" })).toBeNull(),
    );
    expect(screen.getByRole("dialog", { name: /Chỉnh sửa mã giảm giá/ })).toBeTruthy();
  });

  it("formats timestamps and converts coupon values in Vietnam time", () => {
    expect(announcementDateTime("2026-12-21T17:30:00.000Z")).toBe("22/12/2026 00:30");
    expect(couponDateTime("2026-12-21T17:30:00.000Z")).toBe("22/12/2026 00:30");
    const form = couponToForm({
      id: 1,
      code: "X",
      discount_type: "fixed",
      value: "100",
      starts_at: "2026-12-21T17:30:00.000Z",
      expires_at: null,
    });
    expect(form.startsAt).toBe("2026-12-22T00:30");
    expect(form.expiresAt).toBe("");
  });
});

describe("invoice date-only fields", () => {
  it("initializes fresh billing dates to VN today/tomorrow and refreshes after create", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-21T17:30:00Z"));
    try {
      render(
        <CreateInvoiceDialog initialTenantId="shop-a" onClose={vi.fn()} onDone={vi.fn()} />,
        { wrapper: QueryWrapper },
      );
      expect((screen.getByLabelText("Kỳ bắt đầu") as HTMLInputElement).value).toBe("22/12/2026");
      expect((screen.getByLabelText("Kỳ kết thúc") as HTMLInputElement).value).toBe("23/12/2026");
      vi.setSystemTime(new Date("2026-12-24T17:30:00Z"));
      fireEvent.click(screen.getByRole("button", { name: "Tạo hóa đơn" }));
      await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
      expect(api.post).toHaveBeenCalledWith(
        "/superadmin/invoices",
        expect.objectContaining({
          billing_start: "2026-12-22",
          billing_end: "2026-12-23",
        }),
      );
      await waitFor(() => {
        expect((screen.getByLabelText("Kỳ bắt đầu") as HTMLInputElement).value).toBe("25/12/2026");
      });
      expect((screen.getByLabelText("Kỳ kết thúc") as HTMLInputElement).value).toBe("26/12/2026");
    } finally {
      vi.useRealTimers();
    }
  });

  it("submits billing_start and billing_end as yyyy-MM-dd", async () => {
    const onDone = vi.fn();
    render(
      <CreateInvoiceDialog initialTenantId="shop-a" onClose={vi.fn()} onDone={onDone} />,
      { wrapper: QueryWrapper },
    );

    fireEvent.change(screen.getByLabelText("Kỳ bắt đầu"), { target: { value: "01122026" } });
    fireEvent.change(screen.getByLabelText("Kỳ kết thúc"), { target: { value: "31122026" } });
    expect((screen.getByLabelText("Kỳ bắt đầu") as HTMLInputElement).value).toBe("01/12/2026");
    expect((screen.getByLabelText("Kỳ kết thúc") as HTMLInputElement).value).toBe("31/12/2026");
    fireEvent.click(screen.getByRole("button", { name: "Tạo hóa đơn" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith(
      "/superadmin/invoices",
      expect.objectContaining({
        billing_start: "2026-12-01",
        billing_end: "2026-12-31",
      }),
    );
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("blocks invoice creation for an impossible date", async () => {
    render(
      <CreateInvoiceDialog initialTenantId="shop-a" onClose={vi.fn()} onDone={vi.fn()} />,
      { wrapper: QueryWrapper },
    );
    fireEvent.change(screen.getByLabelText("Kỳ bắt đầu"), { target: { value: "31022026" } });
    fireEvent.click(screen.getByRole("button", { name: "Tạo hóa đơn" }));
    expect(await screen.findByText("Ngày không hợp lệ.")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
  });
});
