import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import { entitlementResponse } from "../../support/merchant-entitlements-fixture";
import AdminNewProductPage from "@/app/(app)/admin/products/new/page";

const { pushMock, replaceMock } = vi.hoisted(() => ({
  pushMock: vi.fn(),
  replaceMock: vi.fn(),
}));

vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule(["get", "post", "put", "patch", "delete"], {
    tenantIdKey: true,
  }),
);
vi.mock("sonner", async () =>
  (await import("../../support/test-mocks")).createSonnerMockModule(["error", "success", "warning"]),
);
vi.mock("next/navigation", async () =>
  (await import("../../support/test-mocks")).createNavigationMockModule({
    push: pushMock,
    replace: replaceMock,
  }),
);
vi.mock("next/link", async () => (await import("../../support/test-mocks")).createLinkMockModule());
vi.mock("@/components/admin/AdminAccessProvider", async () =>
  (await import("../../support/test-mocks")).createAdminAccessMockModule(),
);

afterEach(cleanup);

const readOnlyGet = async (url: string) => {
  if (url === "/admin/subscription/entitlements") return entitlementResponse();
  if (url === "/admin/categories") {
    return { data: { data: [{ id: 1, name: "Áo" }] } };
  }
  if (url === "/admin/attributes") {
    return { data: { data: [] } };
  }
  if (url === "/admin/product-spec-templates") {
    return { data: { data: [], meta: { available: true } } };
  }
  throw new Error(`Unexpected GET ${url}`);
};

const fillRequired = () => {
  fireEvent.change(screen.getByLabelText("Tên sản phẩm *"), {
    target: { value: "Test Product" },
  });
  fireEvent.change(screen.getByLabelText("Giá niêm yết cơ bản (VND) *"), {
    target: { value: "100000" },
  });
};

