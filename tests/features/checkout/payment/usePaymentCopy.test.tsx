import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { usePaymentCopy } from "@/features/checkout/payment/usePaymentCopy";

const originalClipboard = Object.getOwnPropertyDescriptor(
  navigator,
  "clipboard",
);

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  if (originalClipboard) {
    Object.defineProperty(navigator, "clipboard", originalClipboard);
  } else {
    Object.defineProperty(navigator, "clipboard", {
      value: undefined,
      configurable: true,
    });
  }
});

describe("usePaymentCopy", () => {
  it("resets copied feedback after the timeout and clears its timer on unmount", async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    const { result, unmount } = renderHook(() => usePaymentCopy());

    await act(async () => {
      await result.current.handleCopy("BH1XABCD");
    });
    expect(writeText).toHaveBeenCalledWith("BH1XABCD");
    expect(result.current.copyState).toBe("copied");

    act(() => {
      vi.advanceTimersByTime(2_500);
    });
    expect(result.current.copyState).toBe("idle");

    await act(async () => {
      await result.current.handleCopy("BH1XABCD");
    });
    expect(result.current.copyState).toBe("copied");

    const clearTimeoutSpy = vi.spyOn(window, "clearTimeout");
    unmount();
    expect(clearTimeoutSpy).toHaveBeenCalledTimes(1);
  });

  it("shows the error state when the clipboard is unavailable", async () => {
    Object.defineProperty(navigator, "clipboard", {
      value: undefined,
      configurable: true,
    });

    const { result } = renderHook(() => usePaymentCopy());

    await act(async () => {
      await result.current.handleCopy("BH1XABCD");
    });

    expect(result.current.copyState).toBe("error");
  });
});
