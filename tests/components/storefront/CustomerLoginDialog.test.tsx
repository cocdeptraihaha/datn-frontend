import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CustomerLoginDialog } from "@/components/storefront/CustomerLoginDialog";

const { authMock, themeState } = vi.hoisted(() => ({
  authMock: {
    account: null,
    customer: null,
    loading: false,
    requestOtp: vi.fn(),
    verifyOtp: vi.fn(),
    logout: vi.fn(),
    refresh: vi.fn(),
  },
  themeState: {
    theme: null as null | {
      primary?: string;
      accent?: string;
      background?: string;
      surface?: string;
      foreground?: string;
    },
  },
}));

vi.mock("@/components/storefront/CustomerAuthProvider", () => ({
  useCustomerAuth: () => authMock,
}));

vi.mock("@/components/storefront/StorefrontThemeProvider", () => ({
  useStorefrontTheme: () => ({ theme: themeState.theme, banners: [] }),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

describe("CustomerLoginDialog", () => {
  beforeEach(() => {
    authMock.requestOtp.mockResolvedValue(undefined);
    authMock.verifyOtp.mockResolvedValue(undefined);
    themeState.theme = null;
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

  it("applies the tenant palette to the portalled dialog", () => {
    themeState.theme = {
      primary: "#0f766e",
      surface: "#fffdf8",
      foreground: "#111827",
    };

    render(<CustomerLoginDialog open onOpenChange={vi.fn()} />);

    const dialog = screen.getByRole("dialog");
    expect(dialog.style.getPropertyValue("--tenant-primary")).toBe("#0f766e");
    expect(dialog.style.getPropertyValue("--tenant-primary-foreground")).toBe("#ffffff");
    expect(dialog.style.getPropertyValue("--tenant-surface")).toBe("#fffdf8");
    expect(dialog.style.getPropertyValue("--tenant-foreground")).toBe("#111827");

    expect(screen.getByLabelText("Email").className).toContain("text-tenant-foreground");
    expect(screen.getByRole("button", { name: "Gửi mã đăng nhập" }).className).toContain(
      "bg-tenant-primary",
    );
  });

  it("renders the login step icon as a solid paired primary chip", () => {
    render(<CustomerLoginDialog open onOpenChange={vi.fn()} />);

    const heading = screen.getByRole("heading", { name: "Đăng nhập" });
    const chip = heading.previousElementSibling;
    expect(chip?.className).toContain("bg-tenant-primary");
    expect(chip?.className).toContain("text-tenant-primary-foreground");
    expect(chip?.className).not.toContain("sf-tint");
  });
});
