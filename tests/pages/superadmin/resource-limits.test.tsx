import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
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
    const products = screen.getByLabelText("Sản phẩm");
    const staff = screen.getByLabelText("Nhân viên");
    const storage = screen.getByLabelText("Dung lượng media (MB)");
    expect((products as HTMLSelectElement).value).toBe("unlimited");
    expect((staff as HTMLSelectElement).value).toBe("finite");
    expect((storage as HTMLSelectElement).value).toBe("inherit");
    fireEvent.change(products, { target: { value: "inherit" } });
    fireEvent.change(staff, { target: { value: "unlimited" } });
    fireEvent.change(storage, { target: { value: "finite" } });
    fireEvent.change(screen.getByLabelText("Giá trị giới hạn"), { target: { value: "0" } });
    fireEvent.change(screen.getByLabelText("Lý do ngoại lệ *"), { target: { value: "Kiểm tra ngoại lệ tài nguyên" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu hạn mức" }));
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(api.put).toHaveBeenCalledWith("/superadmin/tenants/shop-a/limits", {
      limits: { max_staff: null, max_storage_mb: 0 },
      reset: ["max_products"],
      reason: "Kiểm tra ngoại lệ tài nguyên",
    });
  });

  it("does not create overrides from the effective plan when nothing changed", () => {
    renderDialog();
    fireEvent.change(screen.getByLabelText("Lý do ngoại lệ *"), { target: { value: "Kiểm tra" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu hạn mức" }));
    expect(screen.getByText("Chưa thay đổi ngoại lệ hạn mức nào.")).toBeTruthy();
    expect(api.put).not.toHaveBeenCalled();
  });

  it("rejects a decimal quota and disables editing if provenance is missing", () => {
    renderDialog();
    fireEvent.change(screen.getByLabelText("Giá trị giới hạn"), { target: { value: "1.5" } });
    fireEvent.change(screen.getByLabelText("Lý do ngoại lệ *"), { target: { value: "Kiểm tra" } });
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
