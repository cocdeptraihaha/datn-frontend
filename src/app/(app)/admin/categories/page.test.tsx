import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "@/test-utils";
import AdminCategoriesPage from "./page";

vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

const initialCategories = [
  { id: 1, name: "Áo", slug: "ao", parent_id: null },
  { id: 2, name: "Quần", slug: "quan", parent_id: null },
];

// Testing Library's auto cleanup is not registered under this Vitest setup, so
// unmount explicitly; otherwise a previous test's table stays in the document
// and queries/role lookups match the wrong tree.
afterEach(cleanup);

describe("optimistic category CRUD", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.get).mockResolvedValue({ data: { data: initialCategories } });
  });

  it("shows a temporary category immediately and replaces it with the server row", async () => {
    const request = Promise.withResolvers<{ data: { data: (typeof initialCategories)[number] } }>();
    vi.mocked(api.post).mockReturnValue(request.promise);
    render(<AdminCategoriesPage />, { wrapper: QueryWrapper });
    await screen.findByText("Áo");

    fireEvent.click(screen.getByRole("button", { name: "Thêm danh mục" }));
    fireEvent.change(screen.getByPlaceholderText("Ví dụ: Áo Nam, Giày Thể Thao..."), { target: { value: "Áo khoác" } });
    fireEvent.click(screen.getByRole("button", { name: "Tạo danh mục" }));

    const pending = await screen.findByRole("row", { name: /Áo khoác/ });
    expect(pending.getAttribute("aria-busy")).toBe("true");
    expect(within(pending).getByRole<HTMLButtonElement>("button", { name: "Xóa" }).disabled).toBe(true);

    // Freeze refetches so the confirmed row can only come from reconciling the
    // POST response, not from a follow-up list fetch.
    vi.mocked(api.get).mockReturnValue(new Promise(() => {}));

    const saved = { id: 17, name: "Áo khoác", slug: "ao-khoac-1", parent_id: null };
    await act(async () => request.resolve({ data: { data: saved } }));

    const confirmed = await screen.findByRole("row", { name: /Áo khoác ao-khoac-1/ });
    expect(confirmed.getAttribute("aria-busy")).toBe("false");
    expect(screen.getAllByRole("row", { name: /Áo khoác/ })).toHaveLength(1);
  });

  it("restores an edited row without undoing a successful delete", async () => {
    const update = Promise.withResolvers<never>();
    const deletion = Promise.withResolvers<{ data: object }>();
    vi.mocked(api.put).mockReturnValue(update.promise);
    vi.mocked(api.delete).mockReturnValue(deletion.promise);
    const confirm = vi.fn(() => true);
    vi.stubGlobal("confirm", confirm);
    try {
      render(<AdminCategoriesPage />, { wrapper: QueryWrapper });
      const trousers = await screen.findByRole("row", { name: /Quần/ });
      fireEvent.click(within(trousers).getByRole("button", { name: "Xóa" }));
      expect(confirm).toHaveBeenCalled();
      expect(api.delete).toHaveBeenCalledWith("/admin/categories/2");
      await waitFor(() => expect(screen.queryByRole("row", { name: /Quần/ })).toBeNull());

      const shirt = screen.getByRole("row", { name: /Áo/ });
      fireEvent.click(within(shirt).getByRole("button", { name: "Chỉnh sửa" }));
      fireEvent.change(screen.getByPlaceholderText("Ví dụ: Áo Nam, Giày Thể Thao..."), { target: { value: "Áo mới" } });
      fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));
      await screen.findByRole("row", { name: /Áo mới/ });

      // Freeze refetches again: the assertions below must reflect the committed
      // delete plus rolling back the failed update, not a later list reload.
      vi.mocked(api.get).mockReturnValue(new Promise(() => {}));
      await act(async () => deletion.resolve({ data: {} }));
      await act(async () => update.reject(new Error("Update rejected")));

      await waitFor(() => expect(screen.queryByRole("row", { name: /Áo mới/ })).toBeNull());
      expect(screen.getByRole("row", { name: /Áo/ })).toBeTruthy();
      expect(screen.queryByRole("row", { name: /Quần/ })).toBeNull();
      expect(screen.getByPlaceholderText<HTMLInputElement>("Ví dụ: Áo Nam, Giày Thể Thao...").value).toBe("Áo mới");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("category form validation", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.get).mockResolvedValue({
      data: {
        data: [{ id: 1, name: "Áo", slug: "ao", parent_id: null }],
        meta: { current_page: 1, last_page: 1 },
      },
    });
  });

  const openCreate = async () => {
    render(<AdminCategoriesPage />, { wrapper: QueryWrapper });
    await screen.findByText("Áo");
    fireEvent.click(screen.getByRole("button", { name: "Thêm danh mục" }));
    return screen.findByLabelText("Tên danh mục *");
  };

  it("blocks a blank name and never posts", async () => {
    await openCreate();

    fireEvent.click(screen.getByRole("button", { name: "Tạo danh mục" }));

    expect(await screen.findByText("Vui lòng nhập tên danh mục.")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("submits the trimmed category payload", async () => {
    vi.mocked(api.post).mockResolvedValue({
      data: { data: { id: 2, name: "Áo mới", slug: "ao-moi", parent_id: null } },
    });

    await openCreate();
    fireEvent.change(screen.getByLabelText("Tên danh mục *"), {
      target: { value: "  Áo mới  " },
    });
    fireEvent.change(screen.getByLabelText("Đường dẫn (Slug)"), {
      target: { value: "ao-moi" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Tạo danh mục" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith("/admin/categories", {
      name: "Áo mới",
      slug: "ao-moi",
      parent_id: null,
      media_id: null,
    });
  });

  it("maps a duplicate-slug 422 back to the field and keeps values", async () => {
    vi.mocked(api.post).mockRejectedValue({
      response: {
        status: 422,
        data: {
          message: "The given data was invalid.",
          errors: { slug: ["Đường dẫn đã tồn tại."] },
        },
      },
    });

    await openCreate();
    fireEvent.change(screen.getByLabelText("Tên danh mục *"), {
      target: { value: "Áo mới" },
    });
    fireEvent.change(screen.getByLabelText("Đường dẫn (Slug)"), {
      target: { value: "ao-moi" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Tạo danh mục" }));

    expect(await screen.findByText("Đường dẫn đã tồn tại.")).toBeTruthy();
    expect(
      (screen.getByLabelText("Đường dẫn (Slug)") as HTMLInputElement).value,
    ).toBe("ao-moi");
  });
});
