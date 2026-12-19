import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import AttributesPage from "@/app/(app)/admin/variant-attributes/page";

vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule(["get", "post", "put", "delete"], {
    tenantIdKey: true,
  }),
);
vi.mock("sonner", async () =>
  (await import("../../support/test-mocks")).createSonnerMockModule(["error", "success", "warning"]),
);
vi.mock("@/components/admin/AdminAccessProvider", async () =>
  (await import("../../support/test-mocks")).createAdminAccessMockModule(),
);

const attribute = {
  id: 1,
  name: "Kích cỡ",
  code: "size",
  type: "select",
  values: [{ id: 5, attribute_id: 1, value: "M" }],
};

afterEach(cleanup);

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(api.get).mockResolvedValue({ data: { data: [attribute] } });
});

const renderPage = async () => {
  render(<AttributesPage />, { wrapper: QueryWrapper });
  await screen.findByText("Kích cỡ");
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
      data: { data: { id: 2, name: "Màu", code: "color", type: "color", values: [] } },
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
    fireEvent.click(screen.getByRole("button", { name: "Thêm giá trị" }));

    const submit = () =>
      screen
        .getAllByRole("button", { name: "Thêm giá trị" })
        .at(-1) as HTMLButtonElement;
    fireEvent.click(submit());
    expect(await screen.findByText("Vui lòng nhập giá trị.")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Giá trị (Value) *"), {
      target: { value: "XL" },
    });
    fireEvent.click(submit());

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith("/admin/attributes/1/values", {
      value: "XL",
      label: undefined,
      color_code: undefined,
    });
  });
});
