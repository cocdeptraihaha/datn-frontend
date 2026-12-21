import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import DomainsList from "@/features/superadmin/domains/DomainsList";
const { spy } = vi.hoisted(() => ({
  spy: vi.fn<(resource: string, ...args: unknown[]) => unknown>(() => ({
    rows: [{ id: 1, domain: "shop.example.com", kind: "custom", status: "pending" }],
    isLoading: false, isFetching: false, isError: false, refetch: vi.fn(),
  })),
}));
vi.mock("@/lib/superadmin/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/superadmin/api")>();
  return { ...actual, useSuperAdminList: spy };
});
vi.mock("@/components/superadmin/SuperAdminAccess", () => ({
  useSuperAdminAccess: () => ({ can: () => true }),
}));
afterEach(cleanup);
describe("DomainsList", () => {
  it("renders domains without add button", () => {
    render(<DomainsList />);
    expect(screen.getAllByText("shop.example.com").length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: /Thêm tên miền/i })).toBeNull();
    expect(screen.getByRole("button", { name: "Làm mới" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Xác minh DNS" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Kiểm tra SSL" })).toBeTruthy();
    expect(spy.mock.calls.every((call) => call[0] !== "tenants")).toBe(true);
  });
});
