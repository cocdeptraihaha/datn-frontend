import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAccessToken } from "@/lib/useAccessToken";

describe("useAccessToken", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("reads the stored token on mount and after remounting", () => {
    localStorage.setItem("access_token", "token-a");

    const first = renderHook(() => useAccessToken());
    expect(first.result.current).toBe("token-a");
    first.unmount();

    localStorage.setItem("access_token", "token-b");
    const second = renderHook(() => useAccessToken());
    expect(second.result.current).toBe("token-b");
  });

  it("reacts to storage events from another tab and cleans up its listener", () => {
    const addSpy = vi.spyOn(window, "addEventListener");
    const removeSpy = vi.spyOn(window, "removeEventListener");
    const { result, unmount } = renderHook(() => useAccessToken());

    expect(result.current).toBeNull();
    const subscribed = addSpy.mock.calls.find(([type]) => type === "storage");
    expect(subscribed).toBeTruthy();

    act(() => {
      localStorage.setItem("access_token", "token-from-tab");
      window.dispatchEvent(new Event("storage"));
    });
    expect(result.current).toBe("token-from-tab");

    act(() => {
      localStorage.removeItem("access_token");
      window.dispatchEvent(new Event("storage"));
    });
    expect(result.current).toBeNull();

    unmount();
    expect(removeSpy).toHaveBeenCalledWith("storage", subscribed?.[1]);
  });
});
