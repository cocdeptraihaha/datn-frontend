import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import { entitlementResponse } from "../../support/merchant-entitlements-fixture";
import AdminProductDetailPage from "@/app/(app)/admin/products/[identifier]/page";

const { pushMock, access } = vi.hoisted(() => ({
  pushMock: vi.fn(),
  access: {
    current: {
      can: (permission: string) => Boolean(permission),
      tenantId: "tenant-1",
      loading: false,
    },
  },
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
    params: { identifier: "7" },
  }),
);
vi.mock("next/link", async () => (await import("../../support/test-mocks")).createLinkMockModule());
vi.mock("next/image", () => ({
  default: ({ alt, src }: { alt: string; src: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img alt={alt} src={typeof src === "string" ? src : "image"} />
  ),
}));
vi.mock("@/components/admin/AdminAccessProvider", async () =>
  (await import("../../support/test-mocks")).createAdminAccessMockModule(() => access.current),
);

const product = {
  id: 7,
  name: "Sản phẩm A",
  slug: "san-pham-a",
  category: { id: 1, name: "Áo" },
  brand: "BrandA",
  base_price: "120000",
  description: "Mô tả",
  is_active: true,
  specs: { material: "Cotton", origin: "Việt Nam" },
  variants: [
    {
      id: 11,
      sku: "SKU-1",
      price: 120000,
      compare_at_price: 150000,
      stock_quantity: 3,
      attribute_values: [{ id: 3 }],
    },
    {
      id: 12,
      sku: "SKU-2",
      price: 130000,
      compare_at_price: null,
      stock_quantity: 4,
      attribute_values: [],
    },
  ],
  images: [
    { id: 1, variant_id: null, is_thumbnail: true, media: { url: "https://cdn/x.jpg" } },
  ],
};

afterEach(cleanup);

const readOnlyGet = async (url: string) => {
  if (url === "/admin/subscription/entitlements") return entitlementResponse();
  if (url === "/admin/products/7") return { data: { data: product } };
  if (url === "/admin/categories") return { data: { data: [{ id: 1, name: "Áo" }] } };
  if (url === "/admin/attributes") return { data: { data: [] } };
  if (url === "/admin/product-spec-templates") {
    return { data: { data: [], meta: { available: true } } };
  }
  throw new Error(`Unexpected GET ${url}`);
};

const renderAndHydrate = async () => {
  render(<AdminProductDetailPage />, { wrapper: QueryWrapper });
  const name = await screen.findByLabelText("Tên sản phẩm *");
  await waitFor(() =>
    expect((name as HTMLInputElement).value).toBe("Sản phẩm A"),
  );
  return name;
};

describe("admin edit product form", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    access.current = { can: () => true, tenantId: "tenant-1", loading: false };
    vi.mocked(api.get).mockImplementation(readOnlyGet);
  });

  it("keys product and category reads by tenant and route identifier", async () => {
    await renderAndHydrate();

    expect(api.get).toHaveBeenCalledWith("/admin/products/7", {
      headers: { "X-Tenant-Id": "tenant-1" },
    });
    expect(api.get).toHaveBeenCalledWith("/admin/categories", {
      headers: { "X-Tenant-Id": "tenant-1" },
    });
  });

  it("does not let a stale product response overwrite after the tenant changes", async () => {
    const deferred: Array<{ resolve: (value: unknown) => void }> = [];
    vi.mocked(api.get).mockImplementation(((url: string) => {
      if (url === "/admin/subscription/entitlements") return Promise.resolve(entitlementResponse());
      if (url === "/admin/products/7") {
        return new Promise((resolve) => deferred.push({ resolve }));
      }
      if (url === "/admin/categories") {
        return Promise.resolve({ data: { data: [{ id: 1, name: "Áo" }] } });
      }
      if (url === "/admin/attributes") return Promise.resolve({ data: { data: [] } });
      if (url === "/admin/product-spec-templates") {
        return Promise.resolve({ data: { data: [], meta: { available: true } } });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    }) as never);

    const { rerender } = render(<AdminProductDetailPage />, {
      wrapper: QueryWrapper,
    });
    await waitFor(() => expect(deferred.length).toBe(1));

    access.current = { can: () => true, tenantId: "tenant-2", loading: false };
    rerender(<AdminProductDetailPage />);
    await waitFor(() => expect(deferred.length).toBe(2));

    deferred[1].resolve({
      data: { data: { ...product, name: "Sản phẩm B" } },
    });
    await waitFor(() =>
      expect(
        (screen.getByLabelText("Tên sản phẩm *") as HTMLInputElement).value,
      ).toBe("Sản phẩm B"),
    );

    deferred[0].resolve({ data: { data: product } });
    await waitFor(() =>
      expect(
        (screen.getByLabelText("Tên sản phẩm *") as HTMLInputElement).value,
      ).toBe("Sản phẩm B"),
    );
  });

  it("hydrates the form and existing variants once", async () => {
    await renderAndHydrate();

    expect(
      (screen.getByLabelText("Giá niêm yết cơ bản (VND) *") as HTMLInputElement)
        .value,
    ).toBe("120000");
    const skus = screen.getAllByLabelText("Mã SKU *") as HTMLInputElement[];
    expect(skus.map((input) => input.value)).toEqual(["SKU-1", "SKU-2"]);
    const stocks = screen.getAllByLabelText("Tồn kho") as HTMLInputElement[];
    expect(stocks.map((input) => input.value)).toEqual(["3", "4"]);
  });

  it("blocks duplicate SKUs before sending the update", async () => {
    await renderAndHydrate();

    const skus = screen.getAllByLabelText("Mã SKU *");
    fireEvent.change(skus[1], { target: { value: "SKU-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));

    expect(
      (await screen.findAllByText("Mã SKU bị trùng trong danh sách.")).length,
    ).toBeGreaterThanOrEqual(2);
    expect(api.put).not.toHaveBeenCalled();
  });

  it("submits persisted variant ids and numeric prices", async () => {
    vi.mocked(api.put).mockResolvedValue({
      data: { data: { ...product, name: "Sản phẩm B", variants: product.variants } },
    });

    const name = await renderAndHydrate();
    fireEvent.change(name, { target: { value: "Sản phẩm B" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(api.put).toHaveBeenCalledWith(
      "/admin/products/7",
      {
        name: "Sản phẩm B",
        slug: "san-pham-a",
        category_id: 1,
        brand: "BrandA",
        base_price: 120000,
        description: "Mô tả",
        specs: { material: "Cotton", origin: "Việt Nam" },
        is_active: true,
        variants: [
          {
            id: 11,
            sku: "SKU-1",
            price: 120000,
            compare_at_price: 150000,
            stock_quantity: 3,
            attribute_value_ids: [3],
          },
          {
            id: 12,
            sku: "SKU-2",
            price: 130000,
            compare_at_price: null,
            stock_quantity: 4,
          },
        ],
      },
      { headers: { "X-Tenant-Id": "tenant-1" } },
    );
  });

  it("omits attribute_value_ids for legacy summary-only variants when editing unrelated fields", async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/admin/subscription/entitlements") return entitlementResponse();
      if (url === "/admin/products/7") {
        return {
          data: {
            data: {
              ...product,
              variants: [
                {
                  id: 11,
                  sku: "SKU-1",
                  price: 120000,
                  compare_at_price: null,
                  stock_quantity: 3,
                  options_summary: { color: "Đỏ" },
                },
                {
                  id: 12,
                  sku: "SKU-2",
                  price: 130000,
                  compare_at_price: null,
                  stock_quantity: 4,
                  attribute_values: [],
                  options_summary: { color: "Xanh" },
                },
              ],
            },
          },
        };
      }
      return readOnlyGet(url);
    });
    vi.mocked(api.put).mockResolvedValue({ data: { data: product } });

    const name = await renderAndHydrate();
    fireEvent.change(name, { target: { value: "Sản phẩm B" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    const payload = vi.mocked(api.put).mock.calls[0][1] as {
      variants: Array<Record<string, unknown>>;
    };
    expect(payload.variants[0]).not.toHaveProperty("attribute_value_ids");
    expect(payload.variants[1]).not.toHaveProperty("attribute_value_ids");
  });

  it("keeps linked color and size values selected when editing and resubmits them", async () => {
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
        values: [
          { id: 4, value: "M" },
          { id: 5, value: "L" },
        ],
      },
    ];
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/admin/subscription/entitlements") return entitlementResponse();
      if (url === "/admin/products/7") {
        return {
          data: {
            data: {
              ...product,
              variants: [
                {
                  ...product.variants[0],
                  attribute_values: [{ id: 3 }, { id: 4 }],
                },
                product.variants[1],
              ],
            },
          },
        };
      }
      if (url === "/admin/attributes") return { data: { data: attributes } };
      return readOnlyGet(url);
    });
    vi.mocked(api.put).mockResolvedValue({ data: { data: product } });

    const name = await renderAndHydrate();
    const color = (await screen.findByLabelText(
      "Màu sắc cho biến thể 1",
    )) as HTMLSelectElement;
    const size = screen.getByLabelText("Size cho biến thể 1") as HTMLSelectElement;
    expect(color.value).toBe("3");
    expect(size.value).toBe("4");

    fireEvent.change(name, { target: { value: "Sản phẩm B" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    const payload = vi.mocked(api.put).mock.calls[0][1] as {
      variants: Array<Record<string, unknown>>;
    };
    expect(payload.variants[0].attribute_value_ids).toEqual([3, 4]);
    expect(payload.variants[1]).not.toHaveProperty("attribute_value_ids");
  });

  it("submits changed color and size assignments while preserving the other attribute", async () => {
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
        values: [
          { id: 4, value: "M" },
          { id: 5, value: "L" },
        ],
      },
    ];
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/admin/subscription/entitlements") return entitlementResponse();
      if (url === "/admin/products/7") {
        return {
          data: {
            data: {
              ...product,
              variants: [
                { ...product.variants[0], attribute_values: [{ id: 3 }, { id: 4 }] },
                product.variants[1],
              ],
            },
          },
        };
      }
      if (url === "/admin/attributes") return { data: { data: attributes } };
      return readOnlyGet(url);
    });
    vi.mocked(api.put).mockResolvedValue({ data: { data: product } });

    await renderAndHydrate();
    const color = (await screen.findByLabelText(
      "Màu sắc cho biến thể 1",
    )) as HTMLSelectElement;
    fireEvent.change(color, { target: { value: "6" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    const payload = vi.mocked(api.put).mock.calls[0][1] as {
      variants: Array<Record<string, unknown>>;
    };
    expect(payload.variants[0].attribute_value_ids).toEqual([4, 6]);
  });

  it("submits newly assigned color and size values on a variant that had no linked attributes", async () => {
    const attributes = [
      {
        id: 1,
        name: "Màu sắc",
        code: "color",
        values: [{ id: 3, value: "Đỏ" }],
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
      if (url === "/admin/products/7") {
        return {
          data: {
            data: {
              ...product,
              variants: product.variants.map((variant) => ({
                ...variant,
                attribute_values: [],
              })),
            },
          },
        };
      }
      if (url === "/admin/attributes") return { data: { data: attributes } };
      return readOnlyGet(url);
    });
    vi.mocked(api.put).mockResolvedValue({ data: { data: product } });

    await renderAndHydrate();
    fireEvent.change(await screen.findByLabelText("Màu sắc cho biến thể 1"), {
      target: { value: "3" },
    });
    fireEvent.change(screen.getByLabelText("Size cho biến thể 1"), {
      target: { value: "4" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    const payload = vi.mocked(api.put).mock.calls[0][1] as {
      variants: Array<Record<string, unknown>>;
    };
    expect(payload.variants[0].attribute_value_ids).toEqual([3, 4]);
    expect(payload.variants[1]).not.toHaveProperty("attribute_value_ids");
  });

  it("submits [] when a previously linked attribute value is deliberately cleared", async () => {
    const attributes = [
      {
        id: 1,
        name: "Màu sắc",
        code: "color",
        values: [{ id: 3, value: "Đỏ" }],
      },
    ];
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/admin/subscription/entitlements") return entitlementResponse();
      if (url === "/admin/products/7") {
        return {
          data: {
            data: {
              ...product,
              variants: [
                { ...product.variants[0], attribute_values: [{ id: 3 }] },
                product.variants[1],
              ],
            },
          },
        };
      }
      if (url === "/admin/attributes") return { data: { data: attributes } };
      return readOnlyGet(url);
    });
    vi.mocked(api.put).mockResolvedValue({ data: { data: product } });

    await renderAndHydrate();
    const color = (await screen.findByLabelText(
      "Màu sắc cho biến thể 1",
    )) as HTMLSelectElement;
    fireEvent.change(color, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    const payload = vi.mocked(api.put).mock.calls[0][1] as {
      variants: Array<Record<string, unknown>>;
    };
    expect(payload.variants[0].attribute_value_ids).toEqual([]);
  });

  it("omits attribute_value_ids for persisted variants when attributes permission is missing", async () => {
    access.current = {
      can: (permission) => permission !== "attributes.view",
      tenantId: "tenant-1",
      loading: false,
    };
    vi.mocked(api.put).mockResolvedValue({ data: { data: product } });

    const name = await renderAndHydrate();
    fireEvent.change(name, { target: { value: "Sản phẩm B" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(api.get).not.toHaveBeenCalledWith("/admin/attributes", expect.anything());
    const payload = vi.mocked(api.put).mock.calls[0][1] as {
      variants: Array<Record<string, unknown>>;
    };
    expect(payload.variants[0]).not.toHaveProperty("attribute_value_ids");
    expect(payload.variants[1]).not.toHaveProperty("attribute_value_ids");
  });

  it("submits attribute_value_ids: [] for a newly added SKU on edit without attributes", async () => {
    vi.mocked(api.put).mockResolvedValue({ data: { data: product } });

    await renderAndHydrate();
    fireEvent.click(screen.getByRole("button", { name: "Thêm biến thể SKU" }));
    fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    const payload = vi.mocked(api.put).mock.calls[0][1] as {
      variants: Array<Record<string, unknown>>;
    };
    expect(payload.variants).toHaveLength(3);
    expect(payload.variants[0].attribute_value_ids).toEqual([3]);
    expect(payload.variants[1]).not.toHaveProperty("attribute_value_ids");
    expect(payload.variants[2]).not.toHaveProperty("id");
    expect(payload.variants[2].attribute_value_ids).toEqual([]);
  });

  it("maps a 422 onto the matching row and keeps the typed value", async () => {
    vi.mocked(api.put).mockRejectedValue({
      response: {
        status: 422,
        data: {
          message: "The given data was invalid.",
          errors: { "variants.1.sku": ["Mã SKU đã tồn tại."] },
        },
      },
    });

    await renderAndHydrate();
    fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));

    expect(await screen.findByText("Mã SKU đã tồn tại.")).toBeTruthy();
    expect(
      (screen.getAllByLabelText("Mã SKU *")[1] as HTMLInputElement).value,
    ).toBe("SKU-2");
  });

  it("maps a payload index back to the visible row after a deleted variant", async () => {
    vi.mocked(api.put).mockRejectedValue({
      response: {
        status: 422,
        data: {
          message: "The given data was invalid.",
          errors: { "variants.0.sku": ["Mã SKU bị trùng."] },
        },
      },
    });

    await renderAndHydrate();
    fireEvent.click(screen.getByRole("button", { name: "Xóa biến thể 1" }));

    const remaining = screen.getAllByLabelText("Mã SKU *") as HTMLInputElement[];
    expect(remaining).toHaveLength(1);
    expect(remaining[0].value).toBe("SKU-2");

    fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));

    expect(await screen.findByText("Mã SKU bị trùng.")).toBeTruthy();
    expect(remaining[0].getAttribute("aria-invalid")).toBe("true");
    expect(remaining[0].value).toBe("SKU-2");
  });

  it("hydrates shared field markup and styles for name, base price and variants", async () => {
    await renderAndHydrate();

    const name = screen.getByLabelText("Tên sản phẩm *") as HTMLInputElement;
    expect(name.id).toBe("product-name");
    expect(name.type).toBe("text");
    expect(name.required).toBe(true);
    expect(name.value).toBe("Sản phẩm A");
    expect(name.className).toBe(
      "w-full px-3 py-2 text-sm border border-[var(--app-input)] rounded-lg focus:ring-2 focus:ring-[var(--app-focus)] bg-[var(--app-card)] text-[var(--app-card-foreground)] placeholder:text-[var(--app-muted-foreground)]",
    );
    expect(name.getAttribute("aria-invalid")).toBeNull();
    expect(name.getAttribute("aria-describedby")).toBeNull();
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
    expect(basePrice.value).toBe("120000");
    expect(basePrice.getAttribute("aria-invalid")).toBeNull();
    expect(basePrice.getAttribute("aria-describedby")).toBeNull();
    expect(basePrice.className).toBe(
      "w-full px-3 py-2 text-sm border border-[var(--app-input)] rounded-lg focus:ring-2 focus:ring-[var(--app-focus)] bg-[var(--app-card)] text-[var(--app-card-foreground)] placeholder:text-[var(--app-muted-foreground)] font-semibold",
    );

    const prices = screen.getAllByLabelText(
      "Giá bán (VND) *",
    ) as HTMLInputElement[];
    expect(prices.map((input) => input.id)).toEqual([
      "variant-0-price",
      "variant-1-price",
    ]);
    expect(prices.map((input) => input.value)).toEqual(["120000", "130000"]);
    expect(prices[0].className).toBe(
      "w-full px-2.5 py-1.5 text-xs border border-[var(--app-input)] rounded bg-[var(--app-card)] text-[var(--app-card-foreground)] placeholder:text-[var(--app-muted-foreground)]",
    );
    expect(
      document.querySelector('label[for="variant-0-price"]')?.className,
    ).toBe(
      "block text-[11px] font-medium text-[var(--app-muted-foreground)] mb-1",
    );
  });

  it("keeps zero base and variant prices on edit instead of clearing them", async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/admin/subscription/entitlements") return entitlementResponse();
      if (url === "/admin/products/7") {
        return {
          data: {
            data: {
              ...product,
              base_price: 0,
              variants: [
                { ...product.variants[0], price: 0 },
                product.variants[1],
              ],
            },
          },
        };
      }
      return readOnlyGet(url);
    });

    await renderAndHydrate();

    expect(
      (screen.getByLabelText("Giá niêm yết cơ bản (VND) *") as HTMLInputElement)
        .value,
    ).toBe("0");
    expect(
      (screen.getAllByLabelText("Giá bán (VND) *")[0] as HTMLInputElement).value,
    ).toBe("0");
  });

  it("maps a 422 variant price onto the remaining row after a delete", async () => {
    vi.mocked(api.put).mockRejectedValue({
      response: {
        status: 422,
        data: {
          message: "The given data was invalid.",
          errors: { "variants.0.price": ["Giá bán không hợp lệ."] },
        },
      },
    });

    await renderAndHydrate();
    fireEvent.click(screen.getByRole("button", { name: "Xóa biến thể 1" }));

    const remainingPrice = document.getElementById(
      "variant-1-price",
    ) as HTMLInputElement;
    expect(remainingPrice.value).toBe("130000");

    fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));

    const error = await screen.findByText("Giá bán không hợp lệ.");
    expect(error.id).toBe("variant-1-price-error");
    expect(error.getAttribute("role")).toBe("alert");
    expect(remainingPrice.getAttribute("aria-invalid")).toBe("true");
    expect(remainingPrice.getAttribute("aria-describedby")).toBe(
      "variant-1-price-error",
    );
    expect(remainingPrice.value).toBe("130000");
  });
});
