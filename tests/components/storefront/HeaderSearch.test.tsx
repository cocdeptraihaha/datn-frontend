import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HeaderSearch from "@/components/storefront/HeaderSearch";

interface QueryResponse {
  data?: unknown;
  isPending: boolean;
  isError: boolean;
}

const { pushMock, state } = vi.hoisted(() => ({
  pushMock: vi.fn(),
  state: {
    calls: [] as Array<{ params?: Record<string, unknown>; enabled?: boolean }>,
    responses: new Map<string, QueryResponse>(),
    defaultResponse: { data: { data: [] }, isPending: false, isError: false } as QueryResponse,
    refetchMock: vi.fn(),
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

vi.mock("@/features/catalog/queries", () => ({
  useProductsQuery: (params?: Record<string, unknown>, enabled?: boolean) => {
    state.calls.push({ params, enabled });
    const search = typeof params?.search === "string" ? params.search : "";
    return {
      ...(state.responses.get(search) ?? state.defaultResponse),
      refetch: state.refetchMock,
    };
  }
}));

const makeProduct = (id: number, name: string, overrides: Record<string, unknown> = {}) => ({
  id,
  name,
  slug: `sp-${id}`,
  brand: "Bếp Nhà",
  base_price: 100000,
  category: { id: 1, name: "Đồ bếp", slug: "do-bep" },
  thumbnail: null,
  images: [],
  variants: [{ id, sku: `SKU-${id}`, price: 100000, stock_quantity: 2, available: 2 }],
  ...overrides,
});

describe("HeaderSearch", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    pushMock.mockReset();
    state.refetchMock.mockReset();
    state.calls = [];
    state.responses = new Map();
    state.defaultResponse = { data: { data: [] }, isPending: false, isError: false };
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("keeps the mobile 48px input, 16px text and 44px clear button", () => {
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

  it("queries the remote endpoint after 400ms and caps suggestions at 8", () => {
    state.responses.set("Áo", {
      data: { data: Array.from({ length: 10 }, (_, index) => makeProduct(index + 1, `Áo ${index + 1}`)) },
      isPending: false,
      isError: false,
    });

    render(<HeaderSearch />);
    const input = screen.getByRole("combobox", { name: "Tìm kiếm sản phẩm" });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "Áo" } });

    expect(screen.getByText("Đang tải sản phẩm...")).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(399);
    });
    expect(state.calls.some((call) => call.params?.search === "Áo")).toBe(false);

    act(() => {
      vi.advanceTimersByTime(1);
    });

    const searchCall = state.calls.find((call) => call.params?.search === "Áo");
    expect(searchCall?.params).toEqual(
      expect.objectContaining({ per_page: 8, search: "Áo", sort: "relevance" }),
    );
    expect(screen.getAllByRole("option")).toHaveLength(8);

    const allResults = screen.getByRole("link", { name: /Xem tất cả kết quả/ });
    expect(allResults.getAttribute("href")).toBe(`/collections/all?search=${encodeURIComponent("Áo")}`);
  });

  it("hides old results while a new term debounces and resets the debounce timer", () => {
    state.defaultResponse = {
      data: { data: [makeProduct(1, "Áo cũ")] },
      isPending: false,
      isError: false,
    };
    state.responses.set("quan", {
      data: { data: [makeProduct(2, "Quần mới")] },
      isPending: false,
      isError: false,
    });

    render(<HeaderSearch />);
    const input = screen.getByRole("combobox", { name: "Tìm kiếm sản phẩm" });
    fireEvent.focus(input);
    expect(screen.getByText("Áo cũ")).toBeTruthy();

    fireEvent.change(input, { target: { value: "q" } });
    expect(screen.queryByText("Áo cũ")).toBeNull();
    expect(screen.getByText("Đang tải sản phẩm...")).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(200);
    });
    fireEvent.change(input, { target: { value: "quan" } });
    act(() => {
      vi.advanceTimersByTime(399);
    });
    expect(state.calls.some((call) => call.params?.search === "q")).toBe(false);
    expect(screen.queryByText("Áo cũ")).toBeNull();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(state.calls.some((call) => call.params?.search === "quan")).toBe(true);
    expect(screen.getByText("Quần mới")).toBeTruthy();
    expect(screen.queryByText("Áo cũ")).toBeNull();
  });

  it("shows error and empty states with retry and suggested terms", () => {
    state.responses.set("loi", { data: undefined, isPending: false, isError: true });
    state.responses.set("khong", { data: { data: [] }, isPending: false, isError: false });

    const first = render(<HeaderSearch />);
    let input = screen.getByRole("combobox", { name: "Tìm kiếm sản phẩm" });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "loi" } });
    act(() => {
      vi.advanceTimersByTime(400);
    });

    expect(screen.getByRole("alert").textContent).toContain(
      "Không tìm được sản phẩm. Vui lòng thử lại.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(state.refetchMock).toHaveBeenCalledTimes(1);
    first.unmount();

    render(<HeaderSearch />);
    input = screen.getByRole("combobox", { name: "Tìm kiếm sản phẩm" });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "khong" } });
    act(() => {
      vi.advanceTimersByTime(400);
    });

    expect(screen.getByText("Không tìm thấy sản phẩm cho “khong”.")).toBeTruthy();
    expect(screen.getByText(/Thử tìm/)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Xem tất cả kết quả/ })).toBeTruthy();
  });

  it("renders product image, current price and stock status", () => {
    state.responses.set("chao", {
      data: {
        data: [
          makeProduct(3, "Chảo chống dính", {
            base_price: 250000,
            thumbnail: { media: { url: "http://cdn.test/chao.jpg" } },
            variants: [{ id: 3, sku: "CH-1", price: 250000, stock_quantity: 0, available: 0 }],
          }),
        ],
      },
      isPending: false,
      isError: false,
    });

    render(<HeaderSearch />);
    const input = screen.getByRole("combobox", { name: "Tìm kiếm sản phẩm" });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "chao" } });
    act(() => {
      vi.advanceTimersByTime(400);
    });

    const option = screen.getByRole("option");
    expect(option.querySelector("img")?.getAttribute("src")).toContain("cdn.test/chao.jpg");
    expect(screen.getByText("Chảo chống dính").className).toContain("max-sm:text-base");
    expect(screen.getByText(/250\.000/)).toBeTruthy();
    expect(screen.getByText("Hết hàng")).toBeTruthy();
    expect(screen.getByText("Hết hàng").className).toContain("shrink-0");
  });

  it("keeps readable result typography and hides keyboard hints on mobile", () => {
    state.responses.set("ao", {
      data: { data: [makeProduct(1, "Áo thun")] },
      isPending: false,
      isError: false,
    });

    render(<HeaderSearch />);
    const input = screen.getByRole("combobox", { name: "Tìm kiếm sản phẩm" });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "ao" } });
    act(() => {
      vi.advanceTimersByTime(400);
    });

    const option = screen.getByRole("option");
    expect(option.className).toContain("min-h-11");
    expect(option.className).toContain("focus-visible:ring-tenant-primary");
    expect(screen.getByText("Áo thun").className).toContain("max-sm:text-base");
    expect(screen.getByText("Đồ bếp").className).toContain("max-sm:text-sm");

    const hints = screen.getByText("Esc").parentElement?.parentElement;
    expect(hints?.className).toContain("max-sm:hidden");
  });

  it("searches on Enter by default even when suggestions have settled", () => {
    state.defaultResponse = {
      data: { data: [makeProduct(1, "Áo thun"), makeProduct(2, "Quần jean")] },
      isPending: false,
      isError: false,
    };
    state.responses.set("ao", {
      data: { data: [makeProduct(3, "Áo mới")] },
      isPending: false,
      isError: false,
    });

    render(<HeaderSearch />);
    const input = screen.getByRole("combobox", { name: "Tìm kiếm sản phẩm" });
    fireEvent.focus(input);

    const initialOptions = screen.getAllByRole("option");
    expect(initialOptions).toHaveLength(2);
    expect(initialOptions.every((option) => option.getAttribute("aria-selected") === "false")).toBe(
      true,
    );
    expect(input.getAttribute("aria-activedescendant")).toBeNull();

    fireEvent.keyDown(input, { key: "Enter" });
    expect(pushMock).toHaveBeenLastCalledWith("/collections/all");
    expect(screen.queryByRole("listbox")).toBeNull();

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "ao" } });
    act(() => {
      vi.advanceTimersByTime(400);
    });

    expect(screen.getByText("Áo mới")).toBeTruthy();
    expect(screen.getByRole("option").getAttribute("aria-selected")).toBe("false");
    expect(input.getAttribute("aria-activedescendant")).toBeNull();

    fireEvent.keyDown(input, { key: "Enter" });
    expect(pushMock).toHaveBeenLastCalledWith("/collections/all?search=ao");
    expect(pushMock).not.toHaveBeenCalledWith("/products/sp-3");
  });

  it("selects first on ArrowDown, last on ArrowUp, and opens the selected result", () => {
    state.defaultResponse = {
      data: {
        data: [
          makeProduct(1, "Áo thun"),
          makeProduct(2, "Quần jean"),
          makeProduct(3, "Giày thể thao"),
        ],
      },
      isPending: false,
      isError: false,
    };

    render(<HeaderSearch />);
    const input = screen.getByRole("combobox", { name: "Tìm kiếm sản phẩm" });
    fireEvent.focus(input);

    let options = screen.getAllByRole("option");
    expect(options[0].getAttribute("aria-selected")).toBe("false");

    fireEvent.keyDown(input, { key: "ArrowDown" });
    options = screen.getAllByRole("option");
    expect(options[0].getAttribute("aria-selected")).toBe("true");
    expect(input.getAttribute("aria-activedescendant")).toBe(options[0].getAttribute("id"));

    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(screen.getAllByRole("option")[1].getAttribute("aria-selected")).toBe("true");

    fireEvent.keyDown(input, { key: "Enter" });
    expect(pushMock).toHaveBeenLastCalledWith("/products/sp-2");
    expect(screen.queryByRole("listbox")).toBeNull();

    fireEvent.focus(input);
    expect(screen.getAllByRole("option")[0].getAttribute("aria-selected")).toBe("false");

    fireEvent.keyDown(input, { key: "ArrowUp" });
    options = screen.getAllByRole("option");
    expect(options[options.length - 1].getAttribute("aria-selected")).toBe("true");
    expect(input.getAttribute("aria-activedescendant")).toBe(
      options[options.length - 1].getAttribute("id"),
    );

    fireEvent.keyDown(input, { key: "Enter" });
    expect(pushMock).toHaveBeenLastCalledWith("/products/sp-3");

    fireEvent.focus(input);
    fireEvent.click(screen.getAllByRole("option")[2]);
    expect(pushMock).toHaveBeenLastCalledWith("/products/sp-3");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("resets selection on typing, Escape, clear and reopen", () => {
    state.defaultResponse = {
      data: { data: [makeProduct(1, "Áo thun"), makeProduct(2, "Quần jean")] },
      isPending: false,
      isError: false,
    };
    state.responses.set("ao", {
      data: { data: [makeProduct(1, "Áo thun"), makeProduct(2, "Quần jean")] },
      isPending: false,
      isError: false,
    });

    render(<HeaderSearch />);
    const input = screen.getByRole("combobox", { name: "Tìm kiếm sản phẩm" });
    fireEvent.focus(input);
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(screen.getAllByRole("option")[0].getAttribute("aria-selected")).toBe("true");

    fireEvent.change(input, { target: { value: "ao" } });
    expect(input.getAttribute("aria-activedescendant")).toBeNull();
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(screen.getAllByRole("option")[0].getAttribute("aria-selected")).toBe("false");

    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(screen.getAllByRole("option")[0].getAttribute("aria-selected")).toBe("true");

    fireEvent.keyDown(input, { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();

    fireEvent.focus(input);
    expect(screen.getAllByRole("option")[0].getAttribute("aria-selected")).toBe("false");

    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(screen.getAllByRole("option")[0].getAttribute("aria-selected")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Xóa nội dung tìm kiếm" }));

    expect(input.getAttribute("aria-activedescendant")).toBeNull();
    expect(
      screen
        .getAllByRole("option")
        .every((option) => option.getAttribute("aria-selected") === "false"),
    ).toBe(true);
  });
});
