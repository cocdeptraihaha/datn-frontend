import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import api from "@/lib/api";
import { attributeValueFormSchema } from "@/lib/merchant-form-schema";
import { QueryWrapper } from "../../support/test-utils";
import AttributesPage from "@/app/(app)/admin/variant-attributes/page";

const accessState = vi.hoisted(
  (): { can: (permission: string) => boolean } => ({
    can: () => true,
  }),
);

vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule(
    ["get", "post", "put", "delete"],
    { tenantIdKey: true },
  ),
);
vi.mock("sonner", async () =>
  (await import("../../support/test-mocks")).createSonnerMockModule([
    "error",
    "success",
    "warning",
  ]),
);
vi.mock("@/components/admin/AdminAccessProvider", async () =>
  (await import("../../support/test-mocks")).createAdminAccessMockModule(() => ({
    can: (permission: string) => accessState.can(permission),
    tenantId: "tenant-1",
    loading: false,
  })),
);

type TestAttribute = {
  id: number;
  name: string;
  code: string;
  type: string;
  values: Array<{
    id: number;
    attribute_id: number;
    value: string;
    label?: string | null;
    color_code?: string | null;
    products_count?: number;
  }>;
};

const attribute: TestAttribute = {
  id: 1,
  name: "Kích cỡ",
  code: "size",
  type: "select",
  values: [{ id: 5, attribute_id: 1, value: "M", products_count: 0 }],
};

const colorAttribute: TestAttribute = {
  id: 2,
  name: "Màu sắc",
  code: "color",
  type: "color",
  values: [
    {
      id: 10,
      attribute_id: 2,
      value: "do",
      label: "Đỏ",
      color_code: "#FF0000",
      products_count: 3,
    },
    {
      id: 11,
      attribute_id: 2,
      value: "xanh",
      label: "Xanh",
      color_code: "#00FF00",
      products_count: 0,
    },
  ],
};

