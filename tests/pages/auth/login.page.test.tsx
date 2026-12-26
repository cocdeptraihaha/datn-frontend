import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import axios from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LoginPage from "@/app/(app)/auth/login/page";

const { mockReplace, platformHostState, locationReplace } = vi.hoisted(() => ({
  mockReplace: vi.fn(),
  platformHostState: { current: false },
  locationReplace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: vi.fn() }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock("axios", () => ({ default: { post: vi.fn(), get: vi.fn() } }));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));
vi.mock("@/lib/auth-queries", () => ({
  useAuthMeQuery: () => ({ data: undefined, isLoading: false, isError: false })
}));
vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  isTenantHost: () => false,
  getApiBaseUrl: () => "http://api.test/api",
  isPlatformHost: () => platformHostState.current,
  getPlatformHost: () => "platform.localhost",
  getRootDomain: () => "localhost",
  default: { get: vi.fn(), post: vi.fn() },
}));

const postRequest = axios.post as unknown as ReturnType<typeof vi.fn>;
const getRequest = axios.get as unknown as ReturnType<typeof vi.fn>;

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const loginResponse = (
  tenants: Array<{ id: string }>,
  overrides: Record<string, unknown> = {},
) => ({
  data: {
    data: {
      id: 1,
      name: "Merchant",
      email: "merchant@example.test",
      is_super_admin: false,
      is_platform_user: false,
      platform_role: null,
      tenants,
      ...overrides,
    },
    meta: { token: "token-123" },
  },
});

const renderLogin = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LoginPage />
    </QueryClientProvider>,
  );
};

