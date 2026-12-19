import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper, createSuperAdminAccess } from "../../support/test-utils";
import { SuperAdminAccessProvider, useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import { PERMISSIONS, READ_ONLY_PERMISSIONS } from "@/lib/superadmin/contract";

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn() },
}));

function AccessProbe() {
  const access = useSuperAdminAccess();
  return (
    <div>
      <p>
        {access.roleLabel}|{String(access.can(PERMISSIONS.tenantsManage))}|
        {String(access.can(PERMISSIONS.tenantsView))}|{String(access.apiAvailable)}|
        {String(access.isLegacyFallback)}|{String(access.isError)}
      </p>
    </div>
  );
}

afterEach(cleanup);

describe("SuperAdminAccessProvider", () => {
  beforeEach(() => vi.resetAllMocks());

  it("falls back to the legacy /auth/me super admin flag when access-context is missing", async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/superadmin/access-context") {
        throw { response: { status: 404 } };
      }
      if (url === "/auth/me") {
        return {
          data: {
            data: { id: 1, name: "Root", email: "root@example.com", is_super_admin: true },
          },
        };
      }
      throw new Error(`Unexpected ${url}`);
    });

    render(
      <SuperAdminAccessProvider>
        <AccessProbe />
      </SuperAdminAccessProvider>,
      { wrapper: QueryWrapper },
    );

    expect(await screen.findByText("Quản trị viên nền tảng|true|true|false|true|false")).toBeTruthy();
  });

  it("falls back to the role permission map for restricted platform staff", async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/superadmin/access-context") {
        throw { response: { status: 404 } };
      }
      if (url === "/auth/me") {
        return {
          data: {
            data: {
              id: 2,
              name: "Viewer",
              email: "viewer@example.com",
              is_super_admin: false,
              is_platform_user: true,
              platform_role: "platform_viewer",
            },
          },
        };
      }
      throw new Error(`Unexpected ${url}`);
    });

    render(
      <SuperAdminAccessProvider>
        <AccessProbe />
      </SuperAdminAccessProvider>,
      { wrapper: QueryWrapper },
    );

    expect(await screen.findByText("Chỉ đọc|false|true|false|true|false")).toBeTruthy();
  });

  it("uses read-only permissions from a valid access-context without write access", () => {
    render(
      <SuperAdminAccessProvider
        initialAccess={createSuperAdminAccess({ permissions: [...READ_ONLY_PERMISSIONS], role: "read_only", roleLabel: "Chỉ đọc" })}
      >
        <AccessProbe />
      </SuperAdminAccessProvider>,
      { wrapper: QueryWrapper },
    );

    expect(screen.getByText("Chỉ đọc|false|true|true|false|false")).toBeTruthy();
  });

  it("surfaces a non-404 access error instead of granting access", async () => {
    vi.mocked(api.get).mockRejectedValue({ response: { status: 500 } });

    render(
      <SuperAdminAccessProvider>
        <AccessProbe />
      </SuperAdminAccessProvider>,
      { wrapper: QueryWrapper },
    );

    expect(await screen.findByText("Đang tải|false|false|false|false|true")).toBeTruthy();
  });
});
