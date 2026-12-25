import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axios from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import RegisterPage from "@/app/(app)/auth/register/page";

const { push, replace } = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock("axios", () => ({ default: { get: vi.fn() } }));
vi.mock("@/lib/api", () => ({
  default: { post: vi.fn() },
  TENANT_ID_KEY: "tenant_id",
  getApiBaseUrl: () => "http://api.test/api",
  isPlatformHost: () => false,
  getPlatformHost: () => "platform.localhost",
  getRootDomain: () => "localhost",
  isTenantHost: () => false,
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

const post = api.post as unknown as ReturnType<typeof vi.fn>;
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

const meResponse = (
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
    meta: { expires_at: "2026-12-20T12:00:00Z" },
  },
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
      replace: vi.fn(),
    },
  });
};

const renderRegister = () =>
  render(
    <QueryWrapper>
      <RegisterPage />
    </QueryWrapper>,
  );

const fill = (overrides: Partial<Record<"name" | "email" | "password" | "confirm", string>> = {}) => {
  fireEvent.change(screen.getByLabelText("Họ và tên"), {
    target: { value: overrides.name ?? "Nguyễn Văn A" },
  });
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: overrides.email ?? "merchant@example.test" },
  });
  fireEvent.change(screen.getByLabelText("Mật khẩu"), {
    target: { value: overrides.password ?? "12345678" },
  });
  fireEvent.change(screen.getByLabelText("Xác nhận mật khẩu"), {
    target: { value: overrides.confirm ?? "12345678" },
  });
};

const requestOtpStep = async (
  overrides: Partial<Record<"name" | "email" | "password" | "confirm", string>> = {},
) => {
  post.mockResolvedValueOnce({ data: { message: "Mã xác minh đã được gửi tới email." } });
  renderRegister();
  fill(overrides);
  fireEvent.click(screen.getByRole("button", { name: "Gửi mã xác minh" }));
  return screen.findByLabelText("Mã xác minh");
};

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  Object.defineProperty(window, "location", {
    configurable: true,
    value: originalLocation,
  });
});