describe("admin new product form", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.get).mockImplementation(readOnlyGet);
  });

  it("submits the derived default variant for a simple product", async () => {
    vi.mocked(api.post).mockResolvedValue({
      data: {
        data: {
          id: 5,
          name: "Test Product",
          slug: "",
          brand: null,
          base_price: 100000,
          is_active: true,
          variants: [],
        },
      },
    });

    render(<AdminNewProductPage />, { wrapper: QueryWrapper });
    await screen.findByLabelText("Tên sản phẩm *");
    fillRequired();

    await waitFor(() => expect(screen.getByRole<HTMLButtonElement>("button", { name: "Lưu sản phẩm" }).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Lưu sản phẩm" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith(
      "/admin/products",
      {
        name: "Test Product",
        slug: undefined,
        category_id: null,
        brand: undefined,
        base_price: 100000,
        description: undefined,
        specs: undefined,
        is_active: true,
        variants: [
          {
            sku: "TEST P-DEF",
            price: 100000,
            stock_quantity: 100,
            attribute_value_ids: [],
          },
        ],
      },
      { headers: { "X-Tenant-Id": "tenant-1" } },
    );
  });

  it("blocks duplicate SKUs with row-level errors before posting", async () => {
    render(<AdminNewProductPage />, { wrapper: QueryWrapper });
    await screen.findByLabelText("Tên sản phẩm *");
    fillRequired();

    fireEvent.click(screen.getByLabelText(/Sản phẩm có nhiều phiên bản/));
    fireEvent.click(screen.getByRole("button", { name: "Thêm biến thể SKU" }));
    fireEvent.click(screen.getByRole("button", { name: "Thêm biến thể SKU" }));

    const skuInputs = screen.getAllByLabelText("Mã SKU *");
    expect(skuInputs).toHaveLength(2);
    fireEvent.change(skuInputs[0], { target: { value: "DUP-1" } });
    fireEvent.change(skuInputs[1], { target: { value: "DUP-1" } });

    await waitFor(() => expect(screen.getByRole<HTMLButtonElement>("button", { name: "Lưu sản phẩm" }).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Lưu sản phẩm" }));

    const errors = await screen.findAllByText("Mã SKU bị trùng trong danh sách.");
    expect(errors.length).toBeGreaterThanOrEqual(2);
    expect(api.post).not.toHaveBeenCalled();
  });

  it("keeps the entered values and maps a 422 onto field errors", async () => {
    vi.mocked(api.post).mockRejectedValue({
      response: {
        status: 422,
        data: {
          message: "The given data was invalid.",
          errors: {
            name: ["Tên sản phẩm đã tồn tại."],
            "variants.0.price": ["Giá bán không hợp lệ."],
          },
        },
      },
    });

    render(<AdminNewProductPage />, { wrapper: QueryWrapper });
    await screen.findByLabelText("Tên sản phẩm *");
    fillRequired();

    fireEvent.click(screen.getByLabelText(/Sản phẩm có nhiều phiên bản/));
    fireEvent.click(screen.getByRole("button", { name: "Thêm biến thể SKU" }));

    await waitFor(() => expect(screen.getByRole<HTMLButtonElement>("button", { name: "Lưu sản phẩm" }).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Lưu sản phẩm" }));

    expect(await screen.findByText("Tên sản phẩm đã tồn tại.")).toBeTruthy();
    expect(await screen.findByText("Giá bán không hợp lệ.")).toBeTruthy();
    expect(
      (screen.getByLabelText("Tên sản phẩm *") as HTMLInputElement).value,
    ).toBe("Test Product");
    expect(screen.getByLabelText("Mã SKU *")).toBeTruthy();
  });

  it("keeps the shared markup and styles for name, base price and variant price", async () => {
    render(<AdminNewProductPage />, { wrapper: QueryWrapper });
    await screen.findByLabelText("Tên sản phẩm *");

    const name = screen.getByLabelText("Tên sản phẩm *") as HTMLInputElement;
    expect(name.id).toBe("product-name");
    expect(name.type).toBe("text");
    expect(name.required).toBe(true);
    expect(name.placeholder).toBe("Ví dụ: Áo Phông Nam Cotton Cao Cấp");
    expect(name.getAttribute("aria-invalid")).toBeNull();
    expect(name.getAttribute("aria-describedby")).toBeNull();
    expect(name.className).toBe(
      "w-full px-3 py-2 text-sm border border-[var(--app-input)] rounded-lg focus:ring-2 focus:ring-[var(--app-focus)] bg-[var(--app-card)] text-[var(--app-card-foreground)] placeholder:text-[var(--app-muted-foreground)]",
    );
    expect(
      document.querySelector('label[for="product-name"]')?.className,
    ).toBe(
      "block text-xs font-semibold uppercase text-[var(--app-muted-foreground)] mb-1",
    );

    const basePrice = screen.getByLabelText(
      "Giá niêm yết cơ bản (VND) *",
    ) as HTMLInputElement;
    expect(basePrice.id).toBe("product-base-price");
    expect(basePrice.type).toBe("number");
    expect(basePrice.min).toBe("0");
    expect(basePrice.required).toBe(true);
    expect(basePrice.placeholder).toBe("250000");
    expect(basePrice.getAttribute("aria-invalid")).toBeNull();
    expect(basePrice.getAttribute("aria-describedby")).toBeNull();
    expect(basePrice.className).toBe(
      "w-full px-3 py-2 text-sm border border-[var(--app-input)] rounded-lg focus:ring-2 focus:ring-[var(--app-focus)] bg-[var(--app-card)] text-[var(--app-card-foreground)] placeholder:text-[var(--app-muted-foreground)] font-semibold",
    );

    fireEvent.click(screen.getByLabelText(/Sản phẩm có nhiều phiên bản/));
    fireEvent.click(screen.getByRole("button", { name: "Thêm biến thể SKU" }));

    const variantPrice = screen.getByLabelText(
      "Giá bán (VND) *",
    ) as HTMLInputElement;
    expect(variantPrice.id).toBe("variant-0-price");
    expect(variantPrice.type).toBe("number");
    expect(variantPrice.min).toBe("0");
    expect(variantPrice.required).toBe(true);
    expect(variantPrice.value).toBe("0");
    expect(variantPrice.getAttribute("aria-invalid")).toBeNull();
    expect(variantPrice.getAttribute("aria-describedby")).toBeNull();
    expect(variantPrice.className).toBe(
      "w-full px-2.5 py-1.5 text-xs border border-[var(--app-input)] rounded bg-[var(--app-card)] text-[var(--app-card-foreground)] placeholder:text-[var(--app-muted-foreground)]",
    );
    expect(
      document.querySelector('label[for="variant-0-price"]')?.className,
    ).toBe(
      "block text-[11px] font-medium text-[var(--app-muted-foreground)] mb-1",
    );
  });

  it("renders validation errors with alert role and linked describedby ids", async () => {
    render(<AdminNewProductPage />, { wrapper: QueryWrapper });
    await screen.findByLabelText("Tên sản phẩm *");

    await waitFor(() => expect(screen.getByRole<HTMLButtonElement>("button", { name: "Lưu sản phẩm" }).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Lưu sản phẩm" }));

    const priceError = await screen.findByText("Vui lòng nhập giá cơ bản.");
    expect(priceError.id).toBe("product-base-price-error");
    expect(priceError.getAttribute("role")).toBe("alert");
    expect(priceError.className).toBe("text-xs text-[var(--app-danger)]");
    const basePrice = screen.getByLabelText(
      "Giá niêm yết cơ bản (VND) *",
    ) as HTMLInputElement;
    expect(basePrice.getAttribute("aria-invalid")).toBe("true");
    expect(basePrice.getAttribute("aria-describedby")).toBe(
      "product-base-price-error",
    );

    const name = screen.getByLabelText("Tên sản phẩm *") as HTMLInputElement;
    expect(name.getAttribute("aria-invalid")).toBe("true");
    expect(name.getAttribute("aria-describedby")).toBe("product-name-error");
  });

  it("keeps zero prices distinct from empty input in the submitted payload", async () => {
    vi.mocked(api.post).mockResolvedValue({
      data: {
        data: {
          id: 6,
          name: "Zero Product",
          slug: "",
          brand: null,
          base_price: 0,
          is_active: true,
          variants: [],
        },
      },
    });

    render(<AdminNewProductPage />, { wrapper: QueryWrapper });
    await screen.findByLabelText("Tên sản phẩm *");
    fireEvent.change(screen.getByLabelText("Tên sản phẩm *"), {
      target: { value: "Zero Product" },
    });
    fireEvent.change(screen.getByLabelText("Giá niêm yết cơ bản (VND) *"), {
      target: { value: "0" },
    });
    fireEvent.click(screen.getByLabelText(/Sản phẩm có nhiều phiên bản/));
    fireEvent.click(screen.getByRole("button", { name: "Thêm biến thể SKU" }));
    fireEvent.change(screen.getByLabelText("Mã SKU *"), {
      target: { value: "ZERO-1" },
    });
    fireEvent.change(screen.getByLabelText("Giá bán (VND) *"), {
      target: { value: "0" },
    });
    fireEvent.change(screen.getByLabelText("Tồn kho ban đầu"), {
      target: { value: "" },
    });

    await waitFor(() => expect(screen.getByRole<HTMLButtonElement>("button", { name: "Lưu sản phẩm" }).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Lưu sản phẩm" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith(
      "/admin/products",
      expect.objectContaining({
        base_price: 0,
        variants: [
          {
            sku: "ZERO-1",
            price: 0,
            compare_at_price: null,
            stock_quantity: 0,
            attribute_value_ids: [],
          },
        ],
      }),
      { headers: { "X-Tenant-Id": "tenant-1" } },
    );
  });

  it("submits selected color and size attribute values for new variants", async () => {
    const attributes = [
      {
        id: 1,
        name: "Màu sắc",
        code: "color",
        values: [
          { id: 3, value: "Đỏ" },
          { id: 6, value: "Xanh" },
        ],
      },
      {
        id: 2,
        name: "Size",
        code: "size",
        values: [{ id: 4, value: "M" }],
      },
    ];
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/admin/subscription/entitlements") return entitlementResponse();
      if (url === "/admin/attributes") return { data: { data: attributes } };
      return readOnlyGet(url);
    });
    vi.mocked(api.post).mockResolvedValue({
      data: {
        data: {
          id: 8,
          name: "Test Product",
          slug: "",
          brand: null,
          base_price: 100000,
          is_active: true,
          variants: [],
        },
      },
    });

    render(<AdminNewProductPage />, { wrapper: QueryWrapper });
    await screen.findByLabelText("Tên sản phẩm *");
    fillRequired();
    fireEvent.click(screen.getByLabelText(/Sản phẩm có nhiều phiên bản/));
    fireEvent.click(screen.getByRole("button", { name: "Thêm biến thể SKU" }));

    fireEvent.change(await screen.findByLabelText("Màu sắc cho biến thể 1"), {
      target: { value: "3" },
    });
    fireEvent.change(screen.getByLabelText("Size cho biến thể 1"), {
      target: { value: "4" },
    });
    await waitFor(() => expect(screen.getByRole<HTMLButtonElement>("button", { name: "Lưu sản phẩm" }).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Lưu sản phẩm" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith(
      "/admin/products",
      expect.objectContaining({
        variants: [
          expect.objectContaining({
            attribute_value_ids: [3, 4],
          }),
        ],
      }),
      { headers: { "X-Tenant-Id": "tenant-1" } },
    );
  });

  it("rejects an empty variant price instead of converting it to zero", async () => {
    render(<AdminNewProductPage />, { wrapper: QueryWrapper });
    await screen.findByLabelText("Tên sản phẩm *");
    fireEvent.change(screen.getByLabelText("Tên sản phẩm *"), {
      target: { value: "Empty Price Product" },
    });
    fireEvent.change(screen.getByLabelText("Giá niêm yết cơ bản (VND) *"), {
      target: { value: "100000" },
    });
    fireEvent.click(screen.getByLabelText(/Sản phẩm có nhiều phiên bản/));
    fireEvent.click(screen.getByRole("button", { name: "Thêm biến thể SKU" }));
    fireEvent.change(screen.getByLabelText("Mã SKU *"), {
      target: { value: "EMPTY-1" },
    });
    const variantPrice = screen.getByLabelText(
      "Giá bán (VND) *",
    ) as HTMLInputElement;
    fireEvent.change(variantPrice, { target: { value: "" } });

    await waitFor(() => expect(screen.getByRole<HTMLButtonElement>("button", { name: "Lưu sản phẩm" }).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Lưu sản phẩm" }));

    expect(await screen.findByText("Vui lòng nhập giá bán.")).toBeTruthy();
    expect(variantPrice.value).toBe("");
    expect(variantPrice.getAttribute("aria-describedby")).toBe(
      "variant-0-price-error",
    );
    expect(api.post).not.toHaveBeenCalled();
  });
  it("prevents a direct create route from submitting once quota is exhausted", async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) =>
      url === "/admin/subscription/entitlements"
        ? entitlementResponse("tenant-1", { usage: {products:10,staff:1,storage_mb:1,domains:0,database_mb:2}, remaining:{products:0,staff:4,storage_mb:99,domains:null,database_mb:null} })
        : readOnlyGet(url));
    render(<AdminNewProductPage />, { wrapper: QueryWrapper });
    await screen.findByText(/Đã dùng hết hạn mức sản phẩm/);
    fillRequired();
    expect(screen.getByRole<HTMLButtonElement>("button",{name:"Lưu sản phẩm"}).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button",{name:"Lưu sản phẩm"}));
    expect(api.post).not.toHaveBeenCalled();
  });

});
