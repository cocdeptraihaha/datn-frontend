import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import type { Mock } from "vitest";
import api from "@/lib/api";
import { QueryWrapper, createTestQueryClient } from "@/test-utils";
import SubscriptionPage from "./page";

const { routerMock, accessTokenState } = vi.hoisted(() => ({
  routerMock: { replace: vi.fn(), push: vi.fn() },
  accessTokenState: { value: "test-token" as string | null },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => routerMock,
}));

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));

vi.mock("@/lib/useAccessToken", () => ({
  useAccessToken: () => accessTokenState.value,
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

const getRequest = api.get as unknown as Mock;
const postRequest = api.post as unknown as Mock;

const plan = {
  id: 1,
  name: "Starter",
  slug: "starter",
  price: "250000.00",
  interval: "month",
  features: ["Không giới hạn sản phẩm"],
};

const noSubscription = {
  status: "none",
  plan: null,
  is_trial: false,
  trial_ends_at: null,
  trial_days: 7,
  ends_at: null,
  days_remaining: null,
  trial_available: true,
  can_create_store: false,
};

const trialSubscription = {
  status: "trialing",
  plan,
  is_trial: true,
  trial_ends_at: new Date(Date.now() + 7 * 864e5).toISOString(),
  trial_days: 7,
  ends_at: new Date(Date.now() + 7 * 864e5).toISOString(),
  days_remaining: 7,
  trial_available: false,
  can_create_store: true,
};

const paidSubscription = {
  ...trialSubscription,
  status: "active",
  is_trial: false,
  trial_ends_at: null,
  ends_at: new Date(Date.now() + 30 * 864e5).toISOString(),
  days_remaining: 30,
};

const renderSubscription = () => {
  const client = createTestQueryClient();
  render(<SubscriptionPage />, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
  return client;
};

const storage = new Map<string, string>();

const mockLocalStorage = () => {
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
      clear: () => storage.clear(),
    },
  });
};

const mockState = (state: typeof noSubscription | typeof trialSubscription) => {
  getRequest.mockImplementation((url: string) => {
    if (url === "/subscription/plans") {
      return Promise.resolve({ data: { data: [plan] } });
    }
    if (url === "/subscription") {
      return Promise.resolve({ data: { data: state } });
    }
    return Promise.reject(new Error(`Unexpected request: ${url}`));
  });
};

describe("SubscriptionPage", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    mockLocalStorage();
    storage.clear();
    storage.set("access_token", "test-token");
    accessTokenState.value = "test-token";
    routerMock.replace.mockClear();
    routerMock.push.mockClear();
    postRequest.mockReset();
  });

  it("starts the free trial from the confirmation dialog", async () => {
    mockState(noSubscription);
    postRequest.mockResolvedValue({ data: { meta: trialSubscription } });

    const client = renderSubscription();

    await screen.findByText("Dùng thử 7 ngày");
    fireEvent.click(screen.getByRole("button", { name: /Bắt đầu dùng thử/ }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Starter")).toBeTruthy();

    fireEvent.click(within(dialog).getByRole("button", { name: /Bắt đầu dùng thử/ }));

    await waitFor(() =>
      expect(postRequest).toHaveBeenCalledWith("/subscription/trial"),
    );
    await waitFor(() =>
      expect(routerMock.replace).toHaveBeenCalledWith("/auth/create-store"),
    );
    expect(client.getQueryData(["subscription", "state"])).toMatchObject({
      status: "trialing",
      can_create_store: true,
    });
    expect(postRequest).toHaveBeenCalledTimes(1);
  });

  it("subscribes to the paid plan and continues to store creation", async () => {
    mockState(noSubscription);
    postRequest.mockResolvedValue({ data: { meta: paidSubscription } });

    const client = renderSubscription();

    await screen.findByText("Starter");
    fireEvent.click(screen.getByRole("button", { name: /Đăng ký ngay/ }));

    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /Thanh toán/ }));

    await waitFor(() =>
      expect(postRequest).toHaveBeenCalledWith("/subscription/subscribe"),
    );
    await waitFor(() =>
      expect(routerMock.replace).toHaveBeenCalledWith("/auth/create-store"),
    );
    expect(client.getQueryData(["subscription", "state"])).toMatchObject({
      status: "active",
      can_create_store: true,
    });
    expect(postRequest).toHaveBeenCalledTimes(1);
  });

  it("keeps the dialog busy and does not resubmit while the trial request is pending", async () => {
    mockState(noSubscription);
    let resolvePost: (value: { data: { meta: typeof trialSubscription } }) => void = () => {};
    postRequest.mockReturnValue(
      new Promise((resolve) => {
        resolvePost = resolve;
      }),
    );

    const client = renderSubscription();

    await screen.findByText("Dùng thử 7 ngày");
    fireEvent.click(screen.getByRole("button", { name: /Bắt đầu dùng thử/ }));

    const dialog = await screen.findByRole("dialog");
    const confirmButton = within(dialog).getByRole("button", {
      name: /Bắt đầu dùng thử/,
    }) as HTMLButtonElement;
    fireEvent.click(confirmButton);
    fireEvent.click(confirmButton);

    await waitFor(() =>
      expect(postRequest).toHaveBeenCalledWith("/subscription/trial"),
    );
    expect(confirmButton.disabled).toBe(true);
    expect(postRequest).toHaveBeenCalledTimes(1);

    resolvePost({ data: { meta: trialSubscription } });

    await waitFor(() =>
      expect(routerMock.replace).toHaveBeenCalledWith("/auth/create-store"),
    );
    expect(client.getQueryData(["subscription", "state"])).toMatchObject({
      can_create_store: true,
    });
  });

  it("shows the active trial with a continue link", async () => {
    mockState(trialSubscription);

    render(<SubscriptionPage />, { wrapper: QueryWrapper });

    await screen.findByText("Bạn đang trong thời gian dùng thử");
    expect(
      screen.getByRole("link", { name: /Tiếp tục tạo cửa hàng/ }).getAttribute("href"),
    ).toBe("/auth/create-store");
  });

  it("does not redirect to login during hydration when localStorage has a token", () => {
    accessTokenState.value = null;
    storage.set("access_token", "test-token");
    getRequest.mockReset();

    renderSubscription();

    expect(routerMock.replace).not.toHaveBeenCalled();
    expect(getRequest).not.toHaveBeenCalled();
  });

  it("redirects to login without a session", async () => {
    accessTokenState.value = null;
    storage.clear();
    getRequest.mockReset();

    render(<SubscriptionPage />, { wrapper: QueryWrapper });

    await waitFor(() =>
      expect(routerMock.replace).toHaveBeenCalledWith("/auth/login"),
    );
    expect(getRequest).not.toHaveBeenCalled();
  });
});
