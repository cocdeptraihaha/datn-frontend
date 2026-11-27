import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import type { Mock } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "@/test-utils";
import { AdminAccessProvider, useAdminAccess } from "./AdminAccessProvider";

vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  default: { get: vi.fn() },
}));

const getRequest = api.get as unknown as Mock;

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryWrapper>
    <AdminAccessProvider>{children}</AdminAccessProvider>
  </QueryWrapper>
);

const renderAccess = () => renderHook(() => useAdminAccess(), { wrapper });

const mockAccess = (role: string, permissions: string[]) => {
  getRequest.mockImplementation((url: string) => {
    if (url === "/admin/access-context") {
      return Promise.resolve({
        data: {
          data: {
            tenant: "shop1",
            name: "Cửa hàng Một",
            domain: "shop1.localhost",
            role,
            permissions,
            stores: [
              { id: "shop1", name: "Cửa hàng Một", domain: "shop1.localhost", role },
              { id: "shop2", name: "Cửa hàng Hai", domain: "shop2.localhost", role: "staff" },
            ],
          },
        },
      });
    }
    return Promise.reject(new Error(`Unexpected request: ${url}`));
  });
};

describe("AdminAccessProvider", () => {
  beforeEach(() => {
    getRequest.mockReset();
  });

  it("uses server permissions and lets owner access manager sections", async () => {
    mockAccess("owner", ["*"]);

    const { result } = renderAccess();

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.role).toBe("owner");
    expect(result.current.tenantName).toBe("Cửa hàng Một");
    expect(result.current.domain).toBe("shop1.localhost");
    expect(result.current.tenantId).toBe("shop1");
    expect(result.current.stores).toHaveLength(2);
    expect(result.current.stores[1].name).toBe("Cửa hàng Hai");
    expect(result.current.can("dashboard.view")).toBe(true);
    expect(result.current.can("staff.manage")).toBe(true);
  });

  it("fails closed for staff permissions that are not granted", async () => {
    mockAccess("staff", ["orders.view", "site_pages.manage"]);

    const { result } = renderAccess();

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.role).toBe("staff");
    expect(result.current.can("site_pages.manage")).toBe(true);
    expect(result.current.can("orders.view")).toBe(true);
    expect(result.current.can("dashboard.view")).toBe(false);
    expect(result.current.can("staff.manage")).toBe(false);
  });

  it("fails closed when the access context cannot be loaded", async () => {
    getRequest.mockRejectedValue(new Error("network"));

    const { result } = renderAccess();

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.role).toBeNull();
    expect(result.current.can("products.view")).toBe(false);
  });

  it("reads the committed flat access-context body", async () => {
    getRequest.mockResolvedValue({
      data: {
        tenant: "shop1",
        name: "Cửa hàng Một",
        domain: "shop1.localhost",
        role: "owner",
        permissions: ["*"],
        stores: [
          { id: "shop1", name: "Cửa hàng Một", domain: "shop1.localhost", role: "owner" },
        ],
      },
    });

    const { result } = renderAccess();

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.tenantId).toBe("shop1");
    expect(result.current.role).toBe("owner");
    expect(result.current.tenantName).toBe("Cửa hàng Một");
    expect(result.current.stores).toHaveLength(1);
    expect(result.current.can("dashboard.view")).toBe(true);
    await waitFor(() => expect(window.localStorage.getItem("tenant_id")).toBe("shop1"));
  });

  it("fails closed when the authenticated body is malformed", async () => {
    getRequest.mockResolvedValue({
      data: { tenant: "shop1", role: "owner", stores: [] },
    });

    const { result } = renderAccess();

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.tenantId).toBeNull();
    expect(result.current.can("dashboard.view")).toBe(false);
  });
});
