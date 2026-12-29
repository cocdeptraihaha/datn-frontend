import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AfterSalesForm from "@/features/storefront/after-sales/AfterSalesForm";
import type { AfterSalesOptions } from "@/lib/afterSalesApi";
import { formatMoney } from "@/lib/format";

const options: AfterSalesOptions = {
  can_request: true,
  eligible_types: ["exchange", "return_refund", "refund_only"],
  refundable_dong: 200000,
  returnable_items: [
    {
      order_item_id: 1,
      product_name: "Áo",
      variant_title: "Đỏ / M",
      purchased_quantity: 1,
      available_quantity: 1,
      line_paid_dong: 200000,
      exchange_options: [
        {
          variant_id: 2,
          label: "Đỏ / L",
          available_quantity: 1,
        },
        {
          variant_id: 3,
          label: "Xanh / M",
          available_quantity: 0,
        },
      ],
    },
  ],
  addresses: [
    {
      id: "a1",
      name: "Nguyễn A",
      phone: "0909000111",
      street: "1 Lê Lợi",
      ward: "Bến Thành",
      city: "TP.HCM",
      province_code: 79,
      ward_code: 26743,
      is_default: true,
    },
  ],
};

const renderForm = (overrides?: Partial<AfterSalesOptions>) => {
  const onSubmit = vi.fn();
  const { container } = render(
    <AfterSalesForm
      orderNumber="ORD-1"
      options={{ ...options, ...overrides }}
      submitting={false}
      onSubmit={onSubmit}
      onCancel={vi.fn()}
    />,
  );
  return { onSubmit, container };
};

const makeFile = (name: string, type: string, size?: number) => {
  const file = new File(["x"], name, { type });
  if (size !== undefined) {
    Object.defineProperty(file, "size", { value: size });
  }
  return file;
};

const imageInput = (container: HTMLElement) =>
  container.querySelector(
    'input[type="file"][accept="image/*"]',
  ) as HTMLInputElement;

const videoInput = (container: HTMLElement) =>
  container.querySelector(
    'input[type="file"][accept="video/*"]',
  ) as HTMLInputElement;

