import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axios from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AcceptInvitationForm from "@/features/auth/AcceptInvitationForm";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("token=invite-token&email=staff%40example.test"),
}));
vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock("axios", () => ({ default: { post: vi.fn() } }));
vi.mock("@/lib/api", () => ({
  getApiBaseUrl: () => "http://api.test/api",
  getRootDomain: () => "localhost",
  TENANT_ID_KEY: "tenant_id",
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

const postRequest = axios.post as unknown as ReturnType<typeof vi.fn>;
const originalLocation = window.location;
const locationReplace = vi.fn();

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  Object.defineProperty(window, "location", {
    configurable: true,
    value: originalLocation,
  });
});

describe("AcceptInvitationForm", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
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

  it("accepts the invitation and stores the resulting staff session", async () => {
    postRequest.mockResolvedValue({
      data: { data: { tenant: "shop-a" }, meta: { token: "staff-token" } },
    });
    render(<AcceptInvitationForm />);

    expect((screen.getByLabelText("Email được mời") as HTMLInputElement).value).toBe(
      "staff@example.test",
    );
    fireEvent.change(screen.getByLabelText("Mật khẩu"), {
      target: { value: "12345678" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Chấp nhận lời mời" }));

    await waitFor(() =>
      expect(postRequest).toHaveBeenCalledWith(
        "http://api.test/api/auth/staff-invitations/accept",
        {
          token: "invite-token",
          email: "staff@example.test",
          password: "12345678",
          password_confirmation: "",
        },
      ),
    );
    await waitFor(() => expect(localStorage.getItem("access_token")).toBe("staff-token"));
    expect(localStorage.getItem("tenant_id")).toBe("shop-a");
    await waitFor(() => expect(locationReplace).toHaveBeenCalledWith("http://localhost/admin"), {
      timeout: 2000,
    });
  });

  it("maps an invalid invite error onto the email field", async () => {
    postRequest.mockRejectedValue({
      response: {
        status: 422,
        data: { message: "Lỗi", errors: { email: ["Email không khớp với lời mời."] } },
      },
    });
    render(<AcceptInvitationForm />);

    fireEvent.change(screen.getByLabelText("Mật khẩu"), {
      target: { value: "12345678" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Chấp nhận lời mời" }));

    expect(await screen.findByText("Email không khớp với lời mời.")).toBeTruthy();
  });
});
