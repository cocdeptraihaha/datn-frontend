import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import OnlineStorePagesPage from "./page";

const { pages } = vi.hoisted(() => ({
  pages: [
    {
      slug: "home",
      title: "Trang chủ",
      page_type: "home",
      draft_version: 7,
      published_version: 4,
      published_at: null,
      updated_at: null,
      has_unpublished_changes: true,
    },
    {
      slug: "about",
      title: "Giới thiệu",
      page_type: "content",
      draft_version: 2,
      published_version: 1,
      published_at: null,
      updated_at: null,
      has_unpublished_changes: false,
    },
  ],
}));

vi.mock("next/link", () => ({
  default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a {...props}>{children}</a>
  ),
}));

vi.mock("@/components/admin/AdminAccessProvider", () => ({
  useAdminAccess: () => ({ can: () => true, loading: false }),
}));

vi.mock("@/lib/queries", () => ({
  sitePagesQueryOptions: { queryKey: ["admin", "site-pages"], queryFn: async () => [] },
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: pages, isLoading: false, isError: false }),
}));

describe("OnlineStorePagesPage", () => {
  afterEach(() => cleanup());

  it("shows the ! marker without any version counters", () => {
    render(<OnlineStorePagesPage />);

    expect(screen.getByLabelText("Có thay đổi chưa xuất bản")).toBeTruthy();
    expect(screen.getByText("Nháp")).toBeTruthy();
    expect(screen.getByText("Đã xuất bản")).toBeTruthy();
    expect(screen.queryByText(/phiên bản/i)).toBeNull();
    expect(screen.queryByText(/\bv\d+\b/i)).toBeNull();
  });
});