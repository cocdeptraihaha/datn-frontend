import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SettingsEditor from "@/features/superadmin/settings/SettingsEditor";
import RestoreSettingsDialog from "@/features/superadmin/settings/RestoreSettingsDialog";
import type { SettingsPayload } from "@/features/superadmin/settings/types";
import api from "@/lib/api";

vi.mock("@/lib/api", () => ({ default: { put: vi.fn(), post: vi.fn() } }));
vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));

const put = vi.mocked(api.put);
const post = vi.mocked(api.post);
const makeData = (email = "old@example.com", enabled = false, scopes = ["storefront"]): SettingsPayload => ({
  settings: {
    "platform.support_email": { value: email },
    "platform.maintenance": { value: { enabled, message: "Bảo trì lúc 15h", scopes } },
  },
});
const email = () => screen.getByLabelText("Email hỗ trợ") as HTMLInputElement;
const message = () => screen.getByLabelText("Thông báo cho người dùng") as HTMLTextAreaElement;
const toggle = () => screen.getByRole("switch", { name: "Chế độ bảo trì" }) as HTMLButtonElement;
const scope = (name: string) => screen.getByRole("checkbox", { name }) as HTMLInputElement;
const saveEmail = () => screen.getByRole("button", { name: "Lưu email hỗ trợ" });
const input = () => screen.getByLabelText("Mật khẩu quản trị hiện tại") as HTMLInputElement;
const dialogButton = (name: string) => within(screen.getByRole("dialog")).getByRole("button", { name });
const typeFixture = () => fireEvent.change(input(), { target: { value: "test-only" } });
const setup = (initial = makeData(), canManage = true) => {
  const onSaved = vi.fn();
  const rendered = render(<SettingsEditor initial={initial} canManage={canManage} onSaved={onSaved} />);
  return { ...rendered, onSaved };
};
beforeEach(() => { put.mockReset().mockResolvedValue({}); post.mockReset().mockResolvedValue({}); });
afterEach(cleanup);

describe("Platform settings", () => {
  it("saves only the email and preserves an unsaved maintenance draft across a refresh", async () => {
    const { onSaved, rerender } = setup();
    fireEvent.change(message(), { target: { value: "" } });
    fireEvent.change(email(), { target: { value: "new@example.com" } });
    fireEvent.click(saveEmail());
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(put.mock.calls).toEqual([["/superadmin/settings", { settings: { "platform.support_email": "new@example.com" } }]]);
    rerender(<SettingsEditor initial={makeData("new@example.com")} canManage onSaved={onSaved} />);
    expect(message().value).toBe("");
    fireEvent.click(toggle());
    expect(screen.getByText("Nhập thông báo hiển thị khi bảo trì.")).toBeTruthy();
    expect(put).toHaveBeenCalledTimes(1);
  });

  it("never saves a scope edit alone and sends only the confirmed ON command, not a draft email", async () => {
    const { onSaved } = setup();
    fireEvent.change(email(), { target: { value: "not-an-email" } });
    fireEvent.click(scope("Cửa hàng trực tuyến"));
    fireEvent.click(toggle());
    expect(screen.getByText("Chọn ít nhất một khu vực bảo trì.")).toBeTruthy();
    fireEvent.click(scope("Trang quản trị cửa hàng"));
    fireEvent.click(toggle());
    expect(toggle().getAttribute("aria-checked")).toBe("false");
    expect(put).not.toHaveBeenCalled();
    expect(within(screen.getByRole("dialog")).getByText("Phạm vi: Trang quản trị cửa hàng.")).toBeTruthy();
    typeFixture();
    fireEvent.click(dialogButton("Bật bảo trì"));
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(put.mock.calls).toEqual([["/superadmin/settings", {
      settings: { "platform.maintenance": { enabled: true, message: "Bảo trì lúc 15h", scopes: ["merchant_admin"] } },
      current_password: "test-only",
    }]]);
    expect(toggle().getAttribute("aria-checked")).toBe("true");
    expect(email().value).toBe("not-an-email");
    expect(screen.queryByRole("button", { name: "Lưu bảo trì" })).toBeNull();
  });

  it("locks the active admin scope and sends a global OFF command with no scopes", async () => {
    const { onSaved } = setup(makeData(undefined, true, ["merchant_admin"]));
    expect(scope("Cửa hàng trực tuyến").disabled).toBe(true);
    expect(scope("Trang quản trị cửa hàng").checked).toBe(true);
    expect(message().disabled).toBe(true);
    fireEvent.click(toggle());
    expect(screen.getByText("Tắt bảo trì cho tất cả khu vực đang áp dụng.")).toBeTruthy();
    fireEvent.click(dialogButton("Tắt bảo trì"));
    expect(put).not.toHaveBeenCalled();
    typeFixture();
    fireEvent.click(dialogButton("Tắt bảo trì"));
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(put.mock.calls).toEqual([["/superadmin/settings", {
      settings: { "platform.maintenance": { enabled: false } }, current_password: "test-only",
    }]]);
    expect(toggle().getAttribute("aria-checked")).toBe("false");
  });

  it("retains actual status on failed authentication, clears the password and cancels without retry", async () => {
    const { onSaved } = setup(makeData(undefined, true));
    put.mockRejectedValueOnce({ response: { status: 422, data: { errors: { current_password: ["invalid"] } } } });
    fireEvent.click(toggle());
    typeFixture();
    fireEvent.click(dialogButton("Tắt bảo trì"));
    expect(await screen.findByText("Không thể xác nhận mật khẩu.")).toBeTruthy();
    expect(input().value).toBe("");
    expect(toggle().getAttribute("aria-checked")).toBe("true");
    fireEvent.click(dialogButton("Hủy"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onSaved).not.toHaveBeenCalled();
    expect(put).toHaveBeenCalledTimes(1);
  });

  it("keeps controls read-only without settings.manage", () => {
    setup(makeData(), false);
    expect(email().disabled).toBe(true);
    expect(toggle().disabled).toBe(true);
    expect(scope("Trang quản trị cửa hàng").disabled).toBe(true);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("also confirms the current password before restoring maintenance from history", async () => {
    const done = vi.fn();
    render(<RestoreSettingsDialog entry={{ id: 42, key: "platform.maintenance", old_value: { enabled: false } }} onClose={vi.fn()} onDone={done} />);
    fireEvent.click(dialogButton("Khôi phục"));
    expect(post).not.toHaveBeenCalled();
    typeFixture();
    fireEvent.click(dialogButton("Khôi phục"));
    await waitFor(() => expect(done).toHaveBeenCalledTimes(1));
    expect(post.mock.calls).toEqual([["/superadmin/settings/history/42/restore", { current_password: "test-only" }]]);
  });

  it("does not ask for a password to restore the independent support email", async () => {
    const done = vi.fn();
    render(<RestoreSettingsDialog entry={{ id: 5, key: "platform.support_email" }} onClose={vi.fn()} onDone={done} />);
    expect(screen.queryByLabelText("Mật khẩu quản trị hiện tại")).toBeNull();
    fireEvent.click(dialogButton("Khôi phục"));
    await waitFor(() => expect(done).toHaveBeenCalledTimes(1));
    expect(post.mock.calls).toEqual([["/superadmin/settings/history/5/restore"]]);
  });
});
