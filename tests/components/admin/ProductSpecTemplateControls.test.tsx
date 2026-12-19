import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ProductSpecTemplateControls from "@/components/admin/ProductSpecTemplateControls";

const hook = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));

vi.mock("@/components/admin/useProductSpecTemplates", () => ({
  default: () => hook.current,
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

afterEach(cleanup);

const editMock = vi.fn();
const saveMock = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  editMock.mockResolvedValue(undefined);
  saveMock.mockResolvedValue(undefined);
  hook.current = {
    tenantId: "tenant-1",
    visible: true,
    available: true,
    error: false,
    loading: false,
    templates: [{ id: 1, name: "Mẫu A", fields: ["Chất liệu", "Xuất xứ"] }],
    apply: vi.fn(),
    canSave: true,
    save: saveMock,
    saving: false,
    canEdit: true,
    edit: editMock,
    editing: false,
    canDelete: true,
    remove: vi.fn(),
    deleting: false,
  };
});

const renderInParentForm = () => {
  const parentSubmit = vi.fn();
  render(
    <form
      onSubmit={(event) => {
        event.preventDefault();
        parentSubmit();
      }}
    >
      <ProductSpecTemplateControls specs={[{ key: "a", value: "1" }]} setSpecs={() => {}}>
        <div>spec rows</div>
      </ProductSpecTemplateControls>
      <button type="submit">Gửi sản phẩm</button>
    </form>,
  );
  return parentSubmit;
};

const openEdit = async () => {
  fireEvent.click(screen.getByRole("button", { name: "Chọn mẫu" }));
  await screen.findByRole("dialog");
  fireEvent.click(screen.getByRole("button", { name: "Sửa mẫu Mẫu A" }));
};

describe("ProductSpecTemplateControls", () => {
  it("validates the edit form without submitting the parent product form", async () => {
    const parentSubmit = renderInParentForm();
    await openEdit();

    const nameInput = screen.getByLabelText("Tên mẫu") as HTMLInputElement;
    expect(nameInput.value).toBe("Mẫu A");
    fireEvent.change(nameInput, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));

    expect(await screen.findByText("Tên mẫu không được để trống.")).toBeTruthy();
    expect(editMock).not.toHaveBeenCalled();

    fireEvent.change(nameInput, { target: { value: "Mẫu B" } });
    fireEvent.change(screen.getByLabelText("Nhãn thông số, mỗi dòng một nhãn"), {
      target: { value: "A\na" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));

    expect(await screen.findByText("Nhãn “a” bị trùng.")).toBeTruthy();
    expect(editMock).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Nhãn thông số, mỗi dòng một nhãn"), {
      target: { value: "Chất liệu: Cotton\nXuất xứ" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));

    await waitFor(() =>
      expect(editMock).toHaveBeenCalledWith(1, "Mẫu B", [
        "Chất liệu: Cotton",
        "Xuất xứ",
      ]),
    );
    expect(parentSubmit).not.toHaveBeenCalled();
  });

  it("caps the saved template name at 100 characters and saves on Enter", async () => {
    const parentSubmit = renderInParentForm();

    fireEvent.click(screen.getByRole("button", { name: "Lưu làm mẫu" }));
    const nameInput = screen.getByLabelText("Tên mẫu");

    fireEvent.change(nameInput, { target: { value: "a".repeat(101) } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu mẫu" }));

    expect(await screen.findByText("Tên mẫu tối đa 100 ký tự.")).toBeTruthy();
    expect(saveMock).not.toHaveBeenCalled();

    fireEvent.change(nameInput, { target: { value: "  Mẫu mới  " } });
    fireEvent.keyDown(nameInput, { key: "Enter" });

    await waitFor(() => expect(saveMock).toHaveBeenCalledWith("Mẫu mới"));
    expect(parentSubmit).not.toHaveBeenCalled();
  });
});