const submit = (email: string) => {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText("Mật khẩu"), {
    target: { value: "secret-pass" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Đăng nhập" }));
};

afterEach(() => {
  cleanup();
  Object.defineProperty(window, "location", {
    configurable: true,
    value: originalLocation,
  });
});

const originalLocation = window.location;

const setLocationSearch = (search: string) => {
  Object.defineProperty(window, "location", {
    configurable: true,
    value: {
      ...originalLocation,
      protocol: "http:",
      port: "",
      hostname: "localhost",
      search,
      replace: locationReplace,
    },
  });
};

describe("login destination", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    platformHostState.current = false;
    setLocationSearch("");
  });

  it("shows only the implemented email/password login, reset and account creation actions", () => {
    renderLogin();

    expect(screen.getByLabelText("Email")).toBeTruthy();
    expect(screen.getByLabelText("Mật khẩu")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Đăng nhập$/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Quên mật khẩu?" }).getAttribute("href")).toBe("/auth/forgot-password");
    expect(screen.getByRole("link", { name: "Tạo tài khoản" }).getAttribute("href")).toBe("/auth/register");
    expect(screen.getByRole("link", { name: "Chính sách bảo mật" }).getAttribute("href")).toBe("/privacy");
    expect(screen.queryByRole("link", { name: "Điều khoản" })).toBeNull();
    expect(screen.queryByText("hoặc", { exact: true })).toBeNull();
    expect(screen.queryByRole("button", { name: /Đăng nhập bằng (mã khóa|Google|Apple|Facebook|WhatsApp)/i })).toBeNull();
  });

  it("uses platform-specific sign-in copy and has no merchant signup CTA on the platform host", () => {
    platformHostState.current = true;
    renderLogin();
    expect(screen.getByRole("heading", { name: "Đăng nhập quản trị nền tảng" })).toBeTruthy();
    expect(screen.getByText("Dành cho tài khoản được cấp quyền quản trị nền tảng Tenantify.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Đăng nhập" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Quên mật khẩu?" }).getAttribute("href")).toBe("/auth/forgot-password");
    expect(screen.queryByRole("link", { name: "Tạo tài khoản" })).toBeNull();
    expect(screen.queryByText(/quản lý cửa hàng của bạn/)).toBeNull();
  });

  it("sends a restricted platform staff account to /superadmin on the platform host", async () => {
    platformHostState.current = true;
    postRequest.mockResolvedValue(
      loginResponse([], {
        is_super_admin: false,
        is_platform_user: true,
        platform_role: "platform_viewer",
      }),
    );

    renderLogin();
    submit("viewer@example.test");

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/superadmin"));
    expect(localStorage.getItem("access_token")).toBe("token-123");
  });

  it("clears the platform token and redirects to platform when logging in on root", async () => {
    postRequest.mockResolvedValue(
      loginResponse([{ id: "shop-a" }], {
        is_super_admin: false,
        is_platform_user: true,
        platform_role: "platform_support",
      }),
    );

    renderLogin();
    submit("support@example.test");

    await waitFor(() =>
      expect(locationReplace).toHaveBeenCalledWith(
        "http://platform.localhost/auth/login?switch=1",
      ),
    );
    expect(localStorage.getItem("access_token")).toBeNull();
    expect(localStorage.getItem("tenant_id")).toBeNull();
  });

  it("keeps a merchant token off the platform host", async () => {
    platformHostState.current = true;
    postRequest.mockResolvedValue(loginResponse([{ id: "shop-a" }]));

    renderLogin();
    submit("merchant@example.test");

    await waitFor(() =>
      expect(locationReplace).toHaveBeenCalledWith(
        "http://localhost/auth/login?switch=1",
      ),
    );
    expect(localStorage.getItem("access_token")).toBeNull();
  });

  it("sends a multi-shop account to the chooser and keeps a valid remembered shop", async () => {
    localStorage.setItem("tenant_id", "shop-b");
    postRequest.mockResolvedValue(loginResponse([{ id: "shop-a" }, { id: "shop-b" }]));

    renderLogin();
    submit("multi@example.test");

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/admin/select-store"));
    expect(localStorage.getItem("access_token")).toBe("token-123");
    expect(localStorage.getItem("tenant_id")).toBe("shop-b");
  });

  it("does not pin a multi-shop account to the first membership", async () => {
    postRequest.mockResolvedValue(loginResponse([{ id: "shop-a" }, { id: "shop-b" }]));

    renderLogin();
    submit("multi@example.test");

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/admin/select-store"));
    expect(localStorage.getItem("tenant_id")).toBeNull();
  });

  it("goes straight to the merchant admin for a single membership", async () => {
    postRequest.mockResolvedValue(loginResponse([{ id: "only-shop" }]));

    renderLogin();
    submit("single@example.test");

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/admin"));
    expect(localStorage.getItem("tenant_id")).toBe("only-shop");
  });
});

describe("session resume", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    platformHostState.current = false;
    setLocationSearch("");
  });

  it("shows the login form without calling /auth/me when no token is stored", async () => {
    renderLogin();

    expect(await screen.findByLabelText("Email")).toBeTruthy();
    expect(getRequest).not.toHaveBeenCalled();
  });

  it("skips /auth/me when switch=1 is present", async () => {
    localStorage.setItem("access_token", "token-123");
    setLocationSearch("?switch=1");

    renderLogin();

    expect(await screen.findByLabelText("Email")).toBeTruthy();
    expect(getRequest).not.toHaveBeenCalled();
    expect(localStorage.getItem("access_token")).toBe("token-123");
  });

  it("validates a stored token, hides the login form while checking and routes to the admin", async () => {
    localStorage.setItem("access_token", "token-123");
    const pending = deferred<{ data: unknown }>();
    getRequest.mockReturnValueOnce(pending.promise);

    renderLogin();

    expect(screen.queryByLabelText("Email")).toBeNull();
    expect(screen.getByText("Đang mở cửa hàng của bạn…")).toBeTruthy();
    expect(getRequest).toHaveBeenCalledWith("http://api.test/api/auth/me", {
      headers: { Authorization: "Bearer token-123" },
    });

    await act(async () => {
      pending.resolve(loginResponse([{ id: "shop-a" }]));
    });

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/admin"));
    expect(screen.queryByLabelText("Email")).toBeNull();
    expect(localStorage.getItem("access_token")).toBe("token-123");
    expect(localStorage.getItem("tenant_id")).toBe("shop-a");
  });

  it("clears an invalid token on 401 and shows the login form", async () => {
    localStorage.setItem("access_token", "expired-token");
    getRequest.mockRejectedValueOnce({ response: { status: 401 } });

    renderLogin();

    expect(await screen.findByLabelText("Email")).toBeTruthy();
    expect(localStorage.getItem("access_token")).toBeNull();
    expect(mockReplace).not.toHaveBeenCalled();
    expect(locationReplace).not.toHaveBeenCalled();
  });

  it("ignores a stale /auth/me response after the account token changes", async () => {
    localStorage.setItem("access_token", "token-a");
    const first = deferred<{ data: unknown }>();
    const second = deferred<{ data: unknown }>();
    getRequest
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);

    renderLogin();
    expect(getRequest).toHaveBeenCalledTimes(1);

    localStorage.setItem("access_token", "token-b");
    await act(async () => {
      first.resolve(loginResponse([{ id: "shop-a" }]));
    });

    await waitFor(() => expect(getRequest).toHaveBeenCalledTimes(2));
    expect(getRequest.mock.calls[1]).toEqual([
      "http://api.test/api/auth/me",
      { headers: { Authorization: "Bearer token-b" } },
    ]);
    expect(mockReplace).not.toHaveBeenCalled();
    expect(localStorage.getItem("access_token")).toBe("token-b");

    await act(async () => {
      second.resolve(loginResponse([{ id: "shop-a" }, { id: "shop-b" }]));
    });

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/admin/select-store"));
    expect(localStorage.getItem("access_token")).toBe("token-b");
  });

  it("revalidates when another tab changes the stored token", async () => {
    localStorage.setItem("access_token", "token-a");
    const first = deferred<{ data: unknown }>();
    const second = deferred<{ data: unknown }>();
    getRequest
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);

    renderLogin();
    localStorage.setItem("access_token", "token-b");
    await act(async () => {
      window.dispatchEvent(
        new StorageEvent("storage", { key: "access_token", newValue: "token-b" }),
      );
    });

    await waitFor(() => expect(getRequest).toHaveBeenCalledTimes(2));
    expect(getRequest.mock.calls[1]).toEqual([
      "http://api.test/api/auth/me",
      { headers: { Authorization: "Bearer token-b" } },
    ]);

    await act(async () => {
      first.resolve(loginResponse([{ id: "shop-a" }]));
    });
    expect(mockReplace).not.toHaveBeenCalled();

    await act(async () => {
      second.resolve(loginResponse([{ id: "shop-a" }, { id: "shop-b" }]));
    });

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/admin/select-store"));
  });

  it("does not clear a newer token when a stale /auth/me request returns 401", async () => {
    localStorage.setItem("access_token", "token-a");
    const first = deferred<{ data: unknown }>();
    const second = deferred<{ data: unknown }>();
    getRequest
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);

    renderLogin();
    localStorage.setItem("access_token", "token-b");
    await act(async () => {
      first.reject({ response: { status: 401 } });
    });

    await waitFor(() => expect(getRequest).toHaveBeenCalledTimes(2));
    expect(localStorage.getItem("access_token")).toBe("token-b");
    expect(mockReplace).not.toHaveBeenCalled();

    await act(async () => {
      second.resolve(loginResponse([{ id: "shop-a" }]));
    });

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/admin"));
  });

  it.each([
    ["network error", new Error("Network Error")],
    ["server error", { response: { status: 503 } }],
  ])("keeps the token and offers retry on %s", async (_label, failure) => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    localStorage.setItem("access_token", "token-123");
    getRequest
      .mockRejectedValueOnce(failure)
      .mockResolvedValueOnce(loginResponse([{ id: "shop-a" }]));

    renderLogin();

    expect(
      await screen.findByText("Không thể kiểm tra phiên đăng nhập. Vui lòng thử lại."),
    ).toBeTruthy();
    expect(screen.queryByLabelText("Email")).toBeNull();
    expect(localStorage.getItem("access_token")).toBe("token-123");
    expect(mockReplace).not.toHaveBeenCalled();
    expect(locationReplace).not.toHaveBeenCalled();
    expect(consoleSpy).toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/admin"));
    expect(getRequest).toHaveBeenCalledTimes(2);
    consoleSpy.mockRestore();
  });

  it("keeps the token and offers retry when /auth/me returns a malformed payload", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    localStorage.setItem("access_token", "token-123");
    getRequest.mockResolvedValueOnce({ data: { data: null } });

    renderLogin();

    expect(
      await screen.findByText("Không thể kiểm tra phiên đăng nhập. Vui lòng thử lại."),
    ).toBeTruthy();
    expect(localStorage.getItem("access_token")).toBe("token-123");
    expect(mockReplace).not.toHaveBeenCalled();
    expect(consoleSpy).toHaveBeenCalled();
    consoleSpy.mockRestore();
  });
});
