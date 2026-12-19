import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper, createSuperAdminAccess } from "../../support/test-utils";
import { SuperAdminAccessProvider } from "@/components/superadmin/SuperAdminAccess";
import SuperadminAppsPage from "@/app/(app)/superadmin/apps/page";

vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

const initialApp = {
  id: 1,
  name: "Ecom Plugin",
  client_id: "client_abc",
  scopes: "orders.read",
  redirect_uri: "https://app.example.com/callback",
  is_active: true,
  installations_count: 3,
};

const superAdminAccess = () =>
  createSuperAdminAccess({
    role: "super_admin",
    roleLabel: "Quản trị viên tối cao",
    permissions: ["*"],
    user: {
      id: 1,
      name: "Test Admin",
      email: "admin@example.com",
      is_super_admin: true,
      is_platform_user: true,
    },
  });

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const renderPage = (access = superAdminAccess()) =>
  render(
    <SuperAdminAccessProvider initialAccess={access}>
      <SuperadminAppsPage />
    </SuperAdminAccessProvider>,
    { wrapper: QueryWrapper },
  );

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(api.get).mockImplementation((url: string) => {
    if (url === "/superadmin/apps") {
      return Promise.resolve({ data: { data: [initialApp] } });
    }
    if (url === "/superadmin/apps/1") {
      return Promise.resolve({ data: { data: initialApp } });
    }
    return Promise.reject(new Error(`Unexpected GET ${url}`));
  });
});

describe("superadmin apps page", () => {
  it("renders the list fields and never exposes client_secret", async () => {
    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url === "/superadmin/apps") {
        return Promise.resolve({
          data: { data: [{ ...initialApp, client_secret: "must-not-render" }] },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    renderPage();

    expect(await screen.findByText("Ecom Plugin")).toBeTruthy();
    expect(screen.getByText("client_id: client_abc")).toBeTruthy();
    expect(screen.getByText("orders.read")).toBeTruthy();
    expect(screen.getByText("https://app.example.com/callback")).toBeTruthy();
    expect(screen.getByText("Đang bật")).toBeTruthy();
    expect(screen.getByText("3")).toBeTruthy();
    expect(screen.queryByText(/must-not-render/)).toBeNull();
    expect(screen.getByRole("button", { name: /Tạo ứng dụng/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Sửa$/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Xóa$/ })).toBeTruthy();
  });

  it("denies access to non super_admin roles even when permissions are present", async () => {
    renderPage(createSuperAdminAccess({ role: "platform_admin" }));

    expect(await screen.findByText(/chỉ dành cho Super Admin/)).toBeTruthy();
    expect(api.get).not.toHaveBeenCalled();
  });

  it("sends search and page params to GET /superadmin/apps", async () => {
    renderPage();
    await screen.findByText("Ecom Plugin");

    fireEvent.change(screen.getByLabelText("Tìm ứng dụng"), {
      target: { value: "ecom" },
    });

    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith("/superadmin/apps", {
        params: { page: 1, search: "ecom" },
      }),
    );
  });

  it("validates create fields and posts the create payload with client_secret", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { data: { ...initialApp, id: 2 } } });

    renderPage();
    await screen.findByText("Ecom Plugin");

    fireEvent.click(screen.getByRole("button", { name: /Tạo ứng dụng/ }));
    const dialog = await screen.findByRole("dialog");

    fireEvent.click(within(dialog).getByRole("button", { name: "Tạo ứng dụng" }));

    expect(await screen.findByText("Vui lòng nhập tên ứng dụng.")).toBeTruthy();
    expect(screen.getByText("Vui lòng nhập client_id.")).toBeTruthy();
    expect(screen.getByText("Vui lòng nhập client_secret.")).toBeTruthy();
    expect(screen.getByText("Vui lòng nhập redirect_uri.")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText("Tên ứng dụng *"), {
      target: { value: "Shipping App" },
    });
    fireEvent.change(within(dialog).getByLabelText("client_id *"), {
      target: { value: "ship_client" },
    });
    fireEvent.change(within(dialog).getByLabelText("client_secret *"), {
      target: { value: "s3cret-value" },
    });
    fireEvent.change(within(dialog).getByLabelText("redirect_uri *"), {
      target: { value: "https://ship.example.com/cb" },
    });
    fireEvent.change(within(dialog).getByLabelText("Scopes (không bắt buộc)"), {
      target: { value: "orders.write" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Tạo ứng dụng" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith("/superadmin/apps", {
      name: "Shipping App",
      client_id: "ship_client",
      client_secret: "s3cret-value",
      scopes: "orders.write",
      redirect_uri: "https://ship.example.com/cb",
      is_active: true,
    });
  });

  it("loads app detail on edit and omits client_secret when left blank", async () => {
    vi.mocked(api.put).mockResolvedValue({ data: { data: initialApp } });

    renderPage();
    await screen.findByText("Ecom Plugin");

    fireEvent.click(screen.getByRole("button", { name: /^Sửa$/ }));
    const dialog = await screen.findByRole("dialog");
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith("/superadmin/apps/1"),
    );
    await waitFor(() =>
      expect(screen.queryByText("Đang tải thông tin ứng dụng…")).toBeNull(),
    );

    expect((within(dialog).getByLabelText("Tên ứng dụng *") as HTMLInputElement).value).toBe(
      "Ecom Plugin",
    );
    expect((within(dialog).getByLabelText("client_secret mới (không bắt buộc)") as HTMLInputElement).value).toBe(
      "",
    );

    fireEvent.change(within(dialog).getByLabelText("Tên ứng dụng *"), {
      target: { value: "Ecom Plugin v2" },
    });
    fireEvent.change(within(dialog).getByLabelText("Scopes (không bắt buộc)"), {
      target: { value: "" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Lưu thay đổi" }));

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    const [url, payload] = vi.mocked(api.put).mock.calls[0] as [string, Record<string, unknown>];
    expect(url).toBe("/superadmin/apps/1");
    expect(payload).toEqual({
      name: "Ecom Plugin v2",
      client_id: "client_abc",
      scopes: null,
      redirect_uri: "https://app.example.com/callback",
      is_active: true,
    });
    expect(payload).not.toHaveProperty("client_secret");
  });

  it("keeps the app and shows the 409 conflict message when deleting an installed app", async () => {
    vi.mocked(api.delete).mockRejectedValue({
      response: {
        status: 409,
        data: { message: "Không thể xoá: đang có 3 lượt cài đặt." },
      },
    });

    renderPage();
    await screen.findByText("Ecom Plugin");

    fireEvent.click(screen.getByRole("button", { name: /^Xóa$/ }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Xóa ứng dụng" }));

    await waitFor(() =>
      expect(api.delete).toHaveBeenCalledWith("/superadmin/apps/1"),
    );
    expect(await screen.findByText("Không thể xoá: đang có 3 lượt cài đặt.")).toBeTruthy();
    expect(screen.getByRole("dialog")).toBeTruthy();
  });
});
