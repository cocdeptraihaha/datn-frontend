import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Mock } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "@/test-utils";
import SubscriptionPage from "./page";

const { routerMock } = vi.hoisted(() => ({
  routerMock: { replace: vi.fn(), push: vi.fn() },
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
    routerMock.replace.mockClear();
    routerMock.push.mockClear();
    postRequest.mockReset();
  });

  it("starts the free trial from the confirmation dialog", async () => {
    mockState(noSubscription);
    postRequest.mockResolvedValue({ data: { status: "trialing" } });

    render(<SubscriptionPage />, { wrapper: QueryWrapper });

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
  });

  it("subscribes to the paid plan and continues to store creation", async () => {
    mockState(noSubscription);
    postRequest.mockResolvedValue({ data: { status: "active" } });

    render(<SubscriptionPage />, { wrapper: QueryWrapper });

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
  });

  it("shows the active trial with a continue link", async () => {
    mockState(trialSubscription);

    render(<SubscriptionPage />, { wrapper: QueryWrapper });

    await screen.findByText("Bạn đang trong thời gian dùng thử");
    expect(
      screen.getByRole("link", { name: /Tiếp tục tạo cửa hàng/ }).getAttribute("href"),
    ).toBe("/auth/create-store");
  });

  it("redirects to login without a session", async () => {
    storage.clear();
    getRequest.mockReset();

    render(<SubscriptionPage />, { wrapper: QueryWrapper });

    await waitFor(() =>
      expect(routerMock.replace).toHaveBeenCalledWith("/auth/login"),
    );
    expect(getRequest).not.toHaveBeenCalled();
  });
});
