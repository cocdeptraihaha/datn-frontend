import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AdminQuickSearch from "@/components/admin/AdminQuickSearch";

const { mockPush, accessState } = vi.hoisted(() => {
  const accessState: {
    loading: boolean;
    role: string | null;
    stores: Array<{ id: string; name: string; domain: string | null; role: string }>;
    can: (permission: string) => boolean;
  } = {
    loading: false,
    role: "staff",
    stores: [],
    can: () => false,
  };
  return { mockPush: vi.fn(), accessState };
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

vi.mock("@/components/admin/AdminAccessProvider", () => ({
  useAdminAccess: () => accessState,
}));

beforeEach(() => {
  mockPush.mockReset();
  accessState.loading = false;
  accessState.role = "staff";
  accessState.stores = [];
  accessState.can = (permission: string) =>
    permission === "orders.view" || permission === "site_pages.manage";
});

afterEach(cleanup);

describe("AdminQuickSearch", () => {
  it("hides public announcements from staff without its permission, matching HEAD", () => {
    render(<AdminQuickSearch />);

    const input = screen.getByLabelText("Tìm kiếm nhanh trong khu quản trị");
    fireEvent.change(input, { target: { value: "thông báo" } });

    expect(screen.queryByText("Thông báo nền tảng")).toBeNull();
    expect(screen.getByText("Không tìm thấy mục phù hợp.")).toBeTruthy();
  });

  it("shows public announcements when the account can satisfy the permission", () => {
    accessState.can = () => true;
    render(<AdminQuickSearch />);

    const input = screen.getByLabelText("Tìm kiếm nhanh trong khu quản trị");
    fireEvent.change(input, { target: { value: "thông báo" } });

    expect(screen.getByText("Thông báo nền tảng")).toBeTruthy();
  });

  it("finds permitted sections and excludes forbidden ones", () => {
    render(<AdminQuickSearch />);

    const input = screen.getByLabelText("Tìm kiếm nhanh trong khu quản trị");
    fireEvent.change(input, { target: { value: "đơn hàng" } });

    expect(screen.getByRole("button", { name: /Đơn hàng/ })).toBeTruthy();
    expect(screen.queryByText("Nhân viên")).toBeNull();
  });

  it("navigates to the first matching result on submit", () => {
    render(<AdminQuickSearch />);

    const input = screen.getByLabelText("Tìm kiếm nhanh trong khu quản trị");
    fireEvent.change(input, { target: { value: "thiết kế trang" } });
    fireEvent.submit(input.closest("form") as HTMLFormElement);

    expect(mockPush).toHaveBeenCalledWith("/admin/online-store/pages");
  });
});
