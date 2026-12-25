import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import PaymentsPage from "@/app/(app)/admin/payments/page";

const { accessState } = vi.hoisted(() => ({
  accessState: {
    tenantId: "shop-a" as string | null,
    role: "owner" as string | null,
    loading: false,
    can: (() => true) as (permission: string) => boolean,
  },
}));

vi.mock("@/components/admin/AdminAccessProvider", () => ({
  useAdminAccess: () => accessState,
}));

vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule(["get", "post"]),
);

afterEach(cleanup);

describe("AdminPaymentsPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    accessState.tenantId = "shop-a";
    accessState.role = "owner";
    accessState.loading = false;
    accessState.can = () => true;
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/admin/payments/sepay-bank-hub") {
        return { data: { data: { enabled: true, account: null } } } as never;
      }
      if (url === "/admin/payment-notices") {
        return {
          data: {
            data: [
              {
                id: 9,
                event: "paid",
                title: "Thanh toán thành công",
                message: "Đã nhận thanh toán cho đơn hàng.",
                order_number: "ORD-9",
                amount_dong: 240000,
                created_at: "2026-12-18T10:00:00Z",
              },
            ],
            meta: { current_page: 1, last_page: 1, per_page: 15, total: 1 },
          },
        } as never;
      }
      throw new Error(`Unexpected GET ${url}`);
    });
  });

  const bankHubPath = "/admin/payments/sepay-bank-hub";
  const sampleAccount = { account_key: "a".repeat(64), bank_name: "MBBank", account_holder: "TEST OWNER", last_four: "1234", qr_status: "ready" };
  const otherAccount = { ...sampleAccount, account_key: "b".repeat(64), bank_name: "BIDV", last_four: "0002", qr_status: "virtual_account_required" };
  const hostedUrl = "https://bankhub.sepay.vn/hosted/test-fixture";
  let connection: { enabled: boolean; account: typeof sampleAccount | null; active_account_keys?: string[] | null };
  let failStatus = false;
  const linkedFixture = () => {
    connection = { enabled: true, account: sampleAccount };
    failStatus = false;
    const previousGet = vi.mocked(api.get).getMockImplementation()!;
    vi.mocked(api.get).mockImplementation(async (url: string, config) => {
      if (url === bankHubPath) {
        if (failStatus) throw new Error("Synthetic provider failure");
        const keys = connection.active_account_keys !== undefined
          ? connection.active_account_keys
          : connection.enabled ? (connection.account ? [connection.account.account_key] : []) : null;
        return { data: { data: { ...connection, active_account_keys: keys } } } as never;
      }
      return previousGet(url, config);
    });
    vi.mocked(api.post).mockImplementation(async (_url, body) => {
      const key = (body as { expected_account_key?: string } | undefined)?.expected_account_key;
      return { data: { data: { hosted_link_url: hostedUrl, verification_key: key } } } as never;
    });
  };
  const bankStatusCalls = () => vi.mocked(api.get).mock.calls.filter(([url]) => url === bankHubPath).length;
  const openUnlink = async () => {
    fireEvent.click(await screen.findByRole("button", { name: /^Hủy liên kết$/ }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/thanh toán QR và đối soát tự động qua tài khoản này có thể dừng/)).toBeTruthy();
    expect(within(dialog).getByText(/Lịch sử giao dịch đã ghi nhận được giữ lại/)).toBeTruthy();
    expect(within(dialog).getByText(/không phát sinh QR mới trong lúc xác nhận/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Tiếp tục hủy liên kết" }));
    return await screen.findByTitle("Hủy liên kết tài khoản SePay Bank Hub sandbox") as HTMLIFrameElement;
  };
  const hostedEvent = (frame: HTMLIFrameElement, event: string, origin = new URL(hostedUrl).origin, source: MessageEventSource | null = frame.contentWindow) => {
    act(() => {
      window.dispatchEvent(new MessageEvent("message", { origin, source, data: { event } }));
    });
  };

  it("shows owner navigation links, payment notices and Bank Hub connection", async () => {
    render(<PaymentsPage />, { wrapper: QueryWrapper });

    expect(screen.getByRole("link", { name: /Báo cáo thanh toán/ }).getAttribute("href")).toBe(
      "/admin/payments/report",
    );
    expect(screen.getByRole("link", { name: /Đối soát thanh toán/ }).getAttribute("href")).toBe(
      "/admin/payments/reconciliations",
    );
    expect(screen.getByRole("link", { name: /Hoàn tiền/ }).getAttribute("href")).toBe(
      "/admin/payments/refunds",
    );
    expect(screen.getByRole("link", { name: /Thu hộ COD/ }).getAttribute("href")).toBe(
      "/admin/payments/cod",
    );

    expect(await screen.findByText("Đã nhận thanh toán cho đơn hàng.")).toBeTruthy();
    expect(screen.getByText("ORD-9")).toBeTruthy();
    expect(await screen.findByRole("button", { name: "Kết nối tài khoản ngân hàng" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Hủy liên kết$/ })).toBeNull();

    const noticesCall = vi.mocked(api.get).mock.calls.find(([url]) => url === "/admin/payment-notices");
    expect(noticesCall?.[1]).toMatchObject({ headers: { "X-Tenant-Id": "shop-a" } });
  });

  it("keeps staff on permitted pages without owner-only report or COD links", async () => {
    accessState.role = "staff";
    accessState.can = (permission: string) => permission === "orders.view";

    render(<PaymentsPage />, { wrapper: QueryWrapper });

    expect(screen.getByRole("link", { name: /Đối soát thanh toán/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Hoàn tiền/ })).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Báo cáo thanh toán/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /Thu hộ COD/ })).toBeNull();
    expect(screen.getByText(/Chỉ chủ cửa hàng có quyền kết nối tài khoản ngân hàng/)).toBeTruthy();
    expect(await screen.findByText("Đã nhận thanh toán cho đơn hàng.")).toBeTruthy();
  });

  it("allows admin navigation links while keeping Bank Hub owner-only", async () => {
    accessState.role = "admin";

    render(<PaymentsPage />, { wrapper: QueryWrapper });

    expect(screen.getByRole("link", { name: /Báo cáo thanh toán/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Thu hộ COD/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Đối soát thanh toán/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Hoàn tiền/ })).toBeTruthy();
    expect(
      screen.getByText(/Chỉ chủ cửa hàng có quyền kết nối tài khoản ngân hàng/),
    ).toBeTruthy();
    expect(
      vi
        .mocked(api.get)
        .mock.calls.some(([url]) => url === "/admin/payments/sepay-bank-hub"),
    ).toBe(false);
    expect(await screen.findByText("Đã nhận thanh toán cho đơn hàng.")).toBeTruthy();
  });

  it("hides notices and payment links from staff without orders.view", async () => {
    accessState.role = "staff";
    accessState.can = () => false;

    render(<PaymentsPage />, { wrapper: QueryWrapper });

    await waitFor(() => {
      expect(vi.mocked(api.get).mock.calls.some(([url]) => url === "/admin/payment-notices")).toBe(false);
    });
    expect(screen.queryByRole("link", { name: /Đối soát thanh toán/ })).toBeNull();
    expect(screen.queryByText("Thông báo thanh toán")).toBeNull();
  });
  it("requires explicit confirmation and sends only the selected tenant, not a bank identifier", async () => {
    linkedFixture();
    render(<PaymentsPage />, { wrapper: QueryWrapper });
    fireEvent.click(await screen.findByRole("button", { name: /^Hủy liên kết$/ }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/MBBank •••• 1234/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Giữ liên kết" }));
    expect(vi.mocked(api.post)).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    const frame = await openUnlink();
    expect(vi.mocked(api.post)).toHaveBeenCalledExactlyOnceWith(`${bankHubPath}/unlink`, { expected_account_key: sampleAccount.account_key }, { headers: { "X-Tenant-Id": "shop-a" } });
    expect(frame.getAttribute("src")).toBe(hostedUrl);
    expect(screen.getByText(/Đã liên kết MBBank/)).toBeTruthy();
    expect(screen.queryByText("Đã hủy liên kết tài khoản ngân hàng.")).toBeNull();
    expect(vi.mocked(api.get).mock.calls.find(([url]) => url === bankHubPath)?.[1]).toMatchObject({ headers: { "X-Tenant-Id": "shop-a" } });
  });

  it("ignores wrong purpose, wrong origin and wrong source; confirms only a fresh successful backend response", async () => {
    linkedFixture();
    render(<PaymentsPage />, { wrapper: QueryWrapper });
    const frame = await openUnlink();
    const calls = bankStatusCalls();
    hostedEvent(frame, "FINISHED_BANK_ACCOUNT_UNLINK", "https://bankhub.sepay.vn.evil.test");
    hostedEvent(frame, "FINISHED_BANK_ACCOUNT_UNLINK", new URL(hostedUrl).origin, window);
    hostedEvent(frame, "FINISHED_BANK_ACCOUNT_LINK");
    expect(bankStatusCalls()).toBe(calls);
    expect(screen.getByText(/Đã liên kết MBBank/)).toBeTruthy();
    expect(screen.queryByText("Đã hủy liên kết tài khoản ngân hàng.")).toBeNull();
    connection = { enabled: true, account: null };
    hostedEvent(frame, "FINISHED_BANK_ACCOUNT_UNLINK");
    await screen.findByText("Đã hủy liên kết tài khoản ngân hàng.");
    expect(bankStatusCalls()).toBe(calls + 1);
    expect(screen.queryByText(/Đã liên kết MBBank/)).toBeNull();
    expect(screen.queryByTitle("Hủy liên kết tài khoản SePay Bank Hub sandbox")).toBeNull();
    expect(screen.getByRole("button", { name: "Kết nối tài khoản ngân hàng" })).toBeTruthy();
  });

  it("accepts verified removal of the chosen account while another linked account remains", async () => {
    linkedFixture();
    render(<PaymentsPage />, { wrapper: QueryWrapper });
    const frame = await openUnlink();
    connection = { enabled: true, account: otherAccount, active_account_keys: [otherAccount.account_key] };
    hostedEvent(frame, "FINISHED_BANK_ACCOUNT_UNLINK");
    expect(await screen.findByText(/Đã hủy liên kết tài khoản ngân hàng. Cửa hàng vẫn còn tài khoản ngân hàng khác/)).toBeTruthy();
    expect(screen.getByText(/Đã liên kết BIDV/)).toBeTruthy();
    expect(screen.getByText(/Tenantify chưa hỗ trợ thanh toán QR qua VA/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Hủy liên kết$/ })).toBeTruthy();
  });

  it("keeps the exact original target pending when another account is displayed or provider check fails", async () => {
    linkedFixture();
    render(<PaymentsPage />, { wrapper: QueryWrapper });
    const frame = await openUnlink();
    connection = { enabled: true, account: otherAccount, active_account_keys: [sampleAccount.account_key, otherAccount.account_key] };
    hostedEvent(frame, "FINISHED_BANK_ACCOUNT_UNLINK");
    expect(await screen.findByText(/Chưa xác minh được việc hủy liên kết/)).toBeTruthy();
    expect(screen.getByText(/Đã liên kết BIDV/)).toBeTruthy();
    expect(screen.queryByText(/Đã hủy liên kết tài khoản ngân hàng/)).toBeNull();

    failStatus = true;
    fireEvent.click(screen.getByRole("button", { name: "Kiểm tra kết nối" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.queryByText(/Đã hủy liên kết tài khoản ngân hàng/)).toBeNull();
    await waitFor(() => expect((screen.getByRole("button", { name: "Kiểm tra kết nối" }) as HTMLButtonElement).disabled).toBe(false));

    failStatus = false;
    connection = { enabled: true, account: otherAccount, active_account_keys: [otherAccount.account_key] };
    fireEvent.click(screen.getByRole("button", { name: "Kiểm tra kết nối" }));
    expect(await screen.findByText(/Đã hủy liên kết tài khoản ngân hàng. Cửa hàng vẫn còn tài khoản ngân hàng khác/)).toBeTruthy();
    expect(screen.getByText(/Đã liên kết BIDV/)).toBeTruthy();
  });

  it("never verifies unlink from a null selected account without authoritative membership", async () => {
    linkedFixture();
    render(<PaymentsPage />, { wrapper: QueryWrapper });
    const frame = await openUnlink();
    connection = { enabled: true, account: null, active_account_keys: null };
    hostedEvent(frame, "FINISHED_BANK_ACCOUNT_UNLINK");
    expect(await screen.findByText(/Chưa xác minh được việc hủy liên kết/)).toBeTruthy();
    expect(screen.queryByText(/Đã hủy liên kết tài khoản ngân hàng/)).toBeNull();
    connection = { enabled: true, account: null, active_account_keys: [] };
    fireEvent.click(screen.getByRole("button", { name: "Kiểm tra kết nối" }));
    expect(await screen.findByText("Đã hủy liên kết tài khoản ngân hàng.")).toBeTruthy();
  });

  it("rejects a hosted unlink response that does not match the account confirmed in the dialog", async () => {
    linkedFixture();
    vi.mocked(api.post).mockResolvedValueOnce({ data: { data: { hosted_link_url: hostedUrl, verification_key: otherAccount.account_key } } } as never);
    render(<PaymentsPage />, { wrapper: QueryWrapper });
    fireEvent.click(await screen.findByRole("button", { name: /^Hủy liên kết$/ }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Tiếp tục hủy liên kết" }));
    expect(await screen.findByText("Không thể kết nối SePay. Vui lòng thử lại.")).toBeTruthy();
    expect(screen.queryByTitle("Hủy liên kết tài khoản SePay Bank Hub sandbox")).toBeNull();
  });

  it("does not mark an unlink message successful while the synced account is still linked", async () => {
    linkedFixture();
    render(<PaymentsPage />, { wrapper: QueryWrapper });
    const frame = await openUnlink();
    hostedEvent(frame, "FINISHED_BANK_ACCOUNT_UNLINK");
    expect(await screen.findByText(/Chưa xác minh được việc hủy liên kết/)).toBeTruthy();
    expect(screen.getByText(/Đã liên kết MBBank/)).toBeTruthy();
    expect(screen.queryByText("Đã hủy liên kết tài khoản ngân hàng.")).toBeNull();
    connection = { enabled: true, account: null };
    fireEvent.click(screen.getByRole("button", { name: "Kiểm tra kết nối" }));
    expect(await screen.findByText("Đã hủy liên kết tài khoản ngân hàng.")).toBeTruthy();
  });

  it("does not claim success on failed verification or disabled provider status", async () => {
    linkedFixture();
    render(<PaymentsPage />, { wrapper: QueryWrapper });
    const frame = await openUnlink();
    failStatus = true;
    hostedEvent(frame, "FINISHED_BANK_ACCOUNT_UNLINK");
    expect(await screen.findByText(/Chưa xác minh được việc hủy liên kết/)).toBeTruthy();
    expect(screen.getByText(/Đã liên kết MBBank/)).toBeTruthy();
    failStatus = false;
    connection = { enabled: false, account: null };
    fireEvent.click(screen.getByRole("button", { name: "Kiểm tra kết nối" }));
    await screen.findByText(/chưa được cấu hình trên máy chủ/);
    expect(screen.queryByText("Đã hủy liên kết tài khoản ngân hàng.")).toBeNull();
    expect(screen.getByText(/Chưa xác minh được việc hủy liên kết/)).toBeTruthy();
  });

  it.each([
    ["BANKHUB_CLOSE_LINK", /Bạn đã đóng cửa sổ hủy liên kết/],
    ["BANKHUB_SESSION_EXPIRED", /Phiên hủy liên kết đã hết hạn/],
    ["BANKHUB_TOKEN_EXPIRED", /Phiên hủy liên kết đã hết hạn/],
  ])("preserves linked status after provider cancellation or expiry (%s)", async (event, message) => {
    linkedFixture();
    render(<PaymentsPage />, { wrapper: QueryWrapper });
    const frame = await openUnlink();
    const calls = bankStatusCalls();
    hostedEvent(frame, event as string);
    expect(await screen.findByText(message as RegExp)).toBeTruthy();
    expect(bankStatusCalls()).toBe(calls);
    expect(screen.getByText(/Đã liên kết MBBank/)).toBeTruthy();
    expect(screen.queryByText("Đã hủy liên kết tài khoản ngân hàng.")).toBeNull();
  });

  it("keeps status on user close, and never exposes a blocked or untrusted hosted link", async () => {
    linkedFixture();
    render(<PaymentsPage />, { wrapper: QueryWrapper });
    await openUnlink();
    const calls = bankStatusCalls();
    fireEvent.click(screen.getByRole("button", { name: "Đóng cửa sổ hủy liên kết" }));
    expect(await screen.findByText(/Bạn đã đóng cửa sổ hủy liên kết/)).toBeTruthy();
    expect(bankStatusCalls()).toBe(calls);
    expect(screen.queryByTitle("Hủy liên kết tài khoản SePay Bank Hub sandbox")).toBeNull();
    expect(screen.getByText(/Đã liên kết MBBank/)).toBeTruthy();
    vi.mocked(api.post).mockRejectedValueOnce({ isAxiosError: true, response: { status: 409, data: { message: "Còn giao dịch QR đang chờ xử lý." } } });
    fireEvent.click(screen.getByRole("button", { name: /^Hủy liên kết$/ }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Tiếp tục hủy liên kết" }));
    expect(await screen.findByText("Còn giao dịch QR đang chờ xử lý.")).toBeTruthy();
    expect(screen.queryByTitle("Hủy liên kết tài khoản SePay Bank Hub sandbox")).toBeNull();
    expect(screen.getByText(/Đã liên kết MBBank/)).toBeTruthy();
    vi.mocked(api.post).mockResolvedValueOnce({ data: { data: { hosted_link_url: "https://bankhub.sepay.vn.evil.test/path", verification_key: sampleAccount.account_key } } } as never);
    fireEvent.click(screen.getByRole("button", { name: /^Hủy liên kết$/ }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Tiếp tục hủy liên kết" }));
    expect(await screen.findByText("Không thể kết nối SePay. Vui lòng thử lại.")).toBeTruthy();
    expect(screen.queryByTitle("Hủy liên kết tài khoản SePay Bank Hub sandbox")).toBeNull();
    expect(screen.getByText(/Đã liên kết MBBank/)).toBeTruthy();
  });

  it("preserves the existing link flow and validates its own completion event", async () => {
    linkedFixture();
    connection = { enabled: true, account: null };
    render(<PaymentsPage />, { wrapper: QueryWrapper });
    fireEvent.click(await screen.findByRole("button", { name: "Kết nối tài khoản ngân hàng" }));
    const frame = await screen.findByTitle("Liên kết tài khoản SePay Bank Hub sandbox") as HTMLIFrameElement;
    expect(vi.mocked(api.post)).toHaveBeenCalledExactlyOnceWith(`${bankHubPath}/link`, {}, { headers: { "X-Tenant-Id": "shop-a" } });
    const calls = bankStatusCalls();
    hostedEvent(frame, "FINISHED_BANK_ACCOUNT_UNLINK");
    expect(bankStatusCalls()).toBe(calls);
    connection = { enabled: true, account: sampleAccount };
    hostedEvent(frame, "FINISHED_BANK_ACCOUNT_LINK");
    expect(await screen.findByText("Đã liên kết tài khoản ngân hàng.")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Hủy liên kết$/ })).toBeTruthy();
    expect(screen.queryByTitle("Liên kết tài khoản SePay Bank Hub sandbox")).toBeNull();
  });

  it("shows a non-direct QR link with its warning and allows unlink", async () => {
    linkedFixture();
    connection = { enabled: true, account: { ...sampleAccount, bank_name: "OCB", qr_status: "virtual_account_required" } };
    render(<PaymentsPage />, { wrapper: QueryWrapper });
    expect(await screen.findByText(/Đã liên kết OCB/)).toBeTruthy();
    expect(screen.getByText(/Tenantify chưa hỗ trợ thanh toán QR qua VA/)).toBeTruthy();
    expect(screen.queryByText("Đủ điều kiện thanh toán QR.")).toBeNull();
    expect(screen.getByRole("button", { name: /^Hủy liên kết$/ })).toBeTruthy();
  });

  it("does not retain stale link success across an authoritative empty re-check", async () => {
    linkedFixture();
    connection = { enabled: true, account: null };
    render(<PaymentsPage />, { wrapper: QueryWrapper });
    fireEvent.click(await screen.findByRole("button", { name: "Kết nối tài khoản ngân hàng" }));
    const frame = await screen.findByTitle("Liên kết tài khoản SePay Bank Hub sandbox") as HTMLIFrameElement;
    connection = { enabled: true, account: { ...sampleAccount, bank_name: "VietinBank" } };
    hostedEvent(frame, "FINISHED_BANK_ACCOUNT_LINK");
    expect(await screen.findByText("Đã liên kết tài khoản ngân hàng.")).toBeTruthy();
    expect(screen.getByText("Đủ điều kiện thanh toán QR.")).toBeTruthy();
    connection = { enabled: true, account: null };
    fireEvent.click(screen.getByRole("button", { name: "Kiểm tra kết nối" }));
    expect(await screen.findByText("Không tìm thấy tài khoản đang liên kết.")).toBeTruthy();
    expect(screen.queryByText("Đã liên kết tài khoản ngân hàng.")).toBeNull();
    expect(screen.queryByText(/Đã liên kết VietinBank/)).toBeNull();
  });

  it("keeps a linked account visible if its API is disconnected, without QR readiness", async () => {
    linkedFixture();
    render(<PaymentsPage />, { wrapper: QueryWrapper });
    expect(await screen.findByText("Đủ điều kiện thanh toán QR.")).toBeTruthy();
    connection = { enabled: true, account: { ...sampleAccount, qr_status: "bank_api_disconnected" } };
    fireEvent.click(screen.getByRole("button", { name: "Kiểm tra kết nối" }));
    expect(await screen.findByText(/API ngân hàng chưa hoạt động/)).toBeTruthy();
    expect(screen.getByText(/Đã liên kết MBBank/)).toBeTruthy();
    expect(screen.queryByText("Đủ điều kiện thanh toán QR.")).toBeNull();
  });

  it("throws away the hosted session on tenant switch and uses the new explicit tenant header", async () => {
    linkedFixture();
    const { rerender } = render(<PaymentsPage />, { wrapper: QueryWrapper });
    const previousFrame = await openUnlink();
    const previousSource = previousFrame.contentWindow;
    accessState.tenantId = "shop-b";
    rerender(<PaymentsPage />);
    await screen.findByRole("button", { name: /^Hủy liên kết$/ });
    expect(screen.queryByTitle("Hủy liên kết tài khoản SePay Bank Hub sandbox")).toBeNull();
    const calls = bankStatusCalls();
    hostedEvent(previousFrame, "FINISHED_BANK_ACCOUNT_UNLINK", new URL(hostedUrl).origin, previousSource);
    expect(bankStatusCalls()).toBe(calls);
    await openUnlink();
    expect(vi.mocked(api.post)).toHaveBeenLastCalledWith(`${bankHubPath}/unlink`, { expected_account_key: sampleAccount.account_key }, { headers: { "X-Tenant-Id": "shop-b" } });
    expect(vi.mocked(api.get).mock.calls.filter(([url]) => url === bankHubPath).at(-1)?.[1]).toMatchObject({ headers: { "X-Tenant-Id": "shop-b" } });
  });

  it("keeps the link iframe during provider delay, and retires it once synced", async () => {
    linkedFixture();
    connection = { enabled: true, account: null };
    render(<PaymentsPage />, { wrapper: QueryWrapper });
    fireEvent.click(await screen.findByRole("button", { name: "Kết nối tài khoản ngân hàng" }));
    const frame = await screen.findByTitle("Liên kết tài khoản SePay Bank Hub sandbox") as HTMLIFrameElement;
    hostedEvent(frame, "FINISHED_BANK_ACCOUNT_LINK");
    expect(await screen.findByText(/Chưa xác minh được liên kết/)).toBeTruthy();
    expect(screen.getByTitle("Liên kết tài khoản SePay Bank Hub sandbox")).toBeTruthy();
    connection = { enabled: true, account: sampleAccount };
    fireEvent.click(screen.getByRole("button", { name: "Kiểm tra kết nối" }));
    expect(await screen.findByText(/Đã liên kết MBBank/)).toBeTruthy();
    expect(screen.queryByTitle("Liên kết tài khoản SePay Bank Hub sandbox")).toBeNull();
    connection = { enabled: true, account: null };
    fireEvent.click(screen.getByRole("button", { name: "Kiểm tra kết nối" }));
    await screen.findByRole("button", { name: "Kết nối tài khoản ngân hàng" });
    expect(screen.queryByTitle("Liên kết tài khoản SePay Bank Hub sandbox")).toBeNull();
  });

});