describe("register page", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    vi.useRealTimers();
    setLocationSearch("");
  });

  it("keeps registration and the email OTP step without unsupported alternatives", async () => {
    post.mockResolvedValueOnce({ data: { message: "Mã xác minh đã được gửi tới email." } });
    renderRegister();

    const expectNoUnsupportedMethods = () => {
      expect(screen.queryByText("hoặc", { exact: true })).toBeNull();
      expect(screen.queryByRole("button", { name: /Đăng nhập bằng (mã khóa|Google|Apple|Facebook|WhatsApp)/i })).toBeNull();
    };
    expectNoUnsupportedMethods();
    expect(screen.getByRole("link", { name: "Đăng nhập" }).getAttribute("href")).toBe("/auth/login");
    expect(screen.getByRole("link", { name: "Chính sách bảo mật" }).getAttribute("href")).toBe("/privacy");
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Gửi mã xác minh" }));
    expect(await screen.findByLabelText("Mã xác minh")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Tạo tài khoản" })).toBeTruthy();
    expectNoUnsupportedMethods();
  });

  it("blocks a password mismatch client-side and never posts", async () => {
    renderRegister();

    fill({ confirm: "87654321" });
    fireEvent.click(screen.getByRole("button", { name: "Gửi mã xác minh" }));

    expect(await screen.findByText("Mật khẩu xác nhận không khớp")).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
  });

  it("rejects names that are only whitespace", async () => {
    renderRegister();

    fill({ name: "   " });
    fireEvent.click(screen.getByRole("button", { name: "Gửi mã xác minh" }));

    expect(await screen.findByText("Vui lòng nhập họ và tên.")).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
  });

  it("requests an OTP, then registers with the trimmed payload and OTP, stores the session token and routes to create-store", async () => {
    const otpInput = await requestOtpStep({ name: "  Nguyễn Văn A  ", email: "  merchant@example.test  " });

    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0]).toEqual([
      "/auth/register/otp",
      {
        name: "Nguyễn Văn A",
        email: "merchant@example.test",
        password: "12345678",
        password_confirmation: "12345678",
      },
    ]);
    expect(await screen.findByText("Mã 6 số đã được gửi tới merchant@example.test.")).toBeTruthy();

    localStorage.setItem("tenant_id", "stale-tenant");
    post.mockResolvedValueOnce({
      data: { data: { id: 1 }, meta: { token: "register-token" } },
    });
    fireEvent.change(otpInput, { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Tạo tài khoản" }));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1]).toEqual([
      "/auth/register",
      {
        name: "Nguyễn Văn A",
        email: "merchant@example.test",
        password: "12345678",
        password_confirmation: "12345678",
        otp: "123456",
      },
    ]);
    await waitFor(() => expect(push).toHaveBeenCalledWith("/auth/create-store"));
    expect(localStorage.getItem("access_token")).toBe("register-token");
    expect(localStorage.getItem("tenant_id")).toBeNull();
    expect(getRequest).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });

  it("maps a Laravel 422 unique-email error onto the details email field", async () => {
    post.mockRejectedValue({
      response: {
        status: 422,
        data: {
          message: "The given data was invalid.",
          errors: { email: ["Email đã được sử dụng."] },
        },
      },
    });
    renderRegister();

    fill();
    fireEvent.click(screen.getByRole("button", { name: "Gửi mã xác minh" }));

    expect(await screen.findByText("Email đã được sử dụng.")).toBeTruthy();
    expect(screen.queryByLabelText("Mã xác minh")).toBeNull();
  });

  it("keeps the OTP step on invalid or expired codes and allows a retry", async () => {
    const otpInput = await requestOtpStep();

    post.mockRejectedValueOnce({
      response: {
        status: 422,
        data: {
          message: "The given data was invalid.",
          errors: { otp: ["Mã xác minh không hợp lệ hoặc đã hết hạn."] },
        },
      },
    });
    fireEvent.change(otpInput, { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Tạo tài khoản" }));

    expect(await screen.findByText("Mã xác minh không hợp lệ hoặc đã hết hạn.")).toBeTruthy();
    expect(screen.getByLabelText("Mã xác minh")).toBeTruthy();

    post.mockResolvedValueOnce({
      data: { data: { id: 1 }, meta: { token: "retry-token" } },
    });
    fireEvent.change(otpInput, { target: { value: "654321" } });
    fireEvent.click(screen.getByRole("button", { name: "Tạo tài khoản" }));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(3));
    expect(post.mock.calls[2][1]).toMatchObject({ otp: "654321" });
  });

  it("lets the user edit the email while preserving the registration details", async () => {
    await requestOtpStep();

    fireEvent.click(screen.getByRole("button", { name: "Đổi email" }));

    expect((screen.getByLabelText("Họ và tên") as HTMLInputElement).value).toBe("Nguyễn Văn A");
    expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe("merchant@example.test");
    expect((screen.getByLabelText("Mật khẩu") as HTMLInputElement).value).toBe("12345678");

    post.mockResolvedValueOnce({ data: { message: "Mã xác minh đã được gửi tới email." } });
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "new-merchant@example.test" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Gửi mã xác minh" }));

    await screen.findByLabelText("Mã xác minh");
    expect(post.mock.calls[1]).toEqual([
      "/auth/register/otp",
      {
        name: "Nguyễn Văn A",
        email: "new-merchant@example.test",
        password: "12345678",
        password_confirmation: "12345678",
      },
    ]);
    expect(await screen.findByText("Mã 6 số đã được gửi tới new-merchant@example.test.")).toBeTruthy();
  });

  it("shows a resend countdown, re-enables after 60 seconds and honors a 429 retry_after", async () => {
    vi.useFakeTimers();
    post.mockResolvedValueOnce({ data: { message: "Mã xác minh đã được gửi tới email." } });
    renderRegister();
    fill();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Gửi mã xác minh" }));
    });

    expect(screen.getByLabelText("Mã xác minh")).toBeTruthy();
    const resend = screen.getByRole("button", { name: /Gửi lại mã/ }) as HTMLButtonElement;
    expect(resend.disabled).toBe(true);
    expect(resend.textContent).toContain("60");

    await act(async () => {
      vi.advanceTimersByTime(60000);
    });

    expect(resend.disabled).toBe(false);
    expect(resend.textContent).toBe("Gửi lại mã");

    post.mockRejectedValueOnce({
      response: {
        status: 429,
        data: {
          message: "Vui lòng chờ 30 giây trước khi gửi lại mã.",
          code: "register_otp_cooldown",
          retry_after: 30,
        },
      },
    });
    await act(async () => {
      fireEvent.click(resend);
    });

    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[1][0]).toBe("/auth/register/otp");
    expect(resend.disabled).toBe(true);
    expect(resend.textContent).toContain("30");
  });
});

