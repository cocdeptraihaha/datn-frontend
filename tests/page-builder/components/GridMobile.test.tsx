import type { CSSProperties } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryWrapper } from "../../support/test-utils";
import { ProductLayoutProvider } from "@/page-builder/product/product-context";
import GridSection from "@/page-builder/components/GridSection";
import ProductPurchase from "@/page-builder/components/ProductPurchase";

const { apiGet, addMock, buyNowMock, pushMock, tenantInfoMock } = vi.hoisted(() => ({
  apiGet: vi.fn(),
  addMock: vi.fn(async () => undefined),
  buyNowMock: vi.fn(() => "buy-session"),
  pushMock: vi.fn(),
  tenantInfoMock: vi.fn(),
}));

vi.mock("@/lib/api", () => ({ default: { get: apiGet } }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
  usePathname: () => "/",
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock("@/features/cart/queries", () => ({
  useAddCartItemMutation: () => ({ isPending: false, mutateAsync: addMock }),
  useBuyNowCheckout: () => buyNowMock
}));
vi.mock("@/features/catalog/queries", () => ({
  useTenantInfoQuery: (enabled?: boolean) => tenantInfoMock(enabled)
}));

type SlotProps = {
  className?: string;
  style?: CSSProperties;
  "data-puck-column"?: string;
};

const slot = (label: string) => {
  const Slot = (props?: SlotProps) => (
    <div
      className={props?.className}
      style={props?.style}
      data-slot={label}
      data-puck-column={props?.["data-puck-column"]}
    >
      {label}
    </div>
  );
  Slot.displayName = "Slot";
  return Slot;
};

const product = {
  id: 1,
  name: "Sản phẩm thử",
  slug: "san-pham-thu",
  base_price: 1000000,
  category: { id: 2, name: "Điện thoại", slug: "dien-thoai" },
  thumbnail: { media: { url: "http://cdn.test/thumb.jpg" } },
  variants: [
    { id: 11, sku: "TRANG", price: 1000000, stock_quantity: 5, options_summary: { "Màu sắc": "Trắng" } },
  ],
};

describe("Mobile grid and purchase layout", () => {
  afterEach(() => cleanup());

  beforeEach(() => {
    apiGet.mockReset();
    addMock.mockClear();
    buyNowMock.mockClear();
    pushMock.mockClear();
    tenantInfoMock.mockReset();
    tenantInfoMock.mockReturnValue({
      data: { data: { status: "active", open_for_sales: true, notice: null } },
    });
    apiGet.mockResolvedValue({ data: { data: product } });
  });

  it("caps horizontal grid gaps relative to content width while keeping vertical gaps", () => {
    const variants: Array<["none" | "sm" | "md" | "lg", string, string | null]> = [
      ["none", "gap-0", null],
      ["sm", "puck-grid-gap-sm", ".puck-grid.puck-grid-gap-sm { row-gap: 0.75rem; column-gap: min(0.75rem, 4%); }"],
      ["md", "puck-grid-gap-md", ".puck-grid.puck-grid-gap-md { row-gap: 1.25rem; column-gap: min(1.25rem, 4%); }"],
      ["lg", "puck-grid-gap-lg", ".puck-grid.puck-grid-gap-lg { row-gap: 2rem; column-gap: min(2rem, 4%); }"],
    ];

    for (const [gap, expectedClass, expectedRule] of variants) {
      const { unmount } = render(
        <GridSection preset="thirds" gap={gap} column1={slot("mot")} column2={slot("hai")} />,
      );
      const grid = document.querySelector(".puck-grid");
      expect(grid?.className).toContain(expectedClass);
      if (gap !== "none") {
        expect(grid?.className).not.toContain("gap-8");
        expect(grid?.className).not.toContain("gap-5");
        expect(grid?.className).not.toContain("gap-3");
      }

      const css = document.querySelector("style")?.textContent ?? "";
      if (expectedRule) {
        expect(css).toContain(expectedRule);
      }
      expect(css).toContain("min-width: 0");
      expect(css).toContain("overflow-wrap: anywhere");
      expect(css).not.toContain("overflow: hidden");
      unmount();
    }
  });

  it("preserves the sticky column class and desktop sticky rule", () => {
    render(
      <GridSection
        preset="halves"
        stickyColumn="column2"
        column1={slot("mot")}
        column2={slot("hai")}
      />,
    );

    const columns = document.querySelectorAll(".puck-grid-col");
    expect(columns[0]?.className).not.toContain("puck-grid-col--sticky");
    expect(columns[1]?.className).toContain("puck-grid-col--sticky");
    expect(document.querySelector("style")?.textContent).toContain(
      ".puck-grid > .puck-grid-col--sticky { position: sticky; top: 1.5rem; align-self: start; }",
    );
  });

  it("keeps repeated sticky purchase controls inside the parent with unique quantity ids", async () => {
    const { container, rerender } = render(
      <QueryWrapper>
        <ProductLayoutProvider identifier="1" mode="storefront">
          <ProductPurchase stickyMobile spacing="md" />
          <ProductPurchase stickyMobile spacing="md" />
        </ProductLayoutProvider>
      </QueryWrapper>,
    );

    const inputs = await screen.findAllByLabelText("Số lượng");
    expect(inputs).toHaveLength(2);
    const ids = inputs.map((input) => input.id);
    expect(ids[0]).toBeTruthy();
    expect(ids[1]).toBeTruthy();
    expect(ids[0]).not.toBe(ids[1]);

    const labels = document.querySelectorAll<HTMLLabelElement>("label[for]");
    expect(labels).toHaveLength(2);
    expect(labels[0]?.htmlFor).toBe(ids[0]);
    expect(labels[1]?.htmlFor).toBe(ids[1]);

    const wrappers = Array.from(container.children) as HTMLElement[];
    expect(wrappers).toHaveLength(2);
    for (const wrapper of wrappers) {
      expect(wrapper.className).toContain("sticky bottom-0");
      expect(wrapper.className).toContain("p-5");
      expect(wrapper.className).not.toContain("-mx-4");
      expect(wrapper.className).not.toContain("sm:mx-0");
    }

    const quantityControls = container.querySelectorAll("div.w-32");
    expect(quantityControls).toHaveLength(2);
    for (const control of quantityControls) {
      expect(control.className).toContain("max-w-full");
    }

    rerender(
      <QueryWrapper>
        <ProductLayoutProvider identifier="1" mode="storefront">
          <ProductPurchase stickyMobile showQuantity={false} />
        </ProductLayoutProvider>
      </QueryWrapper>,
    );
    expect(screen.queryAllByLabelText("Số lượng")).toHaveLength(0);

    rerender(
      <QueryWrapper>
        <ProductLayoutProvider identifier="1" mode="storefront">
          <ProductPurchase stickyMobile showQuantity />
        </ProductLayoutProvider>
      </QueryWrapper>,
    );
    expect(screen.getAllByLabelText("Số lượng")).toHaveLength(1);
  });
});
