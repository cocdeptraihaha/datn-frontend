import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axios from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ResetPasswordForm from "@/features/auth/ResetPasswordForm";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  useSearchParams: () => new URLSearchParams("token=reset-token&email=owner%40example.test"),
}));
vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock("axios", () => ({ default: { post: vi.fn() } }));
vi.mock("@/lib/api", () => ({ getApiBaseUrl: () => "http://api.test/api" }));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

const postRequest = axios.post as unknown as ReturnType<typeof vi.fn>;

afterEach(cleanup);

describe("ResetPasswordForm", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("prefills token and email from the link and submits the new password", async () => {
    postRequest.mockResolvedValue({ data: {} });
    render(<ResetPasswordForm />);

    expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe(
      "owner@example.test",
    );
    fireEvent.change(screen.getByLabelText("Mật khẩu mới"), {
      target: { value: "12345678" },
    });
    fireEvent.change(screen.getByLabelText("Xác nhận mật khẩu"), {
      target: { value: "12345678" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Đặt lại mật khẩu" }));

    await waitFor(() =>
      expect(postRequest).toHaveBeenCalledWith("http://api.test/api/auth/password/reset", {
        token: "reset-token",
        email: "owner@example.test",
        password: "12345678",
        password_confirmation: "12345678",
      }),
    );
    await waitFor(() => expect(push).toHaveBeenCalledWith("/auth/login"), { timeout: 2000 });
  });

  it("shows a mismatch error without posting", async () => {
    render(<ResetPasswordForm />);

    fireEvent.change(screen.getByLabelText("Mật khẩu mới"), {
      target: { value: "12345678" },
    });
    fireEvent.change(screen.getByLabelText("Xác nhận mật khẩu"), {
      target: { value: "87654321" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Đặt lại mật khẩu" }));

    expect(await screen.findByText("Mật khẩu xác nhận không khớp")).toBeTruthy();
    expect(postRequest).not.toHaveBeenCalled();
  });
});
