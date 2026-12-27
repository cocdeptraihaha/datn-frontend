import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SettingsEditor from "@/features/superadmin/settings/SettingsEditor";
import type { SettingsPayload } from "@/features/superadmin/settings/types";
import api from "@/lib/api";

vi.mock("@/lib/api", () => ({ default: { put: vi.fn() } }));
vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));

const put = vi.mocked(api.put);
const makeData = (email = "old@example.com", enabled = false, message = "Bảo trì lúc 15h"): SettingsPayload => ({
  settings: {
    "platform.support_email": { value: email },
    "platform.maintenance": { value: { enabled, message, scopes: ["storefront"] } },
  },
});
const email = () => screen.getByLabelText("Email hỗ trợ") as HTMLInputElement;
const message = () => screen.getByLabelText("Thông báo cho người dùng") as HTMLTextAreaElement;
const toggle = () => screen.getByLabelText("Bật chế độ bảo trì") as HTMLInputElement;
const saveEmail = () => screen.getByRole("button", { name: "Lưu email hỗ trợ" });
const saveMaintenance = () => screen.getByRole("button", { name: "Lưu bảo trì" });

beforeEach(() => { put.mockReset().mockResolvedValue({}); });
afterEach(cleanup);

describe("Platform settings", () => {
  it("saves only the email and preserves even an invalid maintenance draft across refresh", async () => {
    const onSaved = vi.fn();
    const { rerender } = render(<SettingsEditor initial={makeData()} canManage onSaved={onSaved} />);
    fireEvent.click(toggle());
    fireEvent.change(message(), { target: { value: "" } });
    fireEvent.change(email(), { target: { value: "new@example.com" } });
    fireEvent.click(saveEmail());
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(put.mock.calls).toEqual([["/superadmin/settings", { settings: { "platform.support_email": "new@example.com" } }]]);
    rerender(<SettingsEditor initial={makeData("new@example.com")} canManage onSaved={onSaved} />);
    expect(toggle().checked).toBe(true);
    expect(message().value).toBe("");
    fireEvent.click(saveMaintenance());
    expect(screen.getByText("Nhập thông báo hiển thị khi bảo trì.")).toBeTruthy();
    expect(put).toHaveBeenCalledTimes(1);
  });

  it("saves maintenance without submitting an unsaved email or an internal reason", async () => {
    const onSaved = vi.fn();
    const { rerender } = render(<SettingsEditor initial={makeData()} canManage onSaved={onSaved} />);
    fireEvent.change(email(), { target: { value: "not-an-email" } });
    fireEvent.click(toggle());
    fireEvent.change(message(), { target: { value: "Hẹn gặp lại lúc 16h." } });
    fireEvent.click(saveMaintenance());
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(put.mock.calls).toEqual([["/superadmin/settings", { settings: {
      "platform.maintenance": { enabled: true, message: "Hẹn gặp lại lúc 16h.", scopes: ["storefront"] },
    } }]]);
    rerender(<SettingsEditor initial={makeData("old@example.com", true, "Hẹn gặp lại lúc 16h.")} canManage onSaved={onSaved} />);
    expect(email().value).toBe("not-an-email");
    fireEvent.click(saveEmail());
    expect(screen.getByText("Nhập địa chỉ email hợp lệ.")).toBeTruthy();
    expect(put).toHaveBeenCalledTimes(1);
  });

  it("requires a scope to enable maintenance and keeps read-only controls disabled", () => {
    const props = { initial: makeData(), canManage: true, onSaved: vi.fn() };
    const { rerender } = render(<SettingsEditor {...props} />);
    fireEvent.click(toggle());
    fireEvent.click(screen.getByLabelText("Cửa hàng trực tuyến"));
    fireEvent.click(saveMaintenance());
    expect(screen.getByText("Chọn ít nhất một khu vực bảo trì.")).toBeTruthy();
    expect(put).not.toHaveBeenCalled();
    rerender(<SettingsEditor {...props} canManage={false} />);
    expect(email().disabled).toBe(true);
    expect(toggle().disabled).toBe(true);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