describe("after-sales form", () => {
  beforeEach(() => {
    if (!URL.createObjectURL) {
      Object.defineProperty(URL, "createObjectURL", {
        writable: true,
        value: vi.fn(() => "blob:mock"),
      });
    } else {
      URL.createObjectURL = vi.fn(() => "blob:mock");
    }
    if (!URL.revokeObjectURL) {
      Object.defineProperty(URL, "revokeObjectURL", {
        writable: true,
        value: vi.fn(),
      });
    } else {
      URL.revokeObjectURL = vi.fn();
    }
  });
  afterEach(cleanup);

  it("keeps net unit prices visible and sums only the selected quantity", () => {
    const paidItem = { ...options.returnable_items![0], purchased_quantity: 2, available_quantity: 2 };
    const freeItem = { ...options.returnable_items![0], order_item_id: 2, product_name: "Free gift", line_paid_dong: 0 };
    renderForm({ returnable_items: [paidItem, freeItem] });
    const paidCheckbox = screen.getByRole("checkbox", { name: "Áo (Đỏ / M)" });
    const freeCheckbox = screen.getByRole("checkbox", { name: /Free gift/ });
    const paidRow = within(paidCheckbox.closest("li")!);
    const freeRow = within(freeCheckbox.closest("li")!);
    const total = () => screen.getByText(/^Tổng giá trị sản phẩm đã chọn:/);
    expect(paidRow.getByText("/ sp").parentElement?.textContent).toBe(formatMoney(100000) + "/ sp");
    expect(freeRow.getByText("/ sp").parentElement?.textContent).toBe(formatMoney(0) + "/ sp");
    expect(total().textContent).toContain(formatMoney(0));
    fireEvent.click(paidCheckbox);
    expect(total().textContent).toContain(formatMoney(100000));
    fireEvent.click(paidRow.getByRole("button", {name: /Tăng số lượng/}));
    expect(total().textContent).toContain(formatMoney(200000));
    expect(paidRow.getByText("/ sp").parentElement?.textContent).toBe(formatMoney(100000) + "/ sp");
    fireEvent.click(freeCheckbox);
    expect(total().textContent).toContain(formatMoney(200000));
    expect(freeRow.getByText("/ sp").parentElement?.textContent).toBe(formatMoney(0) + "/ sp");
    fireEvent.click(paidCheckbox);
    expect(total().textContent).toContain(formatMoney(0));
    expect(paidRow.getByText("/ sp").parentElement?.textContent).toBe(formatMoney(100000) + "/ sp");
  });

  it("changes reason options per selected type", () => {
    renderForm();

    fireEvent.click(screen.getByRole("radio", { name: "Đổi hàng" }));
    const reason = screen.getByLabelText("Lý do") as HTMLSelectElement;
    expect(
      Array.from(reason.options).map((option) => option.textContent),
    ).toEqual([
      "Chọn lý do",
      "Không vừa kích thước",
      "Giao sai sản phẩm",
      "Sản phẩm bị lỗi",
      "Lý do khác",
    ]);

    fireEvent.click(
      screen.getByRole("radio", { name: "Hoàn tiền không cần trả hàng" }),
    );
    expect(
      Array.from(reason.options).map((option) => option.textContent),
    ).toEqual([
      "Chọn lý do",
      "Giao thiếu hàng",
      "Sản phẩm bị lỗi",
      "Không đúng mô tả",
      "Lý do khác",
    ]);
  });

  it("shows only the conditional fields for the selected request type", () => {
    renderForm();

    expect(screen.queryByText("Vui lòng chọn lý do.")).toBeNull();
    expect(
      screen.queryByText("Chọn ít nhất một sản phẩm để xử lý."),
    ).toBeNull();
    expect(screen.queryByText("Vui lòng chọn ngân hàng.")).toBeNull();
    expect(
      screen.queryByText("Vui lòng xác nhận thông tin đã cung cấp."),
    ).toBeNull();
    expect(screen.getByText("Số tiền yêu cầu hoàn")).toBeTruthy();
    expect(screen.getByText("Tài khoản nhận tiền")).toBeTruthy();
    expect(screen.queryByLabelText("Địa chỉ nhận hàng")).toBeNull();

    fireEvent.click(screen.getByRole("radio", { name: "Đổi hàng" }));
    expect(screen.getByLabelText("Địa chỉ nhận hàng")).toBeTruthy();
    expect(screen.queryByText("Số tiền yêu cầu hoàn")).toBeNull();
    expect(screen.queryByText("Tài khoản nhận tiền")).toBeNull();
    expect(screen.queryByLabelText("Ngân hàng")).toBeNull();

    fireEvent.click(
      screen.getByRole("radio", { name: "Hoàn tiền không cần trả hàng" }),
    );
    expect(screen.getByText("Số tiền yêu cầu hoàn")).toBeTruthy();
    expect(screen.getByText("Tài khoản nhận tiền")).toBeTruthy();
    expect(screen.queryByLabelText("Địa chỉ nhận hàng")).toBeNull();
  });

  it("limits type choices to eligible types and uses provided reason codes", () => {
    renderForm({
      eligible_types: ["refund_only"],
      reason_codes: { refund_only: ["missing_item", "other"] },
    });
    expect(screen.getByRole("radio", { name: "Hoàn tiền không cần trả hàng" })).toBeTruthy();
    expect(screen.queryByRole("radio", { name: "Đổi hàng" })).toBeNull();
    const reason = screen.getByLabelText("Lý do") as HTMLSelectElement;
    expect(Array.from(reason.options).map((option) => option.textContent)).toEqual([
      "Chọn lý do",
      "Giao thiếu hàng",
      "Lý do khác",
    ]);
  });

  it("previews and removes selected images and enforces image count and size limits", () => {
    const { container } = renderForm();
    const input = imageInput(container);

    const first = makeFile("anh-1.png", "image/png");
    fireEvent.change(input, { target: { files: [first] } });
    expect(screen.getByAltText("Ảnh minh chứng 1")).toBeTruthy();
    expect(URL.createObjectURL).toHaveBeenCalled();

    const five = Array.from({ length: 4 }, (_, index) =>
      makeFile(`anh-${index + 2}.png`, "image/png"),
    );
    fireEvent.change(input, { target: { files: five } });
    expect(screen.getAllByAltText(/Ảnh minh chứng \d+/)).toHaveLength(5);
    expect(screen.getByText(/Thêm ảnh \(5\/5\)/)).toBeTruthy();

    const sixth = makeFile("anh-6.png", "image/png");
    fireEvent.change(input, { target: { files: [sixth] } });
    expect(screen.getByText("Chỉ được tải tối đa 5 hình ảnh.")).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", { name: "Xóa ảnh minh chứng 1" }),
    );
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:mock");
    expect(screen.queryByAltText("Ảnh minh chứng 5")).toBeNull();

    const oversized = makeFile("to.png", "image/png", 6 * 1024 * 1024);
    fireEvent.change(input, { target: { files: [oversized] } });
    expect(screen.getByText(/vượt quá giới hạn 5\.0 MB/)).toBeTruthy();
  });

  it("allows a single video preview and rejects a second or oversized video", () => {
    const { container } = renderForm();
    const input = videoInput(container);
    const video = makeFile("clip.mp4", "video/mp4", 1024);
    fireEvent.change(input, { target: { files: [video] } });
    expect(
      screen.getByRole("button", { name: "Xóa video minh chứng" }),
    ).toBeTruthy();
    expect(
      (
        screen.getByRole("button", {
          name: /Thêm video/,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);

    fireEvent.click(
      screen.getByRole("button", { name: "Xóa video minh chứng" }),
    );
    expect(
      screen.queryByRole("button", { name: "Xóa video minh chứng" }),
    ).toBeNull();

    const big = makeFile("big.mp4", "video/mp4", 31 * 1024 * 1024);
    fireEvent.change(input, { target: { files: [big] } });
    expect(screen.getByText(/vượt quá giới hạn 30\.0 MB/)).toBeTruthy();
  });

  it("submits a custom refund amount and reason note when all details are valid", () => {
    const { onSubmit } = renderForm();
    fireEvent.click(
      screen.getByRole("radio", { name: "Hoàn tiền không cần trả hàng" }),
    );
    fireEvent.change(screen.getByLabelText("Lý do"), {
      target: { value: "other" },
    });
    fireEvent.change(screen.getByLabelText("Nhập lý do khác"), {
      target: { value: "Thiếu quà tặng" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: "Áo (Đỏ / M)" }));
    fireEvent.click(screen.getByRole("radio", { name: "Tự nhập số tiền" }));
    fireEvent.change(screen.getByLabelText("Số tiền hoàn (VND)"), {
      target: { value: "120.000" },
    });
    fireEvent.change(screen.getByLabelText("Ngân hàng"), {
      target: { value: "ACB" },
    });
    fireEvent.change(screen.getByLabelText("Số tài khoản"), {
      target: { value: "123456" },
    });
    fireEvent.change(screen.getByLabelText("Tên chủ tài khoản"), {
      target: { value: "NGUYEN VAN A" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: /Tôi xác nhận/ }));
    fireEvent.click(screen.getByRole("button", { name: "Gửi yêu cầu" }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "refund_only",
        reason_code: "other",
        reason_note: "Thiếu quà tặng",
        items: [{ order_item_id: 1, quantity: 1 }],
        amount_mode: "custom",
        custom_amount_dong: 120000,
        bank_name: "ACB",
        bank_account_number: "123456",
        bank_account_holder: "NGUYEN VAN A",
        confirmed_responsibility: true,
      }),
      { images: [], video: null },
    );
  });

  it("blocks custom amounts above the selected value and shows the max", () => {
    renderForm();
    fireEvent.click(screen.getByRole("checkbox", { name: "Áo (Đỏ / M)" }));
    fireEvent.click(screen.getByRole("radio", { name: "Tự nhập số tiền" }));
    fireEvent.change(screen.getByLabelText("Số tiền hoàn (VND)"), {
      target: { value: "250000" },
    });
    expect(screen.getByText(/Số tiền hoàn tối đa: 200\.000/)).toBeTruthy();
    expect(
      screen.getByText("Số tiền hoàn vượt quá mức tối đa cho phép."),
    ).toBeTruthy();
    expect(
      (screen.getByRole("button", { name: "Gửi yêu cầu" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });

  it("hides out-of-stock exchange variants and sends the shipping address object", () => {
    const { onSubmit } = renderForm();
    fireEvent.click(screen.getByRole("radio", { name: "Đổi hàng" }));
    fireEvent.change(screen.getByLabelText("Lý do"), {
      target: { value: "size_mismatch" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: "Áo (Đỏ / M)" }));
    const select = screen.getByLabelText("Phân loại muốn đổi") as HTMLSelectElement;
    expect(Array.from(select.options).map((option) => option.textContent)).toEqual([
      "Chọn phân loại",
      "Đỏ / L",
    ]);
    fireEvent.change(select, { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText("Địa chỉ nhận hàng"), {
      target: { value: "a1" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: /Tôi xác nhận/ }));
    fireEvent.click(screen.getByRole("button", { name: "Gửi yêu cầu" }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "exchange",
        reason_code: "size_mismatch",
        items: [
          { order_item_id: 1, quantity: 1, replacement_variant_id: "2" },
        ],
        shipping_address: {
          street: "1 Lê Lợi",
          city: "TP.HCM",
          ward: "Bến Thành",
          province_code: 79,
          ward_code: 26743,
          name: "Nguyễn A",
          phone: "0909000111",
        },
        confirmed_responsibility: true,
      }),
      { images: [], video: null },
    );
    const payload = onSubmit.mock.calls[0][0] as Record<string, unknown>;
    expect(payload.bank_name).toBeUndefined();
  });
});
