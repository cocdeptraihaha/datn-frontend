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
          color_code: "#cc0000",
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
    const colorPicker = inDialog.getByLabelText("Chọn màu") as HTMLInputElement;
    expect(valueInput.value).toBe("do");
    expect(labelInput.value).toBe("Đỏ");
    expect(colorPicker.type).toBe("color");
    expect(colorPicker.value.toLowerCase()).toBe("#ff0000");
    expect(inDialog.queryByLabelText("Mã màu Hex (Color Code)")).toBeNull();
    expect(
      inDialog.queryByPlaceholderText("#FF0000, #F0A hoặc #FF0000CC"),
    ).toBeNull();

    const alert = inDialog.getByRole("alert");
    expect(alert.textContent).toContain("3 sản phẩm");
    expect(alert.textContent).toContain("ảnh hưởng");

    fireEvent.change(valueInput, { target: { value: "" } });
    fireEvent.click(inDialog.getByRole("button", { name: "Lưu thay đổi" }));
    expect(await inDialog.findByText("Vui lòng nhập giá trị.")).toBeTruthy();
    expect(api.put).not.toHaveBeenCalled();

    fireEvent.change(valueInput, { target: { value: "do-moi" } });
    fireEvent.change(labelInput, { target: { value: "Đỏ mới" } });
    fireEvent.change(colorPicker, { target: { value: "#cc0000" } });
    fireEvent.click(inDialog.getByRole("button", { name: "Lưu thay đổi" }));

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(api.put).toHaveBeenCalledWith("/admin/attributes/values/10", {
      value: "do-moi",
      label: "Đỏ mới",
      color_code: "#cc0000",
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
      (inDialog.getByLabelText("Chọn màu") as HTMLInputElement).value.toLowerCase(),
    ).toBe("#000000");
    expect(inDialog.queryByLabelText("Mã màu Hex (Color Code)")).toBeNull();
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





  it("removes the hex text input and creates color values with default black", async () => {
    vi.mocked(api.post).mockResolvedValue({
      data: {
        data: {
          id: 12,
          attribute_id: 2,
          value: "mau",
          color_code: "#000000",
          products_count: 0,
        },
      },
    });
    await renderPage([colorAttribute]);
    const dialog = openValues("Màu sắc");
    const inDialog = within(dialog);

    const colorPicker = inDialog.getByLabelText("Chọn màu") as HTMLInputElement;
    expect(colorPicker.type).toBe("color");
    expect(colorPicker.value.toLowerCase()).toBe("#000000");
    expect(inDialog.queryByLabelText("Mã màu Hex (Color Code)")).toBeNull();
    expect(
      inDialog.queryByPlaceholderText("#FF0000, #F0A hoặc #FF0000CC"),
    ).toBeNull();
    expect(
      inDialog.queryByRole("button", { name: /xóa màu|bỏ màu|đặt lại/i }),
    ).toBeNull();

    fireEvent.change(inDialog.getByLabelText("Giá trị (Value) *"), {
      target: { value: "mau" },
    });
    fireEvent.click(inDialog.getByRole("button", { name: "Thêm giá trị" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith("/admin/attributes/2/values", {
      value: "mau",
      label: undefined,
      color_code: "#000000",
    });
  });
  it("submits the picked color from the native picker when creating", async () => {
    vi.mocked(api.post).mockResolvedValue({
      data: {
        data: {
          id: 13,
          attribute_id: 2,
          value: "picked",
          color_code: "#123456",
          products_count: 0,
        },
      },
    });
    await renderPage([colorAttribute]);
    const dialog = openValues("Màu sắc");
    const inDialog = within(dialog);

    fireEvent.change(inDialog.getByLabelText("Giá trị (Value) *"), {
      target: { value: "picked" },
    });
    fireEvent.change(inDialog.getByLabelText("Chọn màu"), {
      target: { value: "#123456" },
    });
    fireEvent.click(inDialog.getByRole("button", { name: "Thêm giá trị" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith("/admin/attributes/2/values", {
      value: "picked",
      label: undefined,
      color_code: "#123456",
    });
  });
  it("preserves valid existing short and alpha HEX while editing unrelated fields", async () => {
    const hexAttribute: TestAttribute = {
      ...colorAttribute,
      values: [
        {
          id: 20,
          attribute_id: 2,
          value: "ngan",
          label: "Ngắn",
          color_code: "#abc",
          products_count: 0,
        },
        {
          id: 21,
          attribute_id: 2,
          value: "trong",
          label: "Trong",
          color_code: "#aabbccdd",
          products_count: 0,
        },
      ],
    };
    vi.mocked(api.put)
      .mockResolvedValueOnce({
        data: {
          data: {
            id: 20,
            attribute_id: 2,
            value: "ngan",
            label: "Ngắn mới",
            color_code: "#abc",
            products_count: 0,
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: {
            id: 21,
            attribute_id: 2,
            value: "trong-moi",
            label: "Trong",
            color_code: "#aabbccdd",
            products_count: 0,
          },
        },
      });
    await renderPage([hexAttribute]);
    const dialog = openValues("Màu sắc");
    const inDialog = within(dialog);

    fireEvent.click(inDialog.getByRole("button", { name: "Sửa giá trị ngan" }));
    const shortPicker = inDialog.getByLabelText("Chọn màu") as HTMLInputElement;
    expect(shortPicker.value.toLowerCase()).toBe("#aabbcc");
    fireEvent.change(inDialog.getByLabelText("Nhãn (Label)"), {
      target: { value: "Ngắn mới" },
    });
    fireEvent.click(inDialog.getByRole("button", { name: "Lưu thay đổi" }));

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(api.put).toHaveBeenCalledWith("/admin/attributes/values/20", {
      value: "ngan",
      label: "Ngắn mới",
      color_code: "#abc",
    });
    await waitFor(() =>
      expect(inDialog.getByText("Thêm giá trị mới")).toBeTruthy(),
    );

    fireEvent.click(inDialog.getByRole("button", { name: "Sửa giá trị trong" }));
    const alphaPicker = inDialog.getByLabelText("Chọn màu") as HTMLInputElement;
    expect(alphaPicker.value.toLowerCase()).toBe("#aabbcc");
    fireEvent.change(inDialog.getByLabelText("Giá trị (Value) *"), {
      target: { value: "trong-moi" },
    });
    fireEvent.click(inDialog.getByRole("button", { name: "Lưu thay đổi" }));

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(2));
    expect(api.put).toHaveBeenCalledWith("/admin/attributes/values/21", {
      value: "trong-moi",
      label: "Trong",
      color_code: "#aabbccdd",
    });
  });
  it("defaults a missing color to black when editing", async () => {
    const missingColorAttribute: TestAttribute = {
      ...colorAttribute,
      values: [
        {
          id: 30,
          attribute_id: 2,
          value: "thieu",
          label: "Thiếu",
          color_code: null,
          products_count: 0,
        },
      ],
    };
    vi.mocked(api.put).mockResolvedValue({
      data: {
        data: {
          id: 30,
          attribute_id: 2,
          value: "thieu-moi",
          label: "Thiếu",
          color_code: "#000000",
          products_count: 0,
        },
      },
    });
    await renderPage([missingColorAttribute]);
    const dialog = openValues("Màu sắc");
    const inDialog = within(dialog);

    fireEvent.click(inDialog.getByRole("button", { name: "Sửa giá trị thieu" }));
    const colorPicker = inDialog.getByLabelText("Chọn màu") as HTMLInputElement;
    expect(colorPicker.value.toLowerCase()).toBe("#000000");
    fireEvent.change(inDialog.getByLabelText("Giá trị (Value) *"), {
      target: { value: "thieu-moi" },
    });
    fireEvent.click(inDialog.getByRole("button", { name: "Lưu thay đổi" }));

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(api.put).toHaveBeenCalledWith("/admin/attributes/values/30", {
      value: "thieu-moi",
      label: "Thiếu",
      color_code: "#000000",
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
