import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import type { Mock } from "vitest";
import { toast } from "sonner";
import api from "@/lib/api";
import { QueryWrapper, createTestQueryClient } from "../support/test-utils";
import type { SubscriptionState } from "@/features/subscription/subscriptionTypes";
import SubscriptionPage from "@/app/(app)/subscription/page";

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
  getApiBaseUrl: () => "http://api.test/api",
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

const noSubscription: SubscriptionState = {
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

const trialSubscription: SubscriptionState = {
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

const paidSubscription: SubscriptionState = {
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

const mockState = (state: SubscriptionState) => {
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
    vi.mocked(toast.success).mockClear();
    vi.mocked(toast.error).mockClear();
    vi.mocked(toast.info).mockClear();
  });

  it("previews every available paid plan and the correct annual interval without starting payment", async () => {
    getRequest.mockImplementation(async (url: string) => {
      if (url === "/subscription/plans") return { data: { data: [plan, { ...plan, id: 2, name: "Annual Plan", interval: "year", price: "500000.00" }] } };
      if (url === "/subscription") return { data: { data: { ...noSubscription, trial_plan: plan } } };
      throw new Error(`Unexpected request: ${url}`);
    });
    renderSubscription();
    expect(await screen.findByRole("heading", { name: "Annual Plan" })).toBeTruthy();
    expect(within(screen.getByRole("region", { name: "Annual Plan" })).getByText(/\/ năm/)).toBeTruthy();
    expect(postRequest).not.toHaveBeenCalled();
  });

  it("starts the free trial from the confirmation dialog", async () => {
    mockState(noSubscription);
    postRequest.mockResolvedValue({ data: { meta: trialSubscription } });

    const client = renderSubscription();

    await screen.findByText("Dùng thử 7 ngày");
    fireEvent.click(screen.getByRole("button", { name: /Bắt đầu dùng thử/ }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Starter")).toBeTruthy();
    expect(
      within(dialog).getByText(
        /gói dùng thử kết thúc và bạn có thể mua gói trả phí qua hoá đơn trong trang quản trị/,
      ),
    ).toBeTruthy();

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
    expect(toast.success).toHaveBeenCalledWith(
      "Đã bắt đầu dùng thử miễn phí 7 ngày!",
    );
    expect(postRequest).toHaveBeenCalledTimes(1);
  });

  it("does not activate a paid plan before a shop exists and points to admin invoices", async () => {
    mockState(noSubscription);

    render(<SubscriptionPage />, { wrapper: QueryWrapper });

    await screen.findByRole("heading", { name: "Starter" });
    const paidCard = screen.getByRole("region", { name: "Starter" });
    expect(
      within(paidCard).getByText(
        /Gói trả phí được mua hoặc gia hạn qua hoá đơn trong trang quản trị/,
      ),
    ).toBeTruthy();
    expect(
      within(paidCard)
        .getByRole("link", { name: /Mở gói cước trong quản trị/ })
        .getAttribute("href"),
    ).toBe("/admin/subscription");
    expect(
      screen.queryByRole("button", { name: /Đăng ký ngay|Thanh toán/ }),
    ).toBeNull();
    expect(
      screen.getByText(/Không tự chuyển sang gói trả phí khi hết 7 ngày/),
    ).toBeTruthy();
    expect(postRequest).not.toHaveBeenCalled();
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
      screen.getByText(
        /Khi hết 7 ngày dùng thử, gói dùng thử sẽ kết thúc; bạn có thể mua gói trả phí qua hoá đơn trong trang quản trị/,
      ),
    ).toBeTruthy();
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

  it("shows an active paid subscription without the plan picker", async () => {
    mockState(paidSubscription);

    render(<SubscriptionPage />, { wrapper: QueryWrapper });

    await screen.findByText("Gói cước đang hoạt động");
    expect(
      screen.getByRole("link", { name: "Về trang quản trị" }).getAttribute("href"),
    ).toBe("/admin");
    expect(screen.queryByRole("button", { name: /Đăng ký ngay/ })).toBeNull();
  });

  it("disables the trial action and explains recovery when trial is unavailable", async () => {
    const supportFetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ support_email: "help@example.com" })));
    mockState({
      ...noSubscription,
      status: "expired",
      trial_available: false,
    });

    render(<SubscriptionPage />, { wrapper: QueryWrapper });

    const trialButton = (await screen.findByRole("button", {
      name: "Bạn đã dùng thử",
    })) as HTMLButtonElement;
    expect(trialButton.disabled).toBe(true);
    expect(
      screen.getByText(/Gói dùng thử của bạn đã kết thúc/),
    ).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: /mở trang gói cước cửa hàng/i })
        .getAttribute("href"),
    ).toBe("/admin/subscription");
    expect(
      (await screen.findByRole("link", { name: "help@example.com" })).getAttribute("href"),
    ).toBe("mailto:help@example.com");
    supportFetch.mockRestore();
    expect(
      screen.queryByRole("button", { name: /Đăng ký ngay|Thanh toán/ }),
    ).toBeNull();
  });

  it("closes the dialog with Escape but ignores Escape while submitting", async () => {
    mockState(noSubscription);
    let resolvePost: (value: { data: { meta: typeof trialSubscription } }) => void =
      () => {};
    postRequest.mockReturnValue(
      new Promise((resolve) => {
        resolvePost = resolve;
      }),
    );

    renderSubscription();

    await screen.findByText("Dùng thử 7 ngày");
    fireEvent.click(screen.getByRole("button", { name: /Bắt đầu dùng thử/ }));
    await screen.findByRole("dialog");

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    fireEvent.click(screen.getByRole("button", { name: /Bắt đầu dùng thử/ }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(
      within(dialog).getByRole("button", { name: /Bắt đầu dùng thử/ }),
    );
    await waitFor(() =>
      expect(postRequest).toHaveBeenCalledWith("/subscription/trial"),
    );

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("dialog")).toBeTruthy();

    resolvePost({ data: { meta: trialSubscription } });
    await waitFor(() =>
      expect(routerMock.replace).toHaveBeenCalledWith("/auth/create-store"),
    );
  });

  it("shows the server error, unlocks the dialog, and allows retrying after a failed mutation", async () => {
    mockState(noSubscription);
    postRequest.mockRejectedValueOnce({
      response: { data: { message: "Không thể bắt đầu dùng thử." } },
    });

    renderSubscription();

    await screen.findByText("Dùng thử 7 ngày");
    fireEvent.click(screen.getByRole("button", { name: /Bắt đầu dùng thử/ }));
    const dialog = await screen.findByRole("dialog");
    const confirmButton = within(dialog).getByRole("button", {
      name: /Bắt đầu dùng thử/,
    }) as HTMLButtonElement;
    fireEvent.click(confirmButton);

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Không thể bắt đầu dùng thử."),
    );
    await waitFor(() => expect(confirmButton.disabled).toBe(false));
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(routerMock.replace).not.toHaveBeenCalled();

    postRequest.mockResolvedValueOnce({ data: { meta: trialSubscription } });
    fireEvent.click(
      within(dialog).getByRole("button", { name: /Bắt đầu dùng thử/ }),
    );

    await waitFor(() => expect(postRequest).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(routerMock.replace).toHaveBeenCalledWith("/auth/create-store"),
    );
  });

  it("refetches the subscription state when the mutation response has no state meta", async () => {
    mockState(noSubscription);
    postRequest.mockResolvedValue({ data: {} });

    renderSubscription();

    await screen.findByText("Dùng thử 7 ngày");
    const stateCallsBefore = getRequest.mock.calls.filter(
      ([url]) => url === "/subscription",
    ).length;

    fireEvent.click(screen.getByRole("button", { name: /Bắt đầu dùng thử/ }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(
      within(dialog).getByRole("button", { name: /Bắt đầu dùng thử/ }),
    );

    await waitFor(() =>
      expect(
        getRequest.mock.calls.filter(([url]) => url === "/subscription").length,
      ).toBe(stateCallsBefore + 1),
    );
    await waitFor(() =>
      expect(routerMock.replace).toHaveBeenCalledWith("/auth/create-store"),
    );
  });

  it("uses the fallback message when a failed mutation has no server message", async () => {
    mockState(noSubscription);
    postRequest.mockRejectedValueOnce(new Error("network"));

    renderSubscription();

    await screen.findByText("Dùng thử 7 ngày");
    fireEvent.click(screen.getByRole("button", { name: /Bắt đầu dùng thử/ }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(
      within(dialog).getByRole("button", { name: /Bắt đầu dùng thử/ }),
    );

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Không thể xử lý yêu cầu. Vui lòng thử lại.",
      ),
    );
    expect(routerMock.replace).not.toHaveBeenCalled();
  });

  it("clears the stored token and redirects when a subscription query returns 401", async () => {
    getRequest.mockImplementation(() =>
      Promise.reject({ response: { status: 401 } }),
    );

    renderSubscription();

    await waitFor(() =>
      expect(routerMock.replace).toHaveBeenCalledWith("/auth/login"),
    );
    expect(storage.has("access_token")).toBe(false);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("shows a load error toast for non-401 subscription query failures", async () => {
    getRequest.mockImplementation(() =>
      Promise.reject({ response: { status: 500 } }),
    );

    renderSubscription();

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Không thể tải thông tin gói cước. Vui lòng thử lại.",
      ),
    );
    expect(storage.get("access_token")).toBe("test-token");
    expect(routerMock.replace).not.toHaveBeenCalled();
  });
});
