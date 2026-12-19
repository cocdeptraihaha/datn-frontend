import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import StoresPage from "@/app/(app)/admin/stores/page";

type Store = { id: string; name: string; domain: string | null };
type Membership = Store & { role: string };

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  switchStore: vi.fn(),
  access: {
    loading: false,
    tenantId: "shop-a" as string | null,
    stores: [] as Membership[],
    refresh: vi.fn(),
    switchingStoreId: null as string | null,
  },
}));

vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  isTenantHost: () => false,
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: { href: string; children?: React.ReactNode } & Record<string, unknown>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("@/components/admin/AdminAccessProvider", () => ({
  useAdminAccess: () => ({
    ...mocks.access,
    switchStore: mocks.switchStore,
  }),
}));

vi.mock("@/components/admin/StoreManagementActions", () => ({
  default: ({
    store,
    onRenamed,
    onDeleted,
    onSwitch,
    switchPending,
    switchDisabled,
  }: {
    store: Store;
    onRenamed: (store: Store) => void;
    onDeleted: (id: string) => void;
    onSwitch?: () => void;
    switchPending: boolean;
    switchDisabled: boolean;
  }) => (
    <div>
      {onSwitch ? (
        <button type="button" onClick={onSwitch} disabled={switchDisabled}>
          Chuyển sang {store.name}
        </button>
      ) : null}
      <button
        type="button"
        onClick={() => onRenamed({ ...store, name: `${store.name} (mới)` })}
      >
        Đổi tên {store.name}
      </button>
      <button type="button" onClick={() => onDeleted(store.id)}>
        Xóa {store.name}
      </button>
      {switchPending ? (
        <span data-testid={`switching-${store.id}`}>Đang chuyển…</span>
      ) : null}
    </div>
  ),
}));

const originalLocation = window.location;
const assign = vi.fn();

const ownerStores: Membership[] = [
  { id: "shop-a", name: "Shop A", domain: "a.test", role: "owner" },
  { id: "shop-b", name: "Shop B", domain: null, role: "owner" },
];
const listedStores: Store[] = [
  { id: "shop-a", name: "Shop A", domain: "a.test" },
  { id: "shop-b", name: "Shop B", domain: null },
];

const createClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false } } });

function renderPage(client = createClient()) {
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <StoresPage />
      </QueryClientProvider>,
    ),
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  localStorage.setItem("access_token", "synthetic-token");
  localStorage.setItem("tenant_id", "shop-a");
  mocks.access.loading = false;
  mocks.access.tenantId = "shop-a";
  mocks.access.stores = ownerStores;
  mocks.access.switchingStoreId = null;
  mocks.switchStore.mockResolvedValue(true);
  Object.defineProperty(window, "location", {
    configurable: true,
    value: { ...originalLocation, assign },
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  Object.defineProperty(window, "location", {
    configurable: true,
    value: originalLocation,
  });
});