describe("register session resume", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    vi.useRealTimers();
    setLocationSearch("");
  });

  it("shows the registration form without calling /auth/me when no token is stored", async () => {
    renderRegister();

    expect(await screen.findByLabelText("Họ và tên")).toBeTruthy();
    expect(getRequest).not.toHaveBeenCalled();
  });

  it("skips /auth/me when switch=1 is present", async () => {
    localStorage.setItem("access_token", "token-123");
    setLocationSearch("?switch=1");

    renderRegister();

    expect(await screen.findByLabelText("Họ và tên")).toBeTruthy();
    expect(getRequest).not.toHaveBeenCalled();
    expect(localStorage.getItem("access_token")).toBe("token-123");
  });

  it("validates a stored token, hides the registration form while checking and routes to the admin", async () => {
    localStorage.setItem("access_token", "token-123");
    const pending = deferred<{ data: unknown }>();
    getRequest.mockReturnValueOnce(pending.promise);

    renderRegister();

    expect(screen.queryByLabelText("Họ và tên")).toBeNull();
    expect(screen.getByText("Đang kiểm tra phiên đăng nhập…")).toBeTruthy();
    expect(getRequest).toHaveBeenCalledWith("http://api.test/api/auth/me", {
      headers: { Authorization: "Bearer token-123" },
    });

    await act(async () => {
      pending.resolve(meResponse([{ id: "shop-a" }]));
    });

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/admin"));
    expect(screen.queryByLabelText("Họ và tên")).toBeNull();
    expect(post).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
    expect(localStorage.getItem("access_token")).toBe("token-123");
    expect(localStorage.getItem("tenant_id")).toBe("shop-a");
  });

  it("clears an invalid token on 401 and shows the registration form", async () => {
    localStorage.setItem("access_token", "expired-token");
    getRequest.mockRejectedValueOnce({ response: { status: 401 } });

    renderRegister();

    expect(await screen.findByLabelText("Họ và tên")).toBeTruthy();
    expect(localStorage.getItem("access_token")).toBeNull();
    expect(replace).not.toHaveBeenCalled();
  });

  it.each([
    ["network error", new Error("Network Error")],
    ["server error", { response: { status: 503 } }],
  ])("keeps the token and offers retry on %s", async (_label, failure) => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    localStorage.setItem("access_token", "token-123");
    getRequest
      .mockRejectedValueOnce(failure)
      .mockResolvedValueOnce(meResponse([{ id: "shop-a" }]));

    renderRegister();

    expect(
      await screen.findByText("Không thể kiểm tra phiên đăng nhập. Vui lòng thử lại."),
    ).toBeTruthy();
    expect(screen.queryByLabelText("Họ và tên")).toBeNull();
    expect(localStorage.getItem("access_token")).toBe("token-123");
    expect(replace).not.toHaveBeenCalled();
    expect(consoleSpy).toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/admin"));
    expect(getRequest).toHaveBeenCalledTimes(2);
    consoleSpy.mockRestore();
  });
});
