import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CancellationRefundPanel from "@/features/storefront/account/CancellationRefundPanel";
import customerApi from "@/lib/customerApi";
import { createTestQueryClient } from "../../support/test-utils";

const identity = vi.hoisted(() => ({ customer: { id: 9 } as { id: number } | null, account: { id: 1 } }));
vi.mock("@/components/storefront/CustomerAuthProvider", () => ({ useCustomerAuth: () => identity }));
vi.mock("@/lib/customerApi", () => ({ default: { get: vi.fn(), patch: vi.fn() } }));

const url = "/customer/orders/ORD-DEMO/cancellation-refund";
const missing = { id: 1, status: "pending", amount_dong: 50000, recipient_required: true, recipient_submitted: false, recipient_editable: true, bank_name: null, bank_account_last4: null };
const submitted = { ...missing, recipient_submitted: true, bank_name: "Ngân hàng demo", bank_account_last4: "1234" };
const get = vi.mocked(customerApi.get);
const patch = vi.mocked(customerApi.patch);
const show = () => {
  const client = createTestQueryClient();
  render(<QueryClientProvider client={client}><CancellationRefundPanel orderNumber="ORD-DEMO" /></QueryClientProvider>);
  return client;
};
afterEach(cleanup);
beforeEach(() => { vi.resetAllMocks(); identity.customer = { id: 9 }; });

describe("cancellation refund recipient", () => {
  it("does not query until the customer has authenticated", () => {
    identity.customer = null;
    show();
    expect(get).not.toHaveBeenCalled();
    expect(screen.queryByRole("form")).toBeNull();
  });

  it("submits once, keeps leading zeroes, displays only masked details, and never caches raw inputs", async () => {
    get.mockResolvedValue({data: {data: missing}});
    patch.mockResolvedValue({data: {data: submitted}});
    const client = show();
    const form = await screen.findByRole("form");
    expect(get).toHaveBeenCalledWith(url, { signal: expect.anything() });
    fireEvent.change(screen.getByLabelText("Tên ngân hàng"), {target: {value: " Ngân hàng demo "}});
    fireEvent.change(screen.getByLabelText("Số tài khoản"), {target: {value: "0000001234"}});
    fireEvent.change(screen.getByLabelText("Tên chủ tài khoản"), {target: {value: " BUYER DEMO "}});
    fireEvent.submit(form);
    expect(patch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(await screen.findByText(/•••• 1234/)).toBeTruthy();
    expect(patch).toHaveBeenCalledTimes(1);
    expect(patch).toHaveBeenCalledWith(url, {bank_name: "Ngân hàng demo", bank_account_number: "0000001234", bank_account_holder: "BUYER DEMO", confirmed: true}, {signal: expect.anything()});
    expect(screen.queryByRole("form")).toBeNull();
    expect(client.getMutationCache().getAll()).toHaveLength(0);
    expect(JSON.stringify(client.getQueryCache().getAll().map(q => q.state.data))).not.toMatch(/0000001234|BUYER DEMO/);
    fireEvent.click(screen.getByRole("button", { name: "Đổi tài khoản nhận tiền" }));
    expect((screen.getByLabelText("Số tài khoản") as HTMLInputElement).value).toBe("");
    expect((screen.getByLabelText("Tên chủ tài khoản") as HTMLInputElement).value).toBe("");
  });

  it.each([null, {...missing, recipient_required: false, recipient_editable: false},
    {...submitted, status: "approved", recipient_editable: false}])("does not offer a form for missing, legacy or approved refunds", async refund => {
    get.mockResolvedValue({data: {data: refund}});
    show();
    await waitFor(() => expect(screen.queryByText(/Đang kiểm tra/)).toBeNull());
    expect(screen.queryByRole("form")).toBeNull();
    expect(screen.queryByRole("button", {name: /Đổi tài khoản/})).toBeNull();
    expect(patch).not.toHaveBeenCalled();
  });

  it("refreshes authority and closes editing when approval wins the race", async () => {
    get.mockResolvedValueOnce({data: {data: missing}}).mockResolvedValue({data: {data: {...submitted, status: "approved", recipient_editable: false}}});
    patch.mockRejectedValue({isAxiosError: true, response: {status: 409}});
    show();
    const form = await screen.findByRole("form");
    fireEvent.change(screen.getByLabelText("Tên ngân hàng"), {target: {value: "Bank"}});
    fireEvent.change(screen.getByLabelText("Số tài khoản"), {target: {value: "1234"}});
    fireEvent.change(screen.getByLabelText("Tên chủ tài khoản"), {target: {value: "Demo"}});
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.submit(form);
    expect(await screen.findByText(/Đã duyệt, chờ/)).toBeTruthy();
    expect(screen.queryByRole("form")).toBeNull();
  });
});
