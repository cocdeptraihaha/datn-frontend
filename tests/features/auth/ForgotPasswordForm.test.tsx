import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axios from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ForgotPasswordForm from "@/features/auth/ForgotPasswordForm";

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

describe("ForgotPasswordForm", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("posts the trimmed email to the forgot-password endpoint", async () => {
    postRequest.mockResolvedValue({ data: {} });
    render(<ForgotPasswordForm />);

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "  owner@example.test  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Gửi liên kết" }));

    await waitFor(() =>
      expect(postRequest).toHaveBeenCalledWith("http://api.test/api/auth/password/forgot", {
        email: "owner@example.test",
      }),
    );
  });

  it("maps a server email error onto the field", async () => {
    postRequest.mockRejectedValue({
      response: {
        status: 422,
        data: { message: "Lỗi", errors: { email: ["Email không hợp lệ."] } },
      },
    });
    render(<ForgotPasswordForm />);

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "owner@example.test" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Gửi liên kết" }));

    expect(await screen.findByText("Email không hợp lệ.")).toBeTruthy();
  });
});
