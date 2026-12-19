import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import UserAccountModal from "@/components/superadmin/UserAccountModal";

vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("UserAccountModal", () => {
  it("creates a user: validates confirmation and posts the exact create payload", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { data: { id: 9 } } });
    const onClose = vi.fn();
    const onSaved = vi.fn();

    render(<UserAccountModal mode="create" onClose={onClose} onSaved={onSaved} />);

    fireEvent.click(screen.getByRole("button", { name: "Tạo tài khoản" }));
    expect(await screen.findByText("Vui lòng nhập họ tên.")).toBeTruthy();
    expect(screen.getByText("Vui lòng nhập email.")).toBeTruthy();
    expect(screen.getByText("Vui lòng nhập mật khẩu.")).toBeTruthy();
    expect(screen.getByText("Vui lòng xác nhận mật khẩu.")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Họ tên *"), { target: { value: "Nguyễn Lan" } });
    fireEvent.change(screen.getByLabelText("Email *"), { target: { value: "lan@example.com" } });
    fireEvent.change(screen.getByLabelText("Mật khẩu *"), { target: { value: "secret123" } });
    fireEvent.change(screen.getByLabelText("Xác nhận mật khẩu *"), {
      target: { value: "secret124" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Tạo tài khoản" }));
    expect(await screen.findByText("Mật khẩu xác nhận không khớp.")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Xác nhận mật khẩu *"), {
      target: { value: "secret123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Tạo tài khoản" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith("/superadmin/users", {
      name: "Nguyễn Lan",
      email: "lan@example.com",
      password: "secret123",
      password_confirmation: "secret123",
    });
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("edits a user and omits password fields when the password is left blank", async () => {
    vi.mocked(api.put).mockResolvedValue({ data: { data: { id: 5 } } });
    const onClose = vi.fn();
    const onSaved = vi.fn();

    render(
      <UserAccountModal
        mode="edit"
        user={{ id: 5, name: "Trần Lan", email: "lan@example.com" }}
        onClose={onClose}
        onSaved={onSaved}
      />,
    );

    expect((screen.getByLabelText("Họ tên *") as HTMLInputElement).value).toBe("Trần Lan");
    expect((screen.getByLabelText("Email *") as HTMLInputElement).value).toBe("lan@example.com");

    fireEvent.change(screen.getByLabelText("Họ tên *"), { target: { value: "Trần Lan Mới" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    const [url, payload] = vi.mocked(api.put).mock.calls[0] as [string, Record<string, unknown>];
    expect(url).toBe("/superadmin/users/5");
    expect(payload).toEqual({ name: "Trần Lan Mới", email: "lan@example.com" });
    expect(payload).not.toHaveProperty("password");
    expect(payload).not.toHaveProperty("password_confirmation");
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("edits a user with a new password and keeps values on 422 errors", async () => {
    vi.mocked(api.put).mockRejectedValue({
      response: {
        status: 422,
        data: {
          message: "The email has already been taken.",
          errors: { email: ["Email đã tồn tại."] },
        },
      },
    });

    render(
      <UserAccountModal
        mode="edit"
        user={{ id: 5, name: "Trần Lan", email: "lan@example.com" }}
        onClose={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText("Email *"), {
      target: { value: "taken@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Mật khẩu mới (không bắt buộc)"), {
      target: { value: "newsecret1" },
    });
    fireEvent.change(screen.getByLabelText("Xác nhận mật khẩu mới"), {
      target: { value: "newsecret1" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(api.put).toHaveBeenCalledWith("/superadmin/users/5", {
      name: "Trần Lan",
      email: "taken@example.com",
      password: "newsecret1",
      password_confirmation: "newsecret1",
    });
    expect(await screen.findByText("Email đã tồn tại.")).toBeTruthy();
    expect((screen.getByLabelText("Email *") as HTMLInputElement).value).toBe("taken@example.com");
    expect(screen.getByRole("dialog")).toBeTruthy();
  });
});
