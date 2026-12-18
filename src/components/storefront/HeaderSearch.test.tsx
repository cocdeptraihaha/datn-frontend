import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import HeaderSearch from "./HeaderSearch";

const { pushMock } = vi.hoisted(() => ({ pushMock: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

vi.mock("@/lib/queries", () => ({
  useProductsQuery: () => ({
    data: {
      data: [
        { id: 1, name: "Áo thun", slug: "ao-thun", brand: "Nếp Nhà", base_price: 150000 },
      ],
    },
    isPending: false,
  }),
}));

describe("HeaderSearch mobile layout", () => {
  afterEach(() => {
    cleanup();
    pushMock.mockReset();
  });

  it("uses a 48px input with 16px text and a 44px clear button", () => {
    render(<HeaderSearch />);

    const input = screen.getByRole("combobox", { name: "Tìm kiếm sản phẩm" });
    expect(input.className).toContain("max-sm:h-12");
    expect(input.className).toContain("max-sm:text-base");
    expect(input.className).toContain("max-sm:pr-14");

    fireEvent.change(input, { target: { value: "Áo" } });

    const clear = screen.getByRole("button", { name: "Xóa nội dung tìm kiếm" });
    expect(clear.className).toContain("max-sm:h-11");
    expect(clear.className).toContain("max-sm:w-11");
  });

  it("keeps result typography readable and hides keyboard hints on mobile", () => {
    render(<HeaderSearch />);

    const input = screen.getByRole("combobox", { name: "Tìm kiếm sản phẩm" });
    fireEvent.focus(input);

    const option = screen.getByRole("option");
    expect(option.className).toContain("min-h-11");
    expect(option.className).toContain("focus-visible:ring-tenant-primary");

    expect(screen.getByText("Áo thun").className).toContain("max-sm:text-base");
    expect(screen.getByText("Nếp Nhà").className).toContain("max-sm:text-sm");

    const hints = screen.getByText("Esc").parentElement?.parentElement;
    expect(hints?.className).toContain("max-sm:hidden");
  });
});