const pagedAttribute: TestAttribute = {
  id: 3,
  name: "Danh sách",
  code: "list",
  type: "select",
  values: Array.from({ length: 7 }, (_, index) => ({
    id: 200 + index,
    attribute_id: 3,
    value: `Alpha ${index + 1}`,
    products_count: 0,
  })),
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

beforeEach(() => {
  vi.resetAllMocks();
  accessState.can = () => true;
  vi.mocked(api.get).mockResolvedValue({ data: { data: [attribute] } });
});

const renderPage = async (attributes: TestAttribute[] = [attribute]) => {
  vi.mocked(api.get).mockResolvedValue({ data: { data: attributes } });
  render(<AttributesPage />, { wrapper: QueryWrapper });
  await screen.findByText(attributes[0].name);
};

const openValues = (name: string) => {
  fireEvent.click(
    screen.getByRole("button", { name: `Quản lý giá trị của ${name}` }),
  );
  return screen.getByRole("dialog");
};

describe("variant attribute forms", () => {
  it("validates the attribute identity before posting", async () => {
    await renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Thêm thuộc tính" }));

    fireEvent.click(screen.getByRole("button", { name: "Tạo thuộc tính" }));

    expect(await screen.findByText("Vui lòng nhập tên hiển thị.")).toBeTruthy();
    expect(screen.getByText("Vui lòng nhập mã code.")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("creates an attribute with the chosen type", async () => {
    vi.mocked(api.post).mockResolvedValue({
      data: {
        data: { id: 2, name: "Màu", code: "color", type: "color", values: [] },
      },
    });

    await renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Thêm thuộc tính" }));
    fireEvent.change(screen.getByLabelText("Tên hiển thị *"), {
      target: { value: "Màu" },
    });
    fireEvent.change(screen.getByLabelText("Mã Code định danh *"), {
      target: { value: "color" },
    });
    fireEvent.change(screen.getByLabelText("Loại thuộc tính"), {
      target: { value: "color" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Tạo thuộc tính" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith("/admin/attributes", {
      name: "Màu",
      code: "color",
      type: "color",
    });
  });

  it("requires a value text and submits the value payload", async () => {
    vi.mocked(api.post).mockResolvedValue({
      data: { data: { id: 6, attribute_id: 1, value: "XL" } },
    });

    await renderPage();
    const dialog = openValues("Kích cỡ");
    const inDialog = within(dialog);

    fireEvent.click(inDialog.getByRole("button", { name: "Thêm giá trị" }));
    expect(await screen.findByText("Vui lòng nhập giá trị.")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();

    fireEvent.change(inDialog.getByLabelText("Giá trị (Value) *"), {
      target: { value: "XL" },
    });
    fireEvent.click(inDialog.getByRole("button", { name: "Thêm giá trị" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith("/admin/attributes/1/values", {
      value: "XL",
      label: undefined,
      color_code: undefined,
    });
  });

  it("renders compact value previews with total, overflow and manager access", async () => {
    const values = Array.from({ length: 7 }, (_, index) => ({
      id: 100 + index,
      attribute_id: 1,
      value: `tech-${index + 1}`,
      label: `Nhãn ${index + 1}`,
      products_count: 0,
    }));
    await renderPage([{ ...attribute, values }]);

    expect(screen.getByText("Nhãn 1")).toBeTruthy();
    expect(screen.queryByText("tech-1")).toBeNull();
    expect(screen.getByText("+2")).toBeTruthy();
    expect(screen.getByText("Tổng 7 giá trị")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Quản lý giá trị của Kích cỡ" }),
    ).toBeTruthy();
  });

  it("prefills edit fields, shows the affected warning and validates/saves edits", async () => {
    vi.mocked(api.put).mockResolvedValue({
      data: {
        data: {
          id: 10,
          attribute_id: 2,
          value: "do-moi",
          label: "Đỏ mới",
          color_code: "#CC0000",
          products_count: 3,
        },
      },
    });
    await renderPage([colorAttribute]);
    const dialog = openValues("Màu sắc");
    const inDialog = within(dialog);

    fireEvent.click(inDialog.getByRole("button", { name: "Sửa giá trị do" }));

    const valueInput = inDialog.getByLabelText(
      "Giá trị (Value) *",
    ) as HTMLInputElement;
    const labelInput = inDialog.getByLabelText("Nhãn (Label)") as HTMLInputElement;
    const colorInput = inDialog.getByLabelText(
      "Mã màu Hex (Color Code)",
    ) as HTMLInputElement;
    const colorPicker = inDialog.getByLabelText("Chọn màu") as HTMLInputElement;
    expect(valueInput.value).toBe("do");
    expect(labelInput.value).toBe("Đỏ");
    expect(colorInput.value).toBe("#FF0000");
    expect(colorPicker.value.toLowerCase()).toBe("#ff0000");

    const alert = inDialog.getByRole("alert");
    expect(alert.textContent).toContain("3 sản phẩm");
    expect(alert.textContent).toContain("ảnh hưởng");

    fireEvent.change(valueInput, { target: { value: "" } });
    fireEvent.click(inDialog.getByRole("button", { name: "Lưu thay đổi" }));
    expect(await inDialog.findByText("Vui lòng nhập giá trị.")).toBeTruthy();
    expect(api.put).not.toHaveBeenCalled();

    fireEvent.change(valueInput, { target: { value: "do-moi" } });
    fireEvent.change(labelInput, { target: { value: "Đỏ mới" } });
    fireEvent.change(colorInput, { target: { value: "#CC0000" } });
    fireEvent.click(inDialog.getByRole("button", { name: "Lưu thay đổi" }));

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(api.put).toHaveBeenCalledWith("/admin/attributes/values/10", {
      value: "do-moi",
      label: "Đỏ mới",
      color_code: "#CC0000",
    });
    await waitFor(() =>
      expect(inDialog.getByText("Thêm giá trị mới")).toBeTruthy(),
    );
    expect(inDialog.queryByRole("alert")).toBeNull();
  });

  it("cancels editing and clears prefilled fields", async () => {
    await renderPage([colorAttribute]);
    const dialog = openValues("Màu sắc");
    const inDialog = within(dialog);

    fireEvent.click(inDialog.getByRole("button", { name: "Sửa giá trị do" }));
    expect(inDialog.getByText("Sửa giá trị")).toBeTruthy();

    fireEvent.click(inDialog.getByRole("button", { name: "Hủy" }));
    expect(inDialog.queryByRole("alert")).toBeNull();
    expect(inDialog.getByText("Thêm giá trị mới")).toBeTruthy();
    expect(
      (inDialog.getByLabelText("Giá trị (Value) *") as HTMLInputElement).value,
    ).toBe("");
    expect(
      (
        inDialog.getByLabelText(
          "Mã màu Hex (Color Code)",
        ) as HTMLInputElement
      ).value,
    ).toBe("");
    expect(api.put).not.toHaveBeenCalled();
  });

  it("shows usage count and blocks deleting used values and their parent attribute", async () => {
    vi.stubGlobal("confirm", vi.fn(() => true));
    vi.mocked(api.delete).mockResolvedValue({
      data: { message: "Xóa giá trị thuộc tính thành công" },
    });
    await renderPage([colorAttribute]);

    const parentDelete = screen.getByRole("button", {
      name: /Không thể xóa thuộc tính Màu sắc/,
    }) as HTMLButtonElement;
    expect(parentDelete.disabled).toBe(true);
    expect(parentDelete.title).toContain("đang có giá trị được sử dụng");

    const dialog = openValues("Màu sắc");
    const inDialog = within(dialog);
    expect(inDialog.getByTitle("3 sản phẩm")).toBeTruthy();
    expect(inDialog.getByText("Đỏ")).toBeTruthy();
    expect(inDialog.getByText("#FF0000")).toBeTruthy();

    const usedDelete = inDialog.getByRole("button", {
      name: /Không thể xóa giá trị do/,
    }) as HTMLButtonElement;
    expect(usedDelete.disabled).toBe(true);
    expect(usedDelete.title).toContain("3 sản phẩm");

    fireEvent.click(
      inDialog.getByRole("button", { name: "Xóa giá trị xanh" }),
    );
    await waitFor(() => expect(api.delete).toHaveBeenCalledTimes(1));
    expect(api.delete).toHaveBeenCalledWith("/admin/attributes/values/11");
  });

  it("shows the server in-use delete message when deletion fails", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("confirm", vi.fn(() => true));
    vi.mocked(api.delete).mockRejectedValue({
      response: {
        data: { message: "Giá trị đang được sử dụng bởi 2 sản phẩm" },
      },
    });
    await renderPage([colorAttribute]);
    const dialog = openValues("Màu sắc");
    const inDialog = within(dialog);

    fireEvent.click(
      inDialog.getByRole("button", { name: "Xóa giá trị xanh" }),
    );
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Giá trị đang được sử dụng bởi 2 sản phẩm",
      ),
    );
    consoleSpy.mockRestore();
  });

  it("filters values client-side and resets to the first page", async () => {
    await renderPage([pagedAttribute]);
    const dialog = openValues("Danh sách");
    const inDialog = within(dialog);

    expect(inDialog.getByText("Alpha 1")).toBeTruthy();
    fireEvent.change(inDialog.getByLabelText("Tìm giá trị"), {
      target: { value: "alpha 7" },
    });

    expect(inDialog.getByText("Alpha 7")).toBeTruthy();
    expect(inDialog.queryByText("Alpha 1")).toBeNull();
    expect(inDialog.getByText(/Hiển thị 1–1 trong 1 giá trị/)).toBeTruthy();
  });

  it("paginates existing values client-side", async () => {
    await renderPage([pagedAttribute]);
    const dialog = openValues("Danh sách");
    const inDialog = within(dialog);

    expect(inDialog.getByText("Alpha 1")).toBeTruthy();
    expect(inDialog.getByText("Alpha 5")).toBeTruthy();
    expect(inDialog.queryByText("Alpha 6")).toBeNull();
    expect(inDialog.getByText(/Hiển thị 1–5 trong 7 giá trị/)).toBeTruthy();

    fireEvent.click(inDialog.getByRole("button", { name: "Trang sau" }));
    expect(inDialog.getByText("Alpha 6")).toBeTruthy();
    expect(inDialog.getByText("Alpha 7")).toBeTruthy();
    expect(inDialog.queryByText("Alpha 1")).toBeNull();
    expect(inDialog.getByText(/Hiển thị 6–7 trong 7 giá trị/)).toBeTruthy();

    fireEvent.click(inDialog.getByRole("button", { name: "Trang trước" }));
    expect(inDialog.getByText("Alpha 1")).toBeTruthy();
  });

  it("validates HEX color formats and accepts short, alpha and empty values", () => {
    const base = { value: "X", label: "", color_code: "" };
    for (const color of ["", "#abc", "#abcd", "#aabbcc", "#aabbccdd"]) {
      const result = attributeValueFormSchema.safeParse({
        ...base,
        color_code: color,
      });
      expect(result.success).toBe(true);
    }
    for (const color of ["abc", "#ab", "#abcde", "#ggg", "#112233445"]) {
      const result = attributeValueFormSchema.safeParse({
        ...base,
        color_code: color,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain(
          "Mã màu HEX không hợp lệ",
        );
      }
    }
  });

  it("shows a Vietnamese HEX error in the form and accepts a short HEX", async () => {
    vi.mocked(api.post).mockResolvedValue({
      data: {
        data: {
          id: 12,
          attribute_id: 2,
          value: "mau",
          color_code: "#abc",
          products_count: 0,
        },
      },
    });
    await renderPage([colorAttribute]);
    const dialog = openValues("Màu sắc");
    const inDialog = within(dialog);

    fireEvent.change(inDialog.getByLabelText("Giá trị (Value) *"), {
      target: { value: "mau" },
    });
    fireEvent.change(inDialog.getByLabelText("Mã màu Hex (Color Code)"), {
      target: { value: "#GGG" },
    });
    fireEvent.click(inDialog.getByRole("button", { name: "Thêm giá trị" }));

    expect(
      await inDialog.findByText(
        "Mã màu HEX không hợp lệ. Nhập #RGB, #RGBA, #RRGGBB hoặc #RRGGBBAA.",
      ),
    ).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();

    fireEvent.change(inDialog.getByLabelText("Mã màu Hex (Color Code)"), {
      target: { value: "#abc" },
    });
    fireEvent.click(inDialog.getByRole("button", { name: "Thêm giá trị" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith("/admin/attributes/2/values", {
      value: "mau",
      label: undefined,
      color_code: "#abc",
    });
  });

  it("honors attributes.manage for add, edit, delete and value mutations", async () => {
    accessState.can = (permission: string) => permission === "attributes.view";
    await renderPage([colorAttribute]);

    expect(
      (screen.getByRole("button", {
        name: "Thêm thuộc tính",
      }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(
      (screen.getByRole("button", {
        name: "Chỉnh sửa thuộc tính Màu sắc",
      }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(
      (screen.getByRole("button", {
        name: /Không thể xóa thuộc tính Màu sắc/,
      }) as HTMLButtonElement).disabled,
    ).toBe(true);

    const dialog = openValues("Màu sắc");
    const inDialog = within(dialog);
    expect(
      inDialog.getByText(
        "Bạn không có quyền thêm, sửa hoặc xóa giá trị thuộc tính.",
      ),
    ).toBeTruthy();
    expect(
      (inDialog.getByRole("button", {
        name: "Sửa giá trị do",
      }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(inDialog.queryByRole("button", { name: "Thêm giá trị" })).toBeNull();
  });
});
