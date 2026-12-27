import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import api from "@/lib/api";
import { toast } from "sonner";
import { useRefundActions } from "@/features/admin/payments/refunds/useRefundActions";

vi.mock("@/lib/api", () => ({
  default: { post: vi.fn() },
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock("@/components/admin/AdminAccessProvider", () => ({
  useAdminAccess: () => ({}),
}));

const postRequest = api.post as unknown as Mock;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("useRefundActions", () => {
  it("ignores repeated approve calls while the first request is in flight", async () => {
    let resolvePost: (value: unknown) => void = () => {};
    postRequest.mockReturnValue(
      new Promise((resolve) => {
        resolvePost = resolve;
      }),
    );
    const refetchList = vi.fn().mockResolvedValue(undefined);

    const { result } = renderHook(() =>
      useRefundActions({ refetchList }),
    );

    let first = Promise.resolve();
    let second = Promise.resolve();
    act(() => {
      first = result.current.approve({ id: 1, order_id: 10 });
      second = result.current.approve({ id: 1, order_id: 10 });
    });

    expect(postRequest).toHaveBeenCalledTimes(1);
    expect(postRequest).toHaveBeenCalledWith("/admin/refunds/1/approve");

    resolvePost({ data: { message: "Đã duyệt yêu cầu hoàn tiền." } });
    await act(async () => {
      await Promise.all([first, second]);
    });

    expect(postRequest).toHaveBeenCalledTimes(1);
    expect(refetchList).toHaveBeenCalledTimes(1);
    expect(toast.success).toHaveBeenCalledWith("Đã duyệt yêu cầu hoàn tiền.");
    expect(result.current.busyId).toBeNull();
  });

  it("keeps the action error and restores the guard after approval fails", async () => {
    postRequest
      .mockRejectedValueOnce({
        response: {
          status: 422,
          data: { message: "Không thể duyệt yêu cầu hoàn tiền." },
        },
      })
      .mockResolvedValueOnce({
        data: { message: "Đã duyệt yêu cầu hoàn tiền." },
      });
    const refetchList = vi.fn().mockResolvedValue(undefined);

    const { result } = renderHook(() =>
      useRefundActions({ refetchList }),
    );

    await act(async () => {
      await result.current.approve({ id: 2, order_id: 11 });
    });

    expect(result.current.actionError).toBe(
      "Không thể duyệt yêu cầu hoàn tiền.",
    );
    expect(toast.error).toHaveBeenCalledWith(
      "Không thể duyệt yêu cầu hoàn tiền.",
    );
    expect(result.current.busyId).toBeNull();
    expect(refetchList).not.toHaveBeenCalled();

    await act(async () => {
      await result.current.approve({ id: 2, order_id: 11 });
    });

    expect(postRequest).toHaveBeenCalledTimes(2);
    expect(result.current.actionError).toBeNull();
    expect(result.current.busyId).toBeNull();
    expect(refetchList).toHaveBeenCalledTimes(1);
    expect(toast.success).toHaveBeenCalledWith("Đã duyệt yêu cầu hoàn tiền.");
  });
  it("does not approve a refund missing required recipient details", async () => {
    const refetchList = vi.fn();
    const { result } = renderHook(() => useRefundActions({ refetchList }));
    await act(async () => result.current.approve({
      id: 3, recipient_required: true, recipient_submitted: false,
    }));
    expect(postRequest).not.toHaveBeenCalled();
    expect(refetchList).not.toHaveBeenCalled();
  });

});
