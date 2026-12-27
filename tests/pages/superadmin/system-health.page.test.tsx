import { act, cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { SuperAdminAccessProvider } from "@/components/superadmin/SuperAdminAccess";
import SystemHealthPage from "@/features/superadmin/system-health/SystemHealthPage";
import { splitReadings } from "@/features/superadmin/system-health/HealthTrends";
import type { HealthSnapshotFeed, HealthTrendPoint } from "@/features/superadmin/system-health/types";
import { createSuperAdminAccess } from "../../support/test-utils";

vi.mock("@/lib/api", () => ({ default: { get: vi.fn(), post: vi.fn() }, TENANT_ID_KEY: "tenant_id" }));
const endpoint = "/superadmin/system-health/snapshots";
const at = (m: number) => new Date(Date.UTC(2026, 11, 27, 8, m)).toISOString();
const reading = (m: number, partial: Partial<HealthTrendPoint> = {}): HealthTrendPoint => ({
  collected_at: at(m), cpu_percent: 0, memory_percent: 42, api_p95_ms: 73, api_sample_count: 9, ...partial,
});
const feed: HealthSnapshotFeed = {
  latest: { status: "ok", collected_at: at(30), metrics: { api: { latency_ms: 39, sample_count: 10 } } },
  history: [reading(29), reading(30)],
  window_minutes: 30, collected_every_seconds: 60, server_time: at(30),
};
function show(permissions = ["system.health.view"]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(<QueryClientProvider client={client}>
    <SuperAdminAccessProvider initialAccess={createSuperAdminAccess({ permissions })}>
      <SystemHealthPage />
    </SuperAdminAccessProvider>
  </QueryClientProvider>);
}
function visibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, "visibilityState", { configurable: true, value: state });
  document.dispatchEvent(new Event("visibilitychange"));
}

beforeEach(() => {
  vi.clearAllMocks();
  visibility("visible");
  vi.mocked(api.get).mockResolvedValue({ data: { data: feed } });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  Reflect.deleteProperty(document, "visibilityState");
});

describe("read-only system health", () => {
  it("only reads snapshots, distinguishes mean from p95, and renders the sample count", async () => {
    show();
    expect(await screen.findByRole("img", { name: /Xu hướng độ trễ API p95/ })).toBeTruthy();
    expect(screen.getByRole("img", { name: /Xu hướng Tải hệ thống và RAM/ })).toBeTruthy();
    expect(screen.getByText("Độ trễ API trung bình")).toBeTruthy();
    expect(screen.getByText(/tính p95 tại điểm gần nhất: 9/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Kiểm tra ngay|Làm mới/ })).toBeNull();
    expect(vi.mocked(api.get).mock.calls.map(([url]) => url)).toEqual([endpoint]);
    expect(api.post).not.toHaveBeenCalled();
  });

  it("never reads the feed without the platform permission", async () => {
    show([]);
    expect(screen.getByRole("alert").textContent).toContain("Không có quyền");
    expect(api.get).not.toHaveBeenCalled();
  });

  it("does not fetch on hidden mount or poll while hidden; visible polling and resume only read", async () => {
    vi.useFakeTimers();
    visibility("hidden");
    show();
    await act(() => vi.advanceTimersByTimeAsync(70_000));
    expect(api.get).not.toHaveBeenCalled();
    await act(async () => { visibility("visible"); });
    await act(() => vi.advanceTimersByTimeAsync(60_100));
    expect(api.get).toHaveBeenCalledTimes(2);
    await act(async () => { visibility("hidden"); });
    await act(() => vi.advanceTimersByTimeAsync(180_100));
    expect(api.get).toHaveBeenCalledTimes(2);
    await act(async () => { visibility("visible"); });
    expect(api.get).toHaveBeenCalledTimes(3);
    expect(vi.mocked(api.get).mock.calls.every(([url]) => url === endpoint)).toBe(true);
    expect(api.post).not.toHaveBeenCalled();
  });

  it("shows scheduler warmup with an empty feed, not invented metric readings", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { data: { ...feed, latest: null, history: [] } } });
    show();
    expect(await screen.findByText(/Chưa có mẫu/)).toBeTruthy();
    expect(screen.queryByText("Ổn định")).toBeNull();
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("marks a stale latest snapshot and leaves missing p95 blank, including legacy data", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { data: {
      ...feed, server_time: at(33), history: [reading(30, { api_p95_ms: null, api_sample_count: null })],
    } } });
    show();
    expect(await screen.findByText("Dữ liệu chưa cập nhật")).toBeTruthy();
    expect(screen.queryByRole("img", { name: /API p95/ })).toBeNull();
    expect(screen.getByText(/tính p95 tại điểm gần nhất: chưa có dữ liệu/)).toBeTruthy();
    expect(screen.getByRole("img", { name: /Xu hướng Tải hệ thống và RAM/ })).toBeTruthy();
  });

  it("does not fall back to a collecting endpoint if the feed is unavailable", async () => {
    vi.mocked(api.get).mockRejectedValue({ response: { status: 404 } });
    show();
    await screen.findByText("Tạm thời không tải được dữ liệu");
    expect(screen.queryByText(/GET \/superadmin\/system-health/)).toBeNull();
    expect(vi.mocked(api.get).mock.calls.map(([url]) => url)).toEqual([endpoint]);
    expect(api.post).not.toHaveBeenCalled();
  });

  it.each([500, 403])("handles a %s after an earlier successful read", async (status) => {
    show();
    await screen.findByText("Ổn định");
    vi.mocked(api.get).mockRejectedValue({ response: { status } });
    await act(async () => { visibility("hidden"); });
    await act(async () => { visibility("visible"); });
    if (status === 500) {
      expect(await screen.findByText("Không cập nhật được số đo")).toBeTruthy();
      expect(screen.getByText("Độ trễ API trung bình")).toBeTruthy();
    } else {
      expect(await screen.findByText("Không có quyền truy cập")).toBeTruthy();
      expect(screen.queryByText("Độ trễ API trung bình")).toBeNull();
    }
  });

  it("breaks lines at missing metrics and missed ticks; retains a measured zero", () => {
    const rows = [reading(0), reading(1, { cpu_percent: null }), reading(2), reading(4), reading(5)];
    expect(splitReadings(rows, "cpu_percent", 60).map(s => s.map(p => p.value))).toEqual([[0], [0], [0, 0]]);
    expect(splitReadings(rows, "memory_percent", 60).map(s => s.length)).toEqual([3, 2]);
    const delayed = reading(0, { collected_at: "2026-12-27T08:00:58Z" });
    expect(splitReadings([delayed, reading(2)], "cpu_percent", 60).map(s => s.length)).toEqual([1, 1]);
    expect(splitReadings([reading(1, { api_sample_count: 0 }), reading(2, { api_p95_ms: null }), reading(3)], "api_p95_ms", 60).map(s => s.length)).toEqual([1]);
  });
});
