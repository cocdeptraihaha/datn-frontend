import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import ResourceLimitDialog from "@/features/superadmin/resource-usage/ResourceLimitDialog";
import {
  buildOverrideChanges,
  createLimitForm,
  formatUsage,
  resourceRowStatus,
  type ResourceRow,
} from "@/features/superadmin/resource-usage/types";
import { getPlanFeatureLabels, normalizePlanFeatures } from "@/lib/plan-entitlement-display";
import ResourceUsagePage from "@/features/superadmin/resource-usage/ResourceUsagePage";
import { SuperAdminAccessProvider } from "@/components/superadmin/SuperAdminAccess";
import { QueryWrapper, createSuperAdminAccess } from "../../support/test-utils";

vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  default: { get: vi.fn(), put: vi.fn() },
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

const row: ResourceRow = {
  tenant: { id: "shop-a", name: "Shop A" },
  report: {
    active: true,
    plan_limits: { products: 20, staff: 5, storage_mb: 100 },
    limits: { products: null, staff: 2, storage_mb: 100 },
    overrides: { products: null, staff: 2 },
    usage: { products: 12, staff: 1, storage_mb: 50 },
    remaining: { products: null, staff: 1, storage_mb: 50 },
    exceeded: ["database_mb", "domains"],
  },
};

function renderDialog(value = row) {
  const onDone = vi.fn();
  render(<ResourceLimitDialog row={value} onClose={vi.fn()} onDone={onDone} />);
  return onDone;
}

afterEach(cleanup);

