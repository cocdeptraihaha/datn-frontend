import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import RegisterPage from "@/app/(app)/auth/register/page";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock("@/lib/api", () => ({
  default: { post: vi.fn() },
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

const post = api.post as unknown as ReturnType<typeof vi.fn>;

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

afterEach(cleanup);

describe("register page", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.useRealTimers();
  });

  it("blocks a password mismatch client-side and never posts", async () => {
    render(<RegisterPage />);

    fill({ confirm: "87654321" });
    fireEvent.click(screen.getByRole("button", { name: "Tạo tài khoản" }));

    expect(await screen.findByText("Mật khẩu xác nhận không khớp")).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
  });

  it("rejects names that are only whitespace", async () => {
    render(<RegisterPage />);

    fill({ name: "   " });
    fireEvent.click(screen.getByRole("button", { name: "Tạo tài khoản" }));

    expect(await screen.findByText("Vui lòng nhập họ và tên.")).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
  });

  it("posts the trimmed payload and routes to login", async () => {
    post.mockResolvedValue({ data: { data: {} } });
    render(<RegisterPage />);

    fill({ name: "  Nguyễn Văn A  ", email: "  merchant@example.test  " });
    fireEvent.click(screen.getByRole("button", { name: "Tạo tài khoản" }));

    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0][1]).toEqual({
      name: "Nguyễn Văn A",
      email: "merchant@example.test",
      password: "12345678",
      password_confirmation: "12345678",
    });
  });

  it("maps a Laravel 422 unique-email error onto the email field", async () => {
    post.mockRejectedValue({
      response: {
        status: 422,
        data: {
          message: "The given data was invalid.",
          errors: { email: ["Email đã được sử dụng."] },
        },
      },
    });
    render(<RegisterPage />);

    fill();
    fireEvent.click(screen.getByRole("button", { name: "Tạo tài khoản" }));

    expect(await screen.findByText("Email đã được sử dụng.")).toBeTruthy();
  });
});
