import { cleanup, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import type { AnchorHTMLAttributes } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EditorPalette, useShopPreviewTheme } from "@/page-builder/editor/EditorPalette";
import { fetchSitePage, type AdminSitePage } from "@/page-builder/services/site-pages";

vi.mock("next/link", () => ({
  default: ({ children, ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a {...props}>{children}</a>
  ),
}));

vi.mock("@/page-builder/services/site-pages", () => ({
  fetchSitePage: vi.fn(),
}));

const fetchHome = fetchSitePage as unknown as ReturnType<typeof vi.fn>;

const makeHomePage = (overrides: Record<string, unknown> = {}) =>
  ({
    slug: "home",
    title: "Trang chủ",
    page_type: "home",
    draft_data: {
      content: [],
      root: { props: { theme: { primary: "#112233", accent: "not-a-color" } } },
    },
    draft_version: 1,
    published_version: null,
    published_at: null,
    updated_at: null,
    unpublished_changes: [],
    ...overrides,
  }) as unknown as AdminSitePage;

beforeEach(() => {
  fetchHome.mockReset();
});

afterEach(cleanup);

describe("EditorPalette", () => {
  it("opens the existing root theme fields on the home page", () => {
    const onOpenRoot = vi.fn();
    render(<EditorPalette slug="home" onOpenRoot={onOpenRoot} disabled={false} />);

    const trigger = screen.getByRole("button", { name: "Màu sắc" });
    expect(trigger.textContent).toContain("Màu sắc");
    fireEvent.click(trigger);

    expect(onOpenRoot).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("explains the global home theme on other pages and opens it in a new tab", () => {
    const onOpenRoot = vi.fn();
    render(<EditorPalette slug="about" onOpenRoot={onOpenRoot} disabled={false} />);

    const trigger = screen.getByRole("button", { name: "Màu sắc" });
    fireEvent.click(trigger);

    const dialog = screen.getByRole("dialog", { name: "Màu sắc cửa hàng" });
    expect(dialog.className).toContain("fixed");
    expect(dialog.className).toContain("inset-x-2");
    expect(dialog.className).toContain("sm:absolute");
    const link = screen.getByRole("link", { name: "Mở bảng màu tại trang chủ" });
    expect(link.getAttribute("href")).toBe("/admin/online-store/pages/home?panel=theme");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(onOpenRoot).not.toHaveBeenCalled();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("disables the palette trigger", () => {
    render(<EditorPalette slug="about" onOpenRoot={vi.fn()} disabled />);

    const trigger = screen.getByRole("button", { name: "Màu sắc" }) as HTMLButtonElement;
    expect(trigger.disabled).toBe(true);
    fireEvent.click(trigger);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("useShopPreviewTheme", () => {
  it("does not call the API or override the theme on home", () => {
    const { result } = renderHook(() => useShopPreviewTheme("home"));

    expect(result.current).toBeNull();
    expect(fetchHome).not.toHaveBeenCalled();
  });

  it("loads the shop theme from the admin home page draft fallback", async () => {
    fetchHome.mockResolvedValue(makeHomePage());

    const { result } = renderHook(() => useShopPreviewTheme("about"));

    await waitFor(() => expect(result.current).toEqual({ primary: "#112233" }));
    expect(fetchHome).toHaveBeenCalledWith("home");
  });

  it("prefers published data when the API provides it", async () => {
    fetchHome.mockResolvedValue(
      makeHomePage({
        draft_data: { content: [], root: { props: { theme: { primary: "#111111" } } } },
        published_data: { content: [], root: { props: { theme: { primary: "#abcdef" } } } },
      }),
    );

    const { result } = renderHook(() => useShopPreviewTheme("about"));

    await waitFor(() => expect(result.current).toEqual({ primary: "#abcdef" }));
  });

  it("falls back to null when loading the home page fails", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    fetchHome.mockRejectedValue(new Error("offline"));

    const { result } = renderHook(() => useShopPreviewTheme("about"));

    await waitFor(() => expect(errorSpy).toHaveBeenCalled());
    expect(result.current).toBeNull();
    errorSpy.mockRestore();
  });

  it("ignores a resolved response after unmount", async () => {
    let resolveHome: (page: AdminSitePage) => void = () => {};
    fetchHome.mockReturnValue(
      new Promise<AdminSitePage>((resolve) => {
        resolveHome = resolve;
      }),
    );

    const { result, unmount } = renderHook(() => useShopPreviewTheme("about"));
    unmount();
    resolveHome(makeHomePage());
    await Promise.resolve();

    expect(result.current).toBeNull();
  });
});
