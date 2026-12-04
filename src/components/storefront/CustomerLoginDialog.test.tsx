import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CustomerLoginDialog } from "./CustomerLoginDialog";

const { authMock } = vi.hoisted(() => ({
  authMock: {
    account: null,
    customer: null,
    loading: false,
    requestOtp: vi.fn(),
    verifyOtp: vi.fn(),
    logout: vi.fn(),
    refresh: vi.fn(),
  },
}));

vi.mock("./CustomerAuthProvider", () => ({
  useCustomerAuth: () => authMock,
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

describe("CustomerLoginDialog", () => {
  beforeEach(() => {
    authMock.requestOtp.mockResolvedValue(undefined);
    authMock.verifyOtp.mockResolvedValue(undefined);
  });

  afterEach(() => {
    cleanup();
  });

  it("shows a field error for an invalid email", async () => {
    render(<CustomerLoginDialog open onOpenChange={vi.fn()} />);

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "khong-phai-email" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Gửi mã đăng nhập" }));

    expect(await screen.findByText("Email không đúng định dạng.")).toBeTruthy();
    expect(authMock.requestOtp).not.toHaveBeenCalled();
  });

  it("requests a code then verifies it", async () => {
    const onOpenChange = vi.fn();
    render(<CustomerLoginDialog open onOpenChange={onOpenChange} />);

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "buyer@example.test" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Gửi mã đăng nhập" }));

    await waitFor(() =>
      expect(authMock.requestOtp).toHaveBeenCalledWith("buyer@example.test"),
    );

    fireEvent.change(await screen.findByLabelText("Mã đăng nhập"), {
      target: { value: "123456" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Đăng nhập" }));

    await waitFor(() =>
      expect(authMock.verifyOtp).toHaveBeenCalledWith("buyer@example.test", "123456"),
    );
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it("shows the backend error under the code field", async () => {
    authMock.verifyOtp.mockRejectedValue({
      response: {
        status: 422,
        data: { message: "Mã đăng nhập không chính xác." },
      },
    });

    render(<CustomerLoginDialog open onOpenChange={vi.fn()} />);

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "buyer@example.test" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Gửi mã đăng nhập" }));

    fireEvent.change(await screen.findByLabelText("Mã đăng nhập"), {
      target: { value: "000000" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Đăng nhập" }));

    expect(await screen.findByText("Mã đăng nhập không chính xác.")).toBeTruthy();
  });
});
