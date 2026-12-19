import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper, createSuperAdminAccess } from "../../support/test-utils";
import { SuperAdminAccessProvider } from "@/components/superadmin/SuperAdminAccess";
import SuperAdminUsersPage from "@/app/(app)/superadmin/users/page";

vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

const userRow = {
  id: 7,
  name: "Nguyễn Lan",
  email: "lan@example.com",
  email_verified_at: "2026-12-01T00:00:00Z",
  is_super_admin: false,
  platform_role: "platform_viewer",
  created_at: "2026-12-01T00:00:00Z",
  tenants: [],
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(api.get).mockResolvedValue({ data: { data: [userRow] } });
});

const renderPage = (access = createSuperAdminAccess()) =>
  render(
    <SuperAdminAccessProvider initialAccess={access}>
      <SuperAdminUsersPage />
    </SuperAdminAccessProvider>,
    { wrapper: QueryWrapper },
  );

describe("superadmin users page account create/edit gating", () => {
  it("shows create and edit actions to super_admin and opens the edit form prefilled", async () => {
    renderPage(
      createSuperAdminAccess({
        role: "super_admin",
        permissions: ["*"],
      }),
    );

    expect(await screen.findByText("Nguyễn Lan")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Tạo tài khoản/ })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /^Sửa$/ }));
    const dialog = await screen.findByRole("dialog");
    expect((within(dialog).getByLabelText("Họ tên *") as HTMLInputElement).value).toBe(
      "Nguyễn Lan",
    );
    expect((within(dialog).getByLabelText("Email *") as HTMLInputElement).value).toBe(
      "lan@example.com",
    );
  });

  it("hides create and edit actions from non super_admin roles even with users.manage", async () => {
    renderPage(createSuperAdminAccess({ role: "platform_admin" }));

    expect(await screen.findByText("Nguyễn Lan")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Tạo tài khoản/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Sửa$/ })).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
