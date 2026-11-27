import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryWrapper } from "@/test-utils";
import ProductSearch from "./ProductSearch";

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

vi.mock("next/link", () => ({
  default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a {...props}>{children}</a>
  ),
}));

describe("ProductSearch data source", () => {
  beforeEach(() => {
    apiGet.mockReset();
    apiGet.mockResolvedValue({ data: { data: [] } });
  });

  afterEach(() => {
    cleanup();
    pathState.path = "/admin/online-store/pages/home";
  });

  it("queries the admin catalog inside the editor", async () => {
    render(<ProductSearch title="Tìm" />, { wrapper: QueryWrapper });

    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "ao" } });

    await waitFor(() =>
      expect(apiGet).toHaveBeenCalledWith(
        "/admin/products",
        expect.objectContaining({ params: expect.objectContaining({ search: "ao" }) }),
      ),
    );
  });

  it("queries the tenant catalog on the storefront", async () => {
    pathState.path = "/lshop";
    render(<ProductSearch title="Tìm" />, { wrapper: QueryWrapper });

    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "quan" } });

    await waitFor(() =>
      expect(apiGet).toHaveBeenCalledWith(
        "/products",
        expect.objectContaining({ params: expect.objectContaining({ search: "quan" }) }),
      ),
    );
  });
});