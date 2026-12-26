import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { entitlementResponse } from "../../support/merchant-entitlements-fixture";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import AdminCategoriesPage from "@/app/(app)/admin/categories/page";

vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule(["get", "post", "put", "delete"], {
    tenantIdKey: true,
  }),
);
vi.mock("@/components/admin/AdminAccessProvider", async () =>
  (await import("../../support/test-mocks")).createAdminAccessMockModule(),
);
vi.mock("sonner", async () =>
  (await import("../../support/test-mocks")).createSonnerMockModule(["error", "success"]),
);
const compressImageForUpload = vi.hoisted(() =>
  vi.fn(async (file: File) => file),
);
vi.mock("@/lib/image-compression", () => ({ compressImageForUpload }));

const initialCategories = [
  { id: 1, name: "Áo", slug: "ao", parent_id: null },
  { id: 2, name: "Quần", slug: "quan", parent_id: null },
];

afterEach(cleanup);

describe("optimistic category CRUD", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.get).mockImplementation(async (url) => url === "/admin/subscription/entitlements" ? entitlementResponse() : {data:{data:initialCategories}});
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

  it("reparents child categories optimistically when a parent is deleted", async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: {
        data: [
          { id: 1, name: "Áo", slug: "ao", parent_id: null },
          { id: 2, name: "Áo Nam", slug: "ao-nam", parent_id: 1 },
        ],
      },
    });
    const deletion = Promise.withResolvers<{ data: object }>();
    vi.mocked(api.delete).mockReturnValue(deletion.promise);
    vi.stubGlobal("confirm", vi.fn(() => true));
    try {
      render(<AdminCategoriesPage />, { wrapper: QueryWrapper });
      const parent = await screen.findByRole("row", { name: /Áo ao/ });
      fireEvent.click(
        within(parent).getByRole("button", { name: "Mở danh mục Áo" }),
      );
      expect(await screen.findByRole("row", { name: /Áo Nam/ })).toBeTruthy();
      expect(
        within(screen.getByRole("row", { name: /Áo Nam/ })).getByText("Áo"),
      ).toBeTruthy();

      fireEvent.click(within(parent).getByRole("button", { name: "Xóa" }));
      await waitFor(() =>
        expect(screen.queryByRole("row", { name: /Áo ao/ })).toBeNull(),
      );
      expect(
        within(screen.getByRole("row", { name: /Áo Nam/ })).getByText(
          "Danh mục gốc",
        ),
      ).toBeTruthy();
      expect(api.delete).toHaveBeenCalledWith("/admin/categories/1");

      vi.mocked(api.get).mockReturnValue(new Promise(() => {}));
      await act(async () => deletion.resolve({ data: {} }));
      expect(screen.queryByRole("row", { name: /Áo ao/ })).toBeNull();
      expect(
        within(screen.getByRole("row", { name: /Áo Nam/ })).getByText(
          "Danh mục gốc",
        ),
      ).toBeTruthy();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("category form validation", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.get).mockImplementation(async (url) => url === "/admin/subscription/entitlements" ? entitlementResponse() : {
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

  it("uploads the selected image before creating a category and submits the media id", async () => {
    const original = new File(["image"], "ao-khoac.png", { type: "image/png" });
    const compressed = new File(["compressed"], "ao-khoac.webp", {
      type: "image/webp",
    });
    compressImageForUpload.mockResolvedValue(compressed);
    vi.mocked(api.post).mockImplementation(async (url: string) => {
      if (url === "/admin/media") return { data: { data: { id: 44 } } };
      return {
        data: {
          data: {
            id: 17,
            name: "Áo khoác",
            slug: "ao-khoac",
            parent_id: null,
            media_id: 44,
          },
        },
      };
    });
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: vi.fn(() => "blob:ao-khoac"),
      revokeObjectURL: vi.fn(),
    });
    try {
      const { container } = render(<AdminCategoriesPage />, {
        wrapper: QueryWrapper,
      });
      await screen.findByText("Áo");
      fireEvent.click(screen.getByRole("button", { name: "Thêm danh mục" }));
      fireEvent.change(screen.getByLabelText("Tên danh mục *"), {
        target: { value: "  Áo khoác  " },
      });
      const input = container.querySelector(
        'input[type="file"]',
      ) as HTMLInputElement;
      Object.defineProperty(input, "files", {
        configurable: true,
        value: [original],
      });
      await waitFor(() => expect(input.disabled).toBe(false));
      fireEvent.change(input);
      expect(screen.getByAltText("Ảnh danh mục").getAttribute("src")).toBe(
        "blob:ao-khoac",
      );

      fireEvent.click(screen.getByRole("button", { name: "Tạo danh mục" }));

      await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
      expect(compressImageForUpload).toHaveBeenCalledWith(original);
      expect(api.post).toHaveBeenNthCalledWith(
        1,
        "/admin/media",
        expect.any(FormData),
        { headers: { "Content-Type": "multipart/form-data" } },
      );
      const mediaData = vi.mocked(api.post).mock.calls[0][1] as FormData;
      expect(mediaData.get("file")).toBe(compressed);
      expect(mediaData.get("alt_text")).toBe("Áo khoác");
      expect(api.post).toHaveBeenNthCalledWith(2, "/admin/categories", {
        name: "Áo khoác",
        slug: undefined,
        parent_id: null,
        media_id: 44,
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("suppresses the image upload when a parent category is selected", async () => {
    compressImageForUpload.mockReset();
    vi.mocked(api.post).mockResolvedValue({
      data: {
        data: {
          id: 18,
          name: "Áo khoác",
          slug: "ao-khoac",
          parent_id: 1,
          media_id: null,
        },
      },
    });
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: vi.fn(() => "blob:ao-khoac"),
      revokeObjectURL: vi.fn(),
    });
    try {
      const { container } = render(<AdminCategoriesPage />, {
        wrapper: QueryWrapper,
      });
      await screen.findByText("Áo");
      fireEvent.click(screen.getByRole("button", { name: "Thêm danh mục" }));
      fireEvent.change(screen.getByLabelText("Tên danh mục *"), {
        target: { value: "Áo khoác" },
      });
      const input = container.querySelector(
        'input[type="file"]',
      ) as HTMLInputElement;
      Object.defineProperty(input, "files", {
        configurable: true,
        value: [new File(["image"], "ao-khoac.png", { type: "image/png" })],
      });
      await waitFor(() => expect(input.disabled).toBe(false));
      fireEvent.change(input);
      expect(screen.getByAltText("Ảnh danh mục")).toBeTruthy();

      fireEvent.change(screen.getByLabelText("Danh mục cha (Tùy chọn)"), {
        target: { value: "1" },
      });
      expect(screen.queryByAltText("Ảnh danh mục")).toBeNull();

      fireEvent.click(screen.getByRole("button", { name: "Tạo danh mục" }));

      await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
      expect(compressImageForUpload).not.toHaveBeenCalled();
      expect(api.post).toHaveBeenCalledWith("/admin/categories", {
        name: "Áo khoác",
        slug: undefined,
        parent_id: 1,
        media_id: null,
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("category editing and image removal", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.get).mockResolvedValue({
      data: {
        data: [
          {
            id: 1,
            name: "Áo",
            slug: "ao",
            parent_id: null,
            media_id: 9,
            media: { id: 9, url: "https://cdn.example/ao.png" },
          },
        ],
      },
    });
  });

  it("prefills the existing image and clears media when it is removed", async () => {
    vi.mocked(api.put).mockResolvedValue({
      data: {
        data: {
          id: 1,
          name: "Áo",
          slug: "ao",
          parent_id: null,
          media_id: null,
          media: null,
        },
      },
    });
    render(<AdminCategoriesPage />, { wrapper: QueryWrapper });
    const row = await screen.findByRole("row", { name: /Áo/ });
    fireEvent.click(within(row).getByRole("button", { name: "Chỉnh sửa" }));

    expect(screen.getByAltText("Ảnh danh mục").getAttribute("src")).toBe(
      "https://cdn.example/ao.png",
    );
    fireEvent.click(screen.getByRole("button", { name: "Bỏ ảnh" }));
    expect(screen.queryByAltText("Ảnh danh mục")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(api.put).toHaveBeenCalledWith("/admin/categories/1", {
      name: "Áo",
      slug: "ao",
      parent_id: null,
      media_id: null,
    });
    expect(api.post).not.toHaveBeenCalled();
  });
});
