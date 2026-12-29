import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import { toast } from "sonner";
import api from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { createTestQueryClient } from "../../../support/test-utils";
import { useCreateStoreSubscription } from "@/features/auth/create-store/useCreateStoreSubscription";

const { replace, tokenState } = vi.hoisted(() => ({
  replace: vi.fn(),
  tokenState: { current: "token-123" as string | null },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace }),
}));
vi.mock("@/lib/api", () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));
vi.mock("@/lib/useAccessToken", () => ({
  useAccessToken: () => tokenState.current,
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

const get = api.get as unknown as Mock;
const post = api.post as unknown as Mock;

type SubscriptionAccessState = {
  status?: string;
  can_create_store?: boolean;
  can_provision_new_store?: boolean;
  trial_available?: boolean;
};

const noSubscription: SubscriptionAccessState = {
  status: "none",
  can_create_store: false,
  can_provision_new_store: false,
  trial_available: true,
};

const trialing: SubscriptionAccessState = {
  status: "trialing",
  can_create_store: true,
  can_provision_new_store: true,
  trial_available: false,
};

const active: SubscriptionAccessState = {
  status: "active",
  can_create_store: true,
  can_provision_new_store: true,
  trial_available: false,
};

const expired: SubscriptionAccessState = {
  status: "expired",
  can_create_store: false,
  can_provision_new_store: false,
  trial_available: false,
};

const mockSubscription = (...states: SubscriptionAccessState[]) => {
  states.forEach((state) => {
    get.mockResolvedValueOnce({ data: { data: state } });
  });
};

const renderStoreSubscription = () => {
  const queryClient = createTestQueryClient();
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const hook = renderHook(() => useCreateStoreSubscription(), { wrapper });
  return { queryClient, ...hook };
};

afterEach(cleanup);

beforeEach(() => {
  vi.resetAllMocks();
  tokenState.current = "token-123";
  replace.mockReset();
  get.mockReset();
  post.mockReset();
});

describe("useCreateStoreSubscription", () => {
  it("returns existing fields and keeps trial-eligible accounts on the wizard", async () => {
    mockSubscription(noSubscription);
    const { result } = renderStoreSubscription();

    await waitFor(() => expect(result.current.checking).toBe(false));
    expect(result.current.token).toBe("token-123");
    expect(replace).not.toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
  });

  it("keeps the expired-access redirect to /subscription", async () => {
    mockSubscription(expired);
    renderStoreSubscription();

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/subscription"));
    expect(toast.info).toHaveBeenCalledWith("Vui lòng chọn gói cước trước khi tạo cửa hàng.");
  });

  it("starts a trial only on submit, updates the cache, and does not duplicate on retry", async () => {
    mockSubscription(noSubscription);
    post.mockResolvedValue({ data: { meta: trialing } });
    const { result, queryClient } = renderStoreSubscription();

    await waitFor(() => expect(result.current.checking).toBe(false));
    expect(post).not.toHaveBeenCalled();

    await act(async () => {
      await result.current.ensureStoreAccess();
    });

    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith("/subscription/trial");
    expect(queryClient.getQueryData(queryKeys.subscriptionState)).toMatchObject({
      status: "trialing",
      can_create_store: true,
    });

    await act(async () => {
      await result.current.ensureStoreAccess();
    });
    expect(post).toHaveBeenCalledTimes(1);
    expect(replace).not.toHaveBeenCalled();
  });

  it("deduplicates concurrent ensureStoreAccess calls", async () => {
    mockSubscription(noSubscription);
    let resolveTrial: (value: unknown) => void = () => {};
    post.mockReturnValue(
      new Promise((resolve) => {
        resolveTrial = resolve;
      }),
    );
    const { result } = renderStoreSubscription();
    await waitFor(() => expect(result.current.checking).toBe(false));

    let first: Promise<boolean> = Promise.resolve(false);
    let second: Promise<boolean> = Promise.resolve(false);
    act(() => {
      first = result.current.ensureStoreAccess();
      second = result.current.ensureStoreAccess();
    });
    expect(post).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveTrial({ data: { meta: trialing } });
      await Promise.all([first, second]);
    });
    expect(post).toHaveBeenCalledTimes(1);
  });

  it("does not start a new trial for an existing eligible paid or trial account", async () => {
    mockSubscription(active);
    const { result } = renderStoreSubscription();
    await waitFor(() => expect(result.current.checking).toBe(false));

    await act(async () => {
      await result.current.ensureStoreAccess();
    });
    expect(post).not.toHaveBeenCalled();
  });

  it("treats an already-started trial as success when a retried request is rejected", async () => {
    mockSubscription(noSubscription, trialing);
    post.mockRejectedValueOnce({
      response: {
        status: 422,
        data: { errors: { subscription: ["Tài khoản đã sử dụng gói dùng thử trước đó."] } },
      },
    });
    const { result, queryClient } = renderStoreSubscription();
    await waitFor(() => expect(result.current.checking).toBe(false));

    await act(async () => {
      await result.current.ensureStoreAccess();
    });

    expect(post).toHaveBeenCalledTimes(1);
    expect(get.mock.calls.filter(([url]) => url === "/subscription")).toHaveLength(2);
    expect(queryClient.getQueryData(queryKeys.subscriptionState)).toMatchObject({
      status: "trialing",
      can_create_store: true,
    });
  });

  it("refuses to start a trial for expired access without posting", async () => {
    mockSubscription(expired);
    const { result } = renderStoreSubscription();
    await waitFor(() => expect(result.current.checking).toBe(false));

    await act(async () => {
      await expect(result.current.ensureStoreAccess()).rejects.toThrow(/dùng thử/i);
    });
    expect(post).not.toHaveBeenCalled();
  });

  it("refetches the subscription state when the trial response has no state meta", async () => {
    mockSubscription(noSubscription, trialing);
    post.mockResolvedValue({ data: {} });
    const { result, queryClient } = renderStoreSubscription();
    await waitFor(() => expect(result.current.checking).toBe(false));

    await act(async () => {
      await result.current.ensureStoreAccess();
    });

    expect(post).toHaveBeenCalledTimes(1);
    expect(get.mock.calls.filter(([url]) => url === "/subscription")).toHaveLength(2);
    expect(queryClient.getQueryData(queryKeys.subscriptionState)).toMatchObject({
      status: "trialing",
      can_create_store: true,
    });
  });

  it("does not redirect away after access has been ensured", async () => {
    mockSubscription(noSubscription);
    post.mockResolvedValue({ data: { meta: trialing } });
    const { result, queryClient } = renderStoreSubscription();
    await waitFor(() => expect(result.current.checking).toBe(false));

    await act(async () => {
      await result.current.ensureStoreAccess();
    });

    act(() => {
      queryClient.setQueryData(queryKeys.subscriptionState, expired);
    });

    await waitFor(() => expect(result.current.checking).toBe(false));
    expect(replace).not.toHaveBeenCalled();
  });
});
