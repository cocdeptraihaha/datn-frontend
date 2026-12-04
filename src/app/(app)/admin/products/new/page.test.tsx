import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "@/test-utils";
import AdminNewProductPage from "./page";

const { pushMock, replaceMock } = vi.hoisted(() => ({
  pushMock: vi.fn(),
  replaceMock: vi.fn(),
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
  useRouter: () => ({ push: pushMock, replace: replaceMock }),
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
vi.mock("@/components/admin/AdminAccessProvider", () => ({
  useAdminAccess: () => ({
    can: () => true,
    tenantId: "tenant-1",
    loading: false,
  }),
}));

afterEach(cleanup);

const readOnlyGet = async (url: string) => {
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

    fireEvent.click(screen.getByRole("button", { name: "Lưu sản phẩm" }));

    expect(await screen.findByText("Tên sản phẩm đã tồn tại.")).toBeTruthy();
    expect(await screen.findByText("Giá bán không hợp lệ.")).toBeTruthy();
    expect(
      (screen.getByLabelText("Tên sản phẩm *") as HTMLInputElement).value,
    ).toBe("Test Product");
    expect(screen.getByLabelText("Mã SKU *")).toBeTruthy();
  });
});