describe("merchant stores page", () => {
  it("waits for access context and blocks non-owner memberships", () => {
    mocks.access.loading = true;
    const view = renderPage();
    expect(screen.getByText("Đang tải…")).toBeTruthy();
    expect(api.get).not.toHaveBeenCalled();

    mocks.access.loading = false;
    mocks.access.stores = [
      { id: "shop-a", name: "Shop A", domain: null, role: "staff" },
    ];
    view.rerender(
      <QueryClientProvider client={view.client}>
        <StoresPage />
      </QueryClientProvider>,
    );
    expect(
      screen.getByText("Chỉ chủ cửa hàng có thể quản lý cửa hàng."),
    ).toBeTruthy();
    expect(api.get).not.toHaveBeenCalled();
  });

  it("loads stores and only offers switching for stores other than the active one", async () => {
    const request = Promise.withResolvers<{ data: { data: Store[] } }>();
    vi.mocked(api.get).mockReturnValue(request.promise as never);
    renderPage();

    expect(screen.getByText("Đang tải danh sách cửa hàng…")).toBeTruthy();
    await act(async () => request.resolve({ data: { data: listedStores } }));
    expect(await screen.findByText("Shop A")).toBeTruthy();
    expect(api.get).toHaveBeenCalledWith(
      "/auth/stores",
      expect.objectContaining({
        timeout: 15000,
        signal: expect.any(AbortSignal),
      }),
    );
    expect(screen.getByText("Đang quản lý")).toBeTruthy();
    expect(screen.getByText("Chưa có tên miền")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Chuyển sang Shop A" })).toBeNull();
    expect(screen.getByRole("button", { name: "Chuyển sang Shop B" })).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Tạo cửa hàng" }).getAttribute("href"),
    ).toBe("/auth/create-store");
  });

  it("switches to another store and then navigates to the admin dashboard", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { data: listedStores } });
    renderPage();
    await screen.findByText("Shop B");

    fireEvent.click(screen.getByRole("button", { name: "Chuyển sang Shop B" }));

    await waitFor(() => expect(mocks.switchStore).toHaveBeenCalledWith("shop-b"));
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/admin"));
  });

  it("updates a renamed store and refreshes access only when it is active", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { data: listedStores } });
    renderPage();
    await screen.findByText("Shop B");

    fireEvent.click(screen.getByRole("button", { name: "Đổi tên Shop B" }));
    expect(await screen.findByText("Shop B (mới)")).toBeTruthy();
    expect(mocks.access.refresh).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Đổi tên Shop A" }));
    expect(await screen.findByText("Shop A (mới)")).toBeTruthy();
    expect(mocks.access.refresh).toHaveBeenCalledTimes(1);
  });

  it("removes a deleted non-active store and refreshes access", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { data: listedStores } });
    renderPage();
    await screen.findByText("Shop B");

    fireEvent.click(screen.getByRole("button", { name: "Xóa Shop B" }));

    await waitFor(() => expect(screen.queryByText("Shop B")).toBeNull());
    expect(mocks.access.refresh).toHaveBeenCalledTimes(1);
    expect(assign).not.toHaveBeenCalled();
  });

  it("clears the remembered tenant and cache before redirecting after deleting the active store", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { data: listedStores } });
    const view = renderPage();
    await screen.findByText("Shop A");
    const clear = vi.spyOn(view.client, "clear");

    fireEvent.click(screen.getByRole("button", { name: "Xóa Shop A" }));

    await waitFor(() => expect(assign).toHaveBeenCalledWith("/admin/select-store"));
    expect(localStorage.getItem("tenant_id")).toBeNull();
    expect(clear).toHaveBeenCalled();
    expect(mocks.access.refresh).not.toHaveBeenCalled();
  });

  it("redirects to the admin dashboard when deleting the only membership", async () => {
    mocks.access.stores = [ownerStores[0]];
    vi.mocked(api.get).mockResolvedValue({ data: { data: [listedStores[0]] } });
    renderPage();
    await screen.findByText("Shop A");

    fireEvent.click(screen.getByRole("button", { name: "Xóa Shop A" }));

    await waitFor(() => expect(assign).toHaveBeenCalledWith("/admin"));
  });

  it("shows a load error and retries the store list request", async () => {
    const retryRequest = Promise.withResolvers<{ data: { data: Store[] } }>();
    vi.mocked(api.get)
      .mockRejectedValueOnce(new Error("network"))
      .mockReturnValueOnce(retryRequest.promise as never);
    renderPage();

    expect(
      await screen.findByText("Không tải được danh sách cửa hàng."),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(screen.getByText("Đang tải danh sách cửa hàng…")).toBeTruthy();
    await act(async () => retryRequest.resolve({ data: { data: listedStores } }));
    expect(await screen.findByText("Shop A")).toBeTruthy();
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it("treats a malformed store payload as a load error and shows the empty state for no stores", async () => {
    vi.mocked(api.get).mockResolvedValueOnce({
      data: { data: { stores: listedStores } },
    });
    const first = renderPage();
    expect(
      await screen.findByText("Không tải được danh sách cửa hàng."),
    ).toBeTruthy();
    first.unmount();

    vi.mocked(api.get).mockResolvedValueOnce({ data: { data: [] } });
    renderPage();
    expect(await screen.findByText("Chưa có cửa hàng nào.")).toBeTruthy();
  });

  it("aborts the store request on unmount and ignores the late response", async () => {
    let signal: AbortSignal | undefined;
    const request = Promise.withResolvers<{ data: { data: Store[] } }>();
    vi.mocked(api.get).mockImplementation((_path, config) => {
      signal = config?.signal as AbortSignal | undefined;
      return request.promise as never;
    });
    const view = renderPage();
    await waitFor(() => expect(api.get).toHaveBeenCalled());

    view.unmount();
    expect(signal?.aborted).toBe(true);
    await act(async () => request.resolve({ data: { data: listedStores } }));
    expect(api.get).toHaveBeenCalledTimes(1);
  });
});
