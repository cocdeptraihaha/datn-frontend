import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "@/test-utils";
import AdminProductDetailPage from "./page";

const { pushMock, access } = vi.hoisted(() => ({
  pushMock: vi.fn(),
  access: {
    current: {
      can: () => true,
      tenantId: "tenant-1",
      loading: false,
    },
  },
}));

vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, replace: vi.fn() }),
  useParams: () => ({ identifier: "7" }),
}));
vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...rest
  }: {
    children: React.ReactNode;
    href: string;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("next/image", () => ({
  default: ({ alt, src }: { alt: string; src: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img alt={alt} src={typeof src === "string" ? src : "image"} />
  ),
}));
vi.mock("@/components/admin/AdminAccessProvider", () => ({
  useAdminAccess: () => access.current,
}));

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
            attribute_value_ids: [],
          },
        ],
      },
      { headers: { "X-Tenant-Id": "tenant-1" } },
    );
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
});
