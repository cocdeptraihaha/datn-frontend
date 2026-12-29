// @vitest-environment-options {"url":"https://demo.tenantify.test/refund/recipient"}
import { StrictMode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import RefundRecipientPage from "@/features/storefront/refunds/RefundRecipientPage";

const host = "demo.tenantify.test";
const token = "a".repeat(64);
const endpoint = "https://api.tenantify.test/api/refund-recipient-links";
const context = { store_name: "Demo", order_number: "ORD-001", amount_dong: 45000 };
const response = (status: number, data: unknown = undefined) =>
  new Response(JSON.stringify(data ?? {}), { status, headers: { "Content-Type": "application/json" } });
const fetchMock = vi.fn<typeof fetch>();
const open = (hash = "#token=" + token) => {
  window.history.replaceState(null, "", "/refund/recipient" + hash);
  return render(<RefundRecipientPage shopHost={host} />);
};
const fillForm = async () => {
  const form = await screen.findByRole("form");
  fireEvent.change(screen.getByLabelText("Tên ngân hàng"), { target: { value: " Demo Bank " } });
  fireEvent.change(screen.getByLabelText("Số tài khoản"), { target: { value: "00001234" } });
  fireEvent.change(screen.getByLabelText("Tên chủ tài khoản"), { target: { value: " DEMO BUYER " } });
  return form;
};

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://api.tenantify.test/api");
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("public refund recipient form", () => {
  it("verifies and submits with the tenant host only; removes fragment immediately; no credentials or saved data", async () => {
    fetchMock.mockResolvedValueOnce(response(200, { data: context }));
    fetchMock.mockResolvedValueOnce(response(200, { data: { submitted: true } }));
    localStorage.setItem("access_token", "fixture-admin-token");
    open();
    expect(window.location.hash).toBe("");
    expect(await screen.findByText("ORD-001")).toBeTruthy();
    expect(screen.getByText("Demo")).toBeTruthy();
    expect(fetchMock).toHaveBeenNthCalledWith(1, endpoint + "/inspect", expect.objectContaining({
      method: "POST", credentials: "omit", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer",
      headers: { Accept: "application/json", "Content-Type": "application/json", "X-Tenant-Host": host },
      body: JSON.stringify({ token }),
    }));
    const form = await fillForm();
    fireEvent.submit(form);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(await screen.findByText("Đã gửi thông tin nhận hoàn tiền.")).toBeTruthy();
    expect(screen.queryByRole("form")).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenNthCalledWith(2, endpoint + "/submit", expect.objectContaining({
      credentials: "omit",
      headers: { Accept: "application/json", "Content-Type": "application/json", "X-Tenant-Host": host },
      body: JSON.stringify({ token, bank_name: "Demo Bank", bank_account_number: "00001234", bank_account_holder: "DEMO BUYER", confirmed: true }),
    }));
    expect(localStorage.length).toBe(1);
    expect(localStorage.getItem("access_token")).toBe("fixture-admin-token");
    expect(document.body.textContent).not.toMatch(/00001234|DEMO BUYER/);
  });

  it.each(["", "#token=invalid", "#token=" + token + "&token=" + token])("does not inspect missing or malformed fragments (%s)", async hash => {
    open(hash);
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(window.location.hash).toBe("");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not use a path-provided tenant different from the actual hostname", async () => {
    window.history.replaceState(null, "", "/refund/recipient#token=" + token);
    render(<RefundRecipientPage shopHost="other.tenantify.test" />);
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByRole("form")).toBeNull();
  });

  it.each([401, 403, 404, 409, 410])("does not display invalid/used/wrong-scope response bodies (%s)", async status => {
    fetchMock.mockResolvedValueOnce(response(status, { message: "mock private value" }));
    open();
    expect((await screen.findByRole("alert")).textContent).toMatch(/không còn hợp lệ/);
    expect(screen.queryByRole("form")).toBeNull();
    expect(document.body.textContent).not.toContain("mock private value");
  });

  it("handles a temporary inspection failure without persisting the token", async () => {
    fetchMock.mockResolvedValueOnce(response(503)).mockResolvedValueOnce(response(200, { data: context }));
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Thử lại" }));
    expect(await screen.findByRole("form")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(localStorage.length).toBe(0);
    expect(window.location.hash).toBe("");
  });

  it("does not reveal server errors or keep bank inputs after the link becomes invalid", async () => {
    fetchMock.mockResolvedValueOnce(response(200, { data: context }));
    fetchMock.mockResolvedValueOnce(response(404, { message: "mock private value" }));
    open();
    const form = await fillForm();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.submit(form);
    await waitFor(() => expect(screen.queryByRole("form")).toBeNull());
    expect((await screen.findByRole("alert")).textContent).toMatch(/không còn hợp lệ/);
    expect(document.body.textContent).not.toContain("mock private value");
  });

  it("retains the token only in memory across StrictMode's effect cycle", async () => {
    window.history.replaceState(null, "", "/refund/recipient#token=" + token);
    fetchMock.mockImplementation(() => Promise.resolve(response(200, { data: context })));
    render(<StrictMode><RefundRecipientPage shopHost={host} /></StrictMode>);
    expect(await screen.findByRole("form")).toBeTruthy();
    expect(window.location.hash).toBe("");
    expect(localStorage.length).toBe(0);
  });
  it("clears token and form values before back-forward cache restoration", async () => {
    fetchMock.mockResolvedValueOnce(response(200, { data: context }));
    open();
    await fillForm();
    fireEvent(window, new Event("pagehide"));
    expect((screen.getByLabelText("Số tài khoản") as HTMLInputElement).value).toBe("");
    const restored = new Event("pageshow");
    Object.defineProperty(restored, "persisted", { value: true });
    fireEvent(window, restored);
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.queryByRole("form")).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

});
