import { it, vi, expect, afterEach } from "vitest";
import { renderHook, cleanup } from "@testing-library/react";
import { useMerchantRealtime } from "@/lib/useMerchantRealtime";

const mocks = vi.hoisted(() => ({
  subscribe: vi.fn(() => ({
    bind: vi.fn(),
    unbind: vi.fn(),
  })),
  disconnect: vi.fn(),
  invalidateQueries: vi.fn(),
}));

vi.mock("pusher-js", () => ({
  default: class MockPusher {
    subscribe = mocks.subscribe;
    disconnect = mocks.disconnect;
    unsubscribe = vi.fn();
  },
}));

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: mocks.invalidateQueries }),
}));

vi.mock("@/lib/api", () => ({
  default: {},
}));

const { subscribe, disconnect } = mocks;

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

it("subscribes to private merchant announcements and disconnects on unmount", () => {
  vi.stubEnv("NEXT_PUBLIC_REVERB_APP_KEY", "test-reverb-key");

  const { unmount } = renderHook(() => useMerchantRealtime("shop", false));

  expect(subscribe).toHaveBeenCalledTimes(1);
  expect(subscribe).toHaveBeenCalledWith("private-merchant.shop.announcements");

  unmount();

  expect(disconnect).toHaveBeenCalled();
});
