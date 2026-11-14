import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import type { Mock } from "vitest";
import api from "@/lib/api";
import { AdminAccessProvider, useAdminAccess } from "./AdminAccessProvider";

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn() },
}));

const getRequest = api.get as unknown as Mock;

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <AdminAccessProvider>{children}</AdminAccessProvider>
);

const renderAccess = () => renderHook(() => useAdminAccess(), { wrapper });

const mockResponses = (
  role: string,
  tenantInfo: Record<string, string>,
) => {
  getRequest.mockImplementation((url: string) => {
    if (url === "/auth/me") {
      return Promise.resolve({
        data: { user: { tenants: [{ id: "shop1", pivot: { role } }] } },
      });
    }
    if (url === "/tenant-info") {
      return Promise.resolve({ data: tenantInfo });
    }
    return Promise.reject(new Error(`Unexpected request: ${url}`));
  });
};

describe("AdminAccessProvider", () => {
  beforeEach(() => {
    getRequest.mockReset();
  });

  it("resolves the owner role from the `tenant` key used by the API", async () => {
    mockResponses("owner", { tenant: "shop1" });

    const { result } = renderAccess();

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.role).toBe("owner");
    expect(result.current.can("dashboard.view")).toBe(true);
    expect(result.current.can("staff.manage")).toBe(true);
  });

  it("still resolves the role when the API returns `tenant_id`", async () => {
    mockResponses("owner", { tenant_id: "shop1" });

    const { result } = renderAccess();

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.role).toBe("owner");
    expect(result.current.can("products.view")).toBe(true);
  });

  it("hides the revenue dashboard from staff", async () => {
    mockResponses("staff", { tenant: "shop1" });

    const { result } = renderAccess();

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.role).toBe("staff");
    expect(result.current.can("dashboard.view")).toBe(false);
    expect(result.current.can("orders.view")).toBe(true);
  });
});