describe("superadmin resource entitlement override", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.put).mockResolvedValue({ data: {} });
  });

  it("sends touched explicit null/zero and reset without materializing other limits", async () => {
    const onDone = renderDialog();
    const products = within(screen.getByRole("group", { name: "Sản phẩm" }));
    const staff = within(screen.getByRole("group", { name: "Nhân viên" }));
    const storage = within(screen.getByRole("group", { name: "Dung lượng media" }));
    expect((products.getByRole("checkbox", { name: "Không giới hạn" }) as HTMLInputElement).checked).toBe(true);
    expect(products.queryByRole("spinbutton")).toBeNull();
    expect((staff.getByRole("spinbutton", { name: "Giới hạn tối đa (người)" }) as HTMLInputElement).value).toBe("2");
    expect((storage.getByRole("radio", { name: "Kế thừa gói" }) as HTMLInputElement).checked).toBe(true);
    expect(storage.queryByRole("checkbox")).toBeNull();
    expect(storage.queryByRole("spinbutton")).toBeNull();
    expect(storage.getAllByText("100 MB")).toHaveLength(2);
    expect(storage.getByText("50 MB")).toBeTruthy();

    fireEvent.click(products.getByRole("radio", { name: "Kế thừa gói" }));
    fireEvent.click(staff.getByRole("checkbox", { name: "Không giới hạn" }));
    fireEvent.click(storage.getByRole("radio", { name: "Đặt ngoại lệ" }));
    fireEvent.change(storage.getByRole("spinbutton", { name: "Giới hạn tối đa (MB)" }), { target: { value: "0" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Lý do điều chỉnh" }), { target: { value: "Kiểm tra ngoại lệ tài nguyên" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu hạn mức" }));
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(api.put).toHaveBeenCalledWith("/superadmin/tenants/shop-a/limits", {
      limits: { max_staff: null, max_storage_mb: 0 },
      reset: ["max_products"],
      reason: "Kiểm tra ngoại lệ tài nguyên",
    });
  });

  it("requires a reason and restores the prior override selection when toggling inheritance", () => {
    renderDialog();
    const products = within(screen.getByRole("group", { name: "Sản phẩm" }));
    fireEvent.click(products.getByRole("radio", { name: "Kế thừa gói" }));
    expect(products.queryByRole("checkbox")).toBeNull();
    fireEvent.click(products.getByRole("radio", { name: "Đặt ngoại lệ" }));
    expect((products.getByRole("checkbox", { name: "Không giới hạn" }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(products.getByRole("checkbox", { name: "Không giới hạn" }));
    expect(products.getByRole("spinbutton", { name: "Giới hạn tối đa (sản phẩm)" })).toBeTruthy();
    fireEvent.change(products.getByRole("spinbutton"), { target: { value: "10" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu hạn mức" }));
    expect(screen.getByText("Vui lòng nhập lý do điều chỉnh ngoại lệ.")).toBeTruthy();
    expect(api.put).not.toHaveBeenCalled();
  });

  it("does not create overrides from the effective plan when nothing changed", () => {
    renderDialog();
    fireEvent.change(screen.getByRole("textbox", { name: "Lý do điều chỉnh" }), { target: { value: "Kiểm tra" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu hạn mức" }));
    expect(screen.getByText("Chưa thay đổi ngoại lệ hạn mức nào.")).toBeTruthy();
    expect(api.put).not.toHaveBeenCalled();
  });

  it("rejects a decimal quota and disables editing if provenance is missing", () => {
    renderDialog();
    fireEvent.change(screen.getByRole("spinbutton", { name: "Giới hạn tối đa (người)" }), { target: { value: "1.5" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Lý do điều chỉnh" }), { target: { value: "Kiểm tra" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu hạn mức" }));
    expect(screen.getByText("Hạn mức phải là số nguyên không âm.")).toBeTruthy();
    expect(api.put).not.toHaveBeenCalled();
    cleanup();
    renderDialog({ ...row, report: { ...row.report, overrides: undefined } });
    expect((screen.getByRole("button", { name: "Lưu hạn mức" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("keeps monitoring-only limits out of entitlement status; expired and unknown differ from unlimited", () => {
    expect(resourceRowStatus(row).status).toBe("ok");
    expect(resourceRowStatus({ ...row, report: { ...row.report, active: false } }).status).toBe("invalid");
    expect(formatUsage(0, null, "", false)).not.toContain("Không giới hạn");
    expect(formatUsage(0, undefined, "", true)).toContain("Chưa có hạn mức");
    expect(formatUsage(0, 0, "", true)).toBe("0 / 0");
    const initial = createLimitForm(row);
    expect(buildOverrideChanges(initial, { ...initial, reason: "only one" })).toEqual({
      limits: {},
      reset: [],
      reason: "only one",
    });
  });
});

describe("typed and legacy plan features", () => {
  it("keeps human labels separate from grants and preserves unknown flags", () => {
    expect(getPlanFeatureLabels(["Báo cáo, theo giờ", "component:x", "feature:legacy"])).toEqual(["Báo cáo, theo giờ"]);
    expect(normalizePlanFeatures(["Báo cáo, theo giờ", "component:x", "feature:legacy"])).toEqual({
      labels: ["Báo cáo, theo giờ"],
      1: "component:x",
      2: "feature:legacy",
    });
    const features = { labels: ["Hỗ trợ", "Thống kê"], ai_puck: false, legacy_custom: true };
    expect(getPlanFeatureLabels(features)).toEqual(["Hỗ trợ", "Thống kê"]);
    expect(normalizePlanFeatures(features)).toEqual(features);
  });
});

const usageRow: ResourceRow = {
  tenant: { id: "shop-a", name: "Shop A", status: "active" },
  report: {
    active: true,
    plan_limits: { products: 20, staff: 5, storage_mb: 100 },
    limits: { products: 20, staff: 5, storage_mb: 100 },
    overrides: { products: 20, staff: 5 },
    usage: { products: 2, staff: 1, storage_mb: 50 },
    remaining: { products: 18, staff: 4, storage_mb: 50 },
    exceeded: [],
  },
};

const embeddedDomain = {
  id: 9,
  tenant_id: "shop-a",
  domain: "shop-a.tenantify.test",
  kind: "subdomain",
  status: "verified",
  ssl_status: "valid",
  tenant: { id: "shop-a", name: "Shop A" },
};

type UsageParams = Record<string, unknown>;
const usageCalls = () =>
  vi
    .mocked(api.get)
    .mock.calls.filter(([url]) => url === "/superadmin/resources")
    .map(([, config]) => ((config?.params ?? {}) as UsageParams));
const latestUsageParams = () => {
  const calls = usageCalls();
  if (!calls.length) throw new Error("No /superadmin/resources calls");
  return calls[calls.length - 1];
};

const usageResponse = (
  overrides: {
    tenants?: ResourceRow[];
    page?: number;
    lastPage?: number;
    total?: number;
    domains?: unknown[];
  } = {},
) => ({
  data: {
    data: {
      generated_at: "2026-12-26T10:00:00Z",
      tenants: overrides.tenants ?? [usageRow],
      meta: {
        current_page: overrides.page ?? 1,
        last_page: overrides.lastPage ?? 2,
        per_page: 10,
        total: overrides.total ?? 12,
      },
      domains: overrides.domains ?? [embeddedDomain],
    },
  },
});
const domainsResponse = () => ({
  data: { data: [embeddedDomain], meta: { current_page: 1, last_page: 1, per_page: 10, total: 1 } },
});

function renderUsage(access = createSuperAdminAccess()) {
  return render(
    <SuperAdminAccessProvider initialAccess={access}>
      <ResourceUsagePage />
    </SuperAdminAccessProvider>,
    { wrapper: QueryWrapper },
  );
}

const defaultGet = async (url: string, config?: { params?: unknown }) => {
  const params = (config?.params ?? {}) as UsageParams;
  if (url === "/superadmin/resources") {
    return usageResponse({ page: Number(params.page ?? 1) }) as never;
  }
  if (url === "/superadmin/domains") return domainsResponse() as never;
  throw new Error(`Unexpected GET ${url}`);
};

describe("superadmin resource usage server list", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.put).mockResolvedValue({ data: {} });
    vi.mocked(api.get).mockImplementation(defaultGet);
  });
  it("uses embedded domains, paginates the server page, and does not fetch all domains", async () => {
    renderUsage();
    await screen.findByRole("link", { name: "Shop A" });
    expect(await screen.findByRole("button", { name: /shop-a\.tenantify\.test/ })).toBeTruthy();
    expect(usageCalls()).toEqual([{ page: 1, per_page: 10 }]);
    expect(
      vi.mocked(api.get).mock.calls.some(([url]) => url === "/superadmin/domains"),
    ).toBe(false);
    expect(screen.getByText(/Hiển thị 1–10 trong 12 cửa hàng/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Trang sau" }));
    await waitFor(() => expect(latestUsageParams()).toMatchObject({ page: 2, per_page: 10 }));
  });

  it("debounces server search, sends server status, resets page, and keeps returned rows unfiltered", async () => {
    renderUsage();
    await screen.findByRole("link", { name: "Shop A" });

    fireEvent.click(screen.getByRole("button", { name: "Trang sau" }));
    await waitFor(() => expect(latestUsageParams()).toMatchObject({ page: 2 }));

    const searchInput = screen.getByLabelText("Tìm cửa hàng");
    fireEvent.change(searchInput, { target: { value: "nom" } });
    fireEvent.change(searchInput, { target: { value: "nomatch" } });
    await waitFor(() =>
      expect(latestUsageParams()).toMatchObject({
        page: 1,
        per_page: 10,
        search: "nomatch",
      }),
    );
    expect(usageCalls().some((params) => params.search === "nom")).toBe(false);
    expect(await screen.findByRole("link", { name: "Shop A" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Trang sau" }));
    await waitFor(() => expect(latestUsageParams()).toMatchObject({ page: 2, search: "nomatch" }));
    await screen.findByRole("link", { name: "Shop A" });

    fireEvent.change(screen.getByLabelText("Tình trạng"), { target: { value: "over" } });
    await waitFor(() =>
      expect(latestUsageParams()).toMatchObject({
        page: 1,
        per_page: 10,
        search: "nomatch",
        status: "over",
      }),
    );
    expect(await screen.findByRole("link", { name: "Shop A" })).toBeTruthy();
  });

  it("sends one-shot refresh=1 on explicit refresh and does not persist it", async () => {
    renderUsage();
    await screen.findByRole("link", { name: "Shop A" });
    expect(latestUsageParams()).not.toHaveProperty("refresh");

    fireEvent.click(screen.getByRole("button", { name: "Làm mới" }));
    await waitFor(() =>
      expect(latestUsageParams()).toMatchObject({ page: 1, per_page: 10, refresh: 1 }),
    );
    await waitFor(() =>
      expect(
        (screen.getByRole("button", { name: "Trang sau" }) as HTMLButtonElement).disabled,
      ).toBe(false),
    );
    expect(usageCalls().filter((params) => params.refresh === 1)).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Trang sau" }));
    await waitFor(() => expect(latestUsageParams()).toMatchObject({ page: 2 }));
    expect(latestUsageParams()).not.toHaveProperty("refresh");
    expect(usageCalls().filter((params) => params.refresh === 1)).toHaveLength(1);
  });

  it("sends one-shot refresh=1 after saving a limit override", async () => {
    renderUsage();
    await screen.findByRole("link", { name: "Shop A" });
    fireEvent.click(screen.getByRole("button", { name: "Hạn mức" }));
    const products = within(screen.getByRole("group", { name: "Sản phẩm" }));
    fireEvent.click(products.getByRole("checkbox", { name: "Không giới hạn" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Lý do điều chỉnh" }), {
      target: { value: "Điều chỉnh hạn mức" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Lưu hạn mức" }));

    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith("/superadmin/tenants/shop-a/limits", {
        limits: { max_products: null },
        reset: [],
        reason: "Điều chỉnh hạn mức",
      }),
    );
    await waitFor(() =>
      expect(latestUsageParams()).toMatchObject({ page: 1, per_page: 10, refresh: 1 }),
    );
    await waitFor(() =>
      expect(
        (screen.getByRole("button", { name: "Trang sau" }) as HTMLButtonElement).disabled,
      ).toBe(false),
    );

    fireEvent.click(screen.getByRole("button", { name: "Trang sau" }));
    await waitFor(() => expect(latestUsageParams()).toMatchObject({ page: 2 }));
    expect(latestUsageParams()).not.toHaveProperty("refresh");
  });

  it("clamps a stale page back to the last available page", async () => {
    let pageTwoCalls = 0;
    vi.mocked(api.get).mockImplementation(async (url: string, config?: { params?: unknown }) => {
      if (url !== "/superadmin/resources") return domainsResponse() as never;
      const params = (config?.params ?? {}) as UsageParams;
      if (Number(params.page ?? 1) === 2) {
        pageTwoCalls += 1;
        return usageResponse({ page: 2, lastPage: 1, total: 1 }) as never;
      }
      return usageResponse({ page: 1, lastPage: 2, total: 12 }) as never;
    });
    renderUsage();
    await screen.findByRole("link", { name: "Shop A" });

    fireEvent.click(screen.getByRole("button", { name: "Trang sau" }));
    await waitFor(() => expect(pageTwoCalls).toBe(1));
    await waitFor(() => {
      const previous = screen.getByRole("button", { name: "Trang trước" }) as HTMLButtonElement;
      expect(previous.disabled).toBe(true);
    });
    expect(screen.getByText(/Hiển thị 1–10 trong 12 cửa hàng/)).toBeTruthy();
    expect(pageTwoCalls).toBe(1);
  });

  it("gates embedded domains by permission and keeps the DomainsList fallback for domain-only users", async () => {
    const first = renderUsage(createSuperAdminAccess({ permissions: ["operations.view"] }));
    await screen.findByRole("link", { name: "Shop A" });
    expect(screen.queryByText(/shop-a\.tenantify\.test/)).toBeNull();
    expect(usageCalls()).toEqual([{ page: 1, per_page: 10 }]);
    expect(
      vi.mocked(api.get).mock.calls.some(([url]) => url === "/superadmin/domains"),
    ).toBe(false);
    first.unmount();

    vi.mocked(api.get).mockClear();
    renderUsage(createSuperAdminAccess({ permissions: ["tenants.view"] }));
    expect(await screen.findByText("shop-a.tenantify.test")).toBeTruthy();
    expect(
      vi.mocked(api.get).mock.calls.some(([url]) => url === "/superadmin/domains"),
    ).toBe(true);
    expect(
      vi.mocked(api.get).mock.calls.some(([url]) => url === "/superadmin/resources"),
    ).toBe(false);
  });
});