import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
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

describe("login destination", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    platformHostState.current = false;
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        ...originalLocation,
        protocol: "http:",
        port: "",
        hostname: "localhost",
        replace: locationReplace,
      },
    });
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
