import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import api from "@/lib/api";
import { AdminAccessProvider, useAdminAccess } from "@/components/admin/AdminAccessProvider";
import SelectStorePage from "./page";

const { mockPush } = vi.hoisted(() => ({ mockPush: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}));
vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  isTenantHost: () => false,
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));

const stores = [
  { id: "shop-a", name: "Shop A", domain: "a.test", role: "owner", groups: null },
  { id: "shop-b", name: "Shop B", domain: "b.test", role: "staff", groups: ["orders"] },
  { id: "shop-c", name: "Shop C", domain: "c.test", role: "staff", groups: ["design"] },
];

const permissionsFor = (id: string) => {
  if (id === "shop-a") return ["*"];
  if (id === "shop-b") return ["orders.view"];
  return ["site_pages.manage"];
};

const accessBody = (tenant: string) => {
  const store = stores.find((item) => item.id === tenant) ?? stores[0];
  return {
    tenant: store.id,
    name: store.name,
    role: store.role,
    permissions: permissionsFor(store.id),
    stores,
  };
};

function AccessProbe() {
  const { tenantId, permissions, loading } = useAdminAccess();
  return (
    <span data-testid="probe">
      {loading ? "loading" : `${tenantId}:${permissions.join(",")}`}
    </span>
  );
}

function renderChooser() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AdminAccessProvider>
        <AccessProbe />
        <SelectStorePage />
      </AdminAccessProvider>
    </QueryClientProvider>,
  );
}

// Testing Library auto-cleanup is not registered in this Vitest setup.
afterEach(cleanup);

describe("store switch", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    vi.mocked(api.get).mockImplementation(async (_path, config) => {
      const requested = config?.headers?.["X-Tenant-Id"];
      const tenant = typeof requested === "string" ? requested : localStorage.getItem("tenant_id");
      return { data: { data: accessBody(tenant ?? "shop-a") } } as never;
    });
  });

  it("validates the new shop explicitly before updating the mounted access observer", async () => {
    renderChooser();

    await waitFor(() => expect(screen.getByTestId("probe").textContent).toBe("shop-a:*"));

    fireEvent.click(screen.getByRole("button", { name: /Shop B/ }));

    await waitFor(() =>
      expect(screen.getByTestId("probe").textContent).toBe("shop-b:orders.view"),
    );
    expect(mockPush).toHaveBeenCalledWith("/admin");
    expect(vi.mocked(api.get)).toHaveBeenCalledWith("/admin/access-context", expect.objectContaining({
      headers: { "X-Tenant-Id": "shop-b" },
    }));
    expect(localStorage.getItem("tenant_id")).toBe("shop-b");
  });

  it("shows each shop's own role and staff permission groups", async () => {
    renderChooser();

    await waitFor(() => expect(screen.getByTestId("probe").textContent).toBe("shop-a:*"));

    const ownerCard = screen.getByRole("button", { name: /Shop A/ });
    expect(ownerCard.textContent).toContain("Chủ cửa hàng");

    const staffOrders = screen.getByRole("button", { name: /Shop B/ });
    expect(staffOrders.textContent).toContain("Nhân viên");
    expect(staffOrders.textContent).toContain("Đơn hàng & xử lý giao hàng");
    expect(staffOrders.textContent).not.toContain("Thiết kế cửa hàng");

    const staffDesign = screen.getByRole("button", { name: /Shop C/ });
    expect(staffDesign.textContent).toContain("Nhân viên");
    expect(staffDesign.textContent).toContain("Thiết kế cửa hàng");
    expect(staffDesign.textContent).not.toContain("Đơn hàng & xử lý giao hàng");
  });

  it("does not navigate when the server confirms a different shop", async () => {
    // The refetch succeeds, but the context comes back as the first shop instead
    // of the clicked one. That must not be treated as a successful switch.
    vi.mocked(api.get).mockImplementation(async () => {
      return { data: { data: accessBody("shop-a") } } as never;
    });

    renderChooser();

    await waitFor(() => expect(screen.getByTestId("probe").textContent).toBe("shop-a:*"));

    fireEvent.click(screen.getByRole("button", { name: /Shop B/ }));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByTestId("probe").textContent).toBe("shop-a:*"));
    expect(localStorage.getItem("tenant_id")).toBe("shop-a");
    expect(mockPush).not.toHaveBeenCalled();

    // The chooser stays retryable for another selection.
    const otherShop = screen.getByRole("button", { name: /Shop C/ }) as HTMLButtonElement;
    expect(otherShop.disabled).toBe(false);
  });

  it("keeps the chooser retryable when the server refuses a revoked membership", async () => {
    vi.mocked(api.get).mockImplementation(async (_path, config) => {
      if (config?.headers?.["X-Tenant-Id"] === "shop-b") {
        throw { response: { status: 403 } };
      }
      return { data: { data: accessBody("shop-a") } } as never;
    });

    renderChooser();

    await waitFor(() => expect(screen.getByTestId("probe").textContent).toBe("shop-a:*"));

    fireEvent.click(screen.getByRole("button", { name: /Shop B/ }));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByTestId("probe").textContent).toBe("shop-a:*"));
    expect(localStorage.getItem("tenant_id")).toBe("shop-a");
    expect(mockPush).not.toHaveBeenCalled();

    // The cards are interactive again, so the user can pick another shop.
    const otherShop = screen.getByRole("button", { name: /Shop C/ }) as HTMLButtonElement;
    expect(otherShop.disabled).toBe(false);
  });

  it("does not apply a late response after the merchant signs out", async () => {
    localStorage.setItem("access_token", "synthetic-owner");
    let releaseTarget!: (value: Awaited<ReturnType<typeof api.get>>) => void;
    const pendingTarget = new Promise<Awaited<ReturnType<typeof api.get>>>((resolve) => {
      releaseTarget = resolve;
    });
    vi.mocked(api.get).mockImplementation(async (_path, config) =>
      config?.headers?.["X-Tenant-Id"] === "shop-b"
        ? pendingTarget
        : { data: { data: accessBody("shop-a") } } as never,
    );

    renderChooser();
    await waitFor(() => expect(screen.getByTestId("probe").textContent).toBe("shop-a:*"));
    fireEvent.click(screen.getByRole("button", { name: /Shop B/ }));
    localStorage.removeItem("access_token");
    localStorage.removeItem("tenant_id");
    releaseTarget({ data: { data: accessBody("shop-b") } } as never);

    await waitFor(() => expect((screen.getByRole("button", { name: /Shop C/ }) as HTMLButtonElement).disabled).toBe(false));
    expect(localStorage.getItem("tenant_id")).toBeNull();
    expect(mockPush).not.toHaveBeenCalled();
  });
});
