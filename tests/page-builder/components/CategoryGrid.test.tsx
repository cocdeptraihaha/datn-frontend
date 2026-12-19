import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryWrapper } from "../../support/test-utils";
import CategoryGrid from "@/page-builder/components/CategoryGrid";

const { apiGet, pathState } = vi.hoisted(() => ({
  apiGet: vi.fn(),
  pathState: { path: "/admin/online-store/pages/home" },
}));

vi.mock("@/lib/api", () => ({
  default: { get: apiGet },
}));

vi.mock("next/navigation", () => ({
  usePathname: () => pathState.path,
}));

describe("CategoryGrid data source", () => {
  beforeEach(() => {
    apiGet.mockReset();
  });

  afterEach(() => {
    cleanup();
    pathState.path = "/admin/online-store/pages/home";
  });

  it("uses the admin catalog endpoint inside the editor", async () => {
    apiGet.mockResolvedValue({
      data: { data: [{ id: 1, name: "Áo", slug: "ao" }] },
    });

    render(<CategoryGrid title="Danh mục" />, { wrapper: QueryWrapper });

    await waitFor(() =>
      expect(apiGet).toHaveBeenCalledWith(
        "/admin/categories",
        expect.objectContaining({ params: expect.objectContaining({ per_page: 6 }) }),
      ),
    );
    expect(await screen.findByText("Áo")).toBeTruthy();
    const label = screen.getByText("Áo");
    expect(label.className).toContain("sm:text-sm");
    expect(label.className).toContain("max-sm:text-sm");
    expect(label.className).toContain("break-words");
  });

  it("uses the public endpoint on the storefront", async () => {
    pathState.path = "/lshop";
    apiGet.mockResolvedValue({
      data: { data: [{ id: 2, name: "Quần", slug: "quan" }] },
    });

    render(<CategoryGrid title="Danh mục" />, { wrapper: QueryWrapper });

    await waitFor(() => expect(apiGet).toHaveBeenCalledWith("/categories", expect.anything()));
    expect(await screen.findByText("Quần")).toBeTruthy();
  });
});
