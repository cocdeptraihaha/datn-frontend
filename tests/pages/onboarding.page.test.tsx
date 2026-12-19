import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import OnboardingPage from "@/app/(app)/onboarding/page";

const { replace, authState } = vi.hoisted(() => ({
  replace: vi.fn(),
  authState: {
    envelope: undefined as unknown,
    status: "pending" as "pending" | "error" | "success",
    isError: false,
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
}));

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock("@/lib/auth-queries", () => ({
  useAuthMeQuery: () => ({
    data: authState.envelope,
    status: authState.status,
    isError: authState.isError,
  }),
}));

vi.mock("@/components/admin/FirstStoreWelcome", () => ({
  default: () => <div data-testid="first-store-welcome">welcome</div>,
}));

afterEach(cleanup);

describe("OnboardingPage guard", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    authState.envelope = undefined;
    authState.status = "pending";
    authState.isError = false;
  });

  it("shows a status message while the session is loading", () => {
    render(<OnboardingPage />);
    expect(screen.getByRole("status").textContent).toContain("Đang kiểm tra tài khoản");
  });

  it("sends platform accounts and multi-shop merchants to their next destination", () => {
    authState.status = "success";
    authState.envelope = { data: { is_super_admin: true, tenants: [] } };
    const { unmount } = render(<OnboardingPage />);
    expect(replace).toHaveBeenCalledWith("/auth/login");
    unmount();

    replace.mockClear();
    authState.envelope = { data: { tenants: [{ id: "a" }, { id: "b" }] } };
    render(<OnboardingPage />);
    expect(replace).toHaveBeenCalledWith("/admin/select-store");
  });

  it("sends a single-shop merchant to admin and shows the welcome for a new account", () => {
    authState.status = "success";
    authState.envelope = { data: { tenants: [{ id: "a" }] } };
    const { unmount } = render(<OnboardingPage />);
    expect(replace).toHaveBeenCalledWith("/admin");
    unmount();

    replace.mockClear();
    authState.envelope = { data: { tenants: [] } };
    render(<OnboardingPage />);
    expect(screen.getByTestId("first-store-welcome")).toBeTruthy();
    expect(replace).not.toHaveBeenCalled();
  });

  it("fails closed when the account payload or tenant list is invalid", () => {
    authState.status = "success";
    authState.envelope = { data: { is_super_admin: false } };
    render(<OnboardingPage />);
    expect(screen.getByText("Không thể xác minh tài khoản")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Đổi tài khoản" }).getAttribute("href")).toBe(
      "/auth/login?switch=1",
    );
  });

  it("fails closed without redirect on query errors or malformed tenants", () => {
    authState.status = "error";
    authState.isError = true;
    const errored = render(<OnboardingPage />);
    expect(screen.getByText("Không thể xác minh tài khoản")).toBeTruthy();
    expect(replace).not.toHaveBeenCalled();
    errored.unmount();

    authState.status = "success";
    authState.isError = false;
    authState.envelope = { data: { is_super_admin: false, tenants: "invalid" } };
    render(<OnboardingPage />);
    expect(screen.getByText("Không thể xác minh tài khoản")).toBeTruthy();
    expect(replace).not.toHaveBeenCalled();
  });

  it("redirects platform accounts without tenants and shows the redirecting status", () => {
    authState.status = "success";
    authState.envelope = { data: { is_super_admin: true } };
    render(<OnboardingPage />);
    expect(replace).toHaveBeenCalledWith("/auth/login");
    expect(screen.getByRole("status").textContent).toContain("Đang chuyển hướng");
  });
});
