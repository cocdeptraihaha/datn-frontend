import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import PaymentsPage from "@/app/(app)/admin/payments/page";
import { formatPaymentNoticeTime } from "@/components/admin/PaymentNoticesCard";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const { accessState } = vi.hoisted(() => ({
  accessState: {
    tenantId: "shop-a" as string | null,
    role: "owner" as string | null,
    loading: false,
    switchingStoreId: null as string | null,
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
  let persistedLinked: boolean | undefined;
  beforeEach(() => {
    vi.resetAllMocks();
    accessState.tenantId = "shop-a";
    accessState.role = "owner";
    accessState.loading = false;
    accessState.switchingStoreId = null;
    accessState.can = () => true;
    persistedLinked = false;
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
                payment_content: "SEVQR BH1X0123456789ABCDEF thanh toan",
                order_id: 9,
                order_number: "ORD-9",
                amount_dong: 240000,
                created_at: "2026-12-18T18:23:45Z",
              },
            ],
            meta: { current_page: 1, last_page: 1, per_page: 15, total: 1, bank_hub_linked: persistedLinked },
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

  it("shows owner navigation links and Bank Hub connection with a compact inline notice below the verified link", async () => {
    linkedFixture();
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

    const message = await screen.findByText("SEVQR BH1X0123456789ABCDEF thanh toan");
    const row = message.closest("li")!;
    expect(row.textContent?.replace(/\u00a0/g, " ")).toBe("ORD-9 - 240.000 ₫ - SEVQR BH1X0123456789ABCDEF thanh toan - 01:23:45 19/12/2026");
    expect(within(row).getByRole("link", { name: "ORD-9" }).getAttribute("href")).toBe("/admin/orders/9");
    expect(screen.queryByText("Thanh toán thành công")).toBeNull();
    expect(screen.queryByText("Đã nhận thanh toán cho đơn hàng.")).toBeNull();
    const bankHeading = screen.getByRole("heading", { name: "SePay Bank Hub sandbox" });
    const noticeHeading = screen.getByRole("heading", { name: "Thông báo thanh toán" });
    expect(bankHeading.compareDocumentPosition(noticeHeading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Hủy liên kết$/ })).toBeTruthy();

    const noticesCall = vi.mocked(api.get).mock.calls.find(([url]) => url === "/admin/payment-notices");
    expect(noticesCall?.[1]).toMatchObject({ headers: { "X-Tenant-Id": "shop-a" } });
  });

  function pagedFixture(totalFor: (tenant: string) => number, linkedFor: (tenant: string) => boolean) {
    const previous = vi.mocked(api.get).getMockImplementation()!;
    vi.mocked(api.get).mockImplementation(async (url, config) => {
      if (url !== "/admin/payment-notices") return previous(url, config);
      const tenant = String(config?.headers?.["X-Tenant-Id"] ?? "");
      const params = config?.params as { page?: number; per_page?: number } | undefined;
      const page = Number(params?.page ?? 1);
      const perPage = Number(params?.per_page ?? 15);
      const total = totalFor(tenant);
      const ids = Array.from({length: Math.max(0, Math.min(perPage, total - (page - 1) * perPage))},
        (_, index) => total - ((page - 1) * perPage + index));
      return { data: {
        data: ids.map(id => ({ id, order_id: id, order_number: `${tenant}-ORD-${id}`, amount_dong: id * 1000,
          payment_content: `Memo ${tenant} ${id}`, created_at: "2026-12-18T18:23:45Z" })),
        meta: { current_page: page, last_page: Math.max(1, Math.ceil(total / perPage)), total, per_page: perPage, bank_hub_linked: linkedFor(tenant) },
      } } as never;
    });
  }

  const noticeParams = () => vi.mocked(api.get).mock.calls
    .filter(([url]) => url === "/admin/payment-notices")
    .map(([, config]) => ({ tenant: config?.headers?.["X-Tenant-Id"], ...(config?.params as { page?: number; per_page?: number } | undefined) }));

  it("paginates 15 merchant notices per request with accurate total, boundaries and order links", async () => {
    linkedFixture();
    pagedFixture(() => 32, () => true);
    render(<PaymentsPage />, { wrapper: QueryWrapper });

    expect(await screen.findByText("Hiển thị 1–15 trong 32 thông báo")).toBeTruthy();
    expect(screen.getAllByRole("listitem")).toHaveLength(15);
    expect(noticeParams().at(-1)).toEqual({ tenant: "shop-a", page: 1, per_page: 15 });
    expect(screen.getByRole("button", {name: "Trang trước"})).toHaveProperty("disabled", true);
    expect(screen.getByRole("button", {name: "Trang đầu"})).toHaveProperty("disabled", true);
    expect(screen.getByRole("link", {name: "shop-a-ORD-32"}).getAttribute("href")).toBe("/admin/orders/32");
    fireEvent.click(screen.getByRole("button", {name: "Trang sau"}));
    expect(await screen.findByText("Hiển thị 16–30 trong 32 thông báo")).toBeTruthy();
    expect(noticeParams().at(-1)).toEqual({ tenant: "shop-a", page: 2, per_page: 15 });
    expect(screen.queryByText("Memo shop-a 32")).toBeNull();
    expect(screen.getByText("Memo shop-a 17")).toBeTruthy();
    expect(screen.getByRole("link", {name: "shop-a-ORD-17"}).getAttribute("href")).toBe("/admin/orders/17");
    fireEvent.click(screen.getByRole("button", {name: "Trang cuối"}));
    expect(await screen.findByText("Hiển thị 31–32 trong 32 thông báo")).toBeTruthy();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByRole("button", {name: "Trang sau"})).toHaveProperty("disabled", true);
    expect(screen.getByRole("button", {name: "Trang cuối"})).toHaveProperty("disabled", true);
    fireEvent.click(screen.getByRole("button", {name: "Trang đầu"}));
    expect(await screen.findByText("Hiển thị 1–15 trong 32 thông báo")).toBeTruthy();
    expect(noticeParams().at(-1)).toEqual({ tenant: "shop-a", page: 1, per_page: 15 });
  });

  it("moves an emptied last page to the last valid page and starts over after owner unlink/relink", async () => {
    linkedFixture();
    let total = 31;
    pagedFixture(() => total, () => true);
    render(<PaymentsPage />, { wrapper: QueryWrapper });
    await screen.findByText("Hiển thị 1–15 trong 31 thông báo");
    fireEvent.click(screen.getByRole("button", {name: "Trang 3"}));
    await screen.findByText("Hiển thị 31–31 trong 31 thông báo");

    total = 17;
    fireEvent.click(screen.getByRole("button", {name: "Làm mới"}));
    expect(await screen.findByText("Hiển thị 16–17 trong 17 thông báo")).toBeTruthy();
    expect(noticeParams().at(-1)).toEqual({ tenant: "shop-a", page: 2, per_page: 15 });
    expect(screen.getByRole("button", {name: "Trang sau"})).toHaveProperty("disabled", true);
    connection = { enabled: true, account: null };
    fireEvent.click(screen.getByRole("button", {name: "Kiểm tra kết nối"}));
    await screen.findByRole("button", {name: "Kết nối tài khoản ngân hàng"});
    expect(screen.queryByRole("heading", {name: "Thông báo thanh toán"})).toBeNull();
    const count = noticeParams().length;
    connection = { enabled: true, account: sampleAccount };
    fireEvent.click(screen.getByRole("button", {name: "Kiểm tra kết nối"}));
    expect(await screen.findByText("Hiển thị 1–15 trong 17 thông báo")).toBeTruthy();
    expect(noticeParams().slice(count).at(-1)).toEqual({ tenant: "shop-a", page: 1, per_page: 15 });
  });

  it("staff pagination revalidates link per page and never shows stale rows from an unlinked or different tenant", async () => {
    accessState.role = "staff";
    accessState.can = permission => permission === "orders.view";
    let linkedA = true;
    pagedFixture(tenant => tenant === "shop-a" ? 21 : 1, tenant => tenant === "shop-a" ? linkedA : true);
    const client = new QueryClient({defaultOptions:{queries:{retry:false}}});
    const {rerender} = render(<QueryClientProvider client={client}><PaymentsPage /></QueryClientProvider>);
    await screen.findByText("Hiển thị 1–15 trong 21 thông báo");
    fireEvent.click(screen.getByRole("button", {name:"Trang sau"}));
    await screen.findByText("Hiển thị 16–21 trong 21 thông báo");

    linkedA = false;
    fireEvent.click(screen.getByRole("button", {name:"Làm mới"}));
    await waitFor(() => expect(noticeParams().at(-1)).toEqual({tenant:"shop-a", page:1, per_page:15}));
    expect(screen.queryByRole("heading",{name:"Thông báo thanh toán"})).toBeNull();
    expect(screen.queryByText(/Memo shop-a/)).toBeNull();
    linkedA = true;
    await act(async () => { await client.invalidateQueries({queryKey:["admin","payment-notices","shop-a"]}); });
    await screen.findByText("Hiển thị 1–15 trong 21 thông báo");
    fireEvent.click(screen.getByRole("button",{name:"Trang sau"}));
    await screen.findByText("Hiển thị 16–21 trong 21 thông báo");

    const previous = vi.mocked(api.get).getMockImplementation()!;
    let release: (() => void) | undefined;
    vi.mocked(api.get).mockImplementation(async (url, config) => {
      if (url === "/admin/payment-notices" && config?.headers?.["X-Tenant-Id"] === "shop-b") {
        await new Promise<void>(resolve => {release = resolve;});
      }
      return previous(url,config);
    });
    accessState.tenantId = "shop-b";
    rerender(<QueryClientProvider client={client}><PaymentsPage /></QueryClientProvider>);
    await waitFor(() => expect(release).toBeDefined());
    expect(screen.queryByText(/Memo shop-a/)).toBeNull();
    await act(async () => release?.());
    expect(await screen.findByText("Hiển thị 1–1 trong 1 thông báo")).toBeTruthy();
    expect(screen.getByText("Memo shop-b 1")).toBeTruthy();
    expect(noticeParams().at(-1)).toEqual({tenant:"shop-b", page:1, per_page:15});
    expect(screen.queryByText(/Memo shop-a/)).toBeNull();
    expect(bankStatusCalls()).toBe(0);
  });

  it("shows the empty list and no page navigation beyond the first page", async () => {
    linkedFixture();
    pagedFixture(() => 0, () => true);
    render(<PaymentsPage />, {wrapper: QueryWrapper});
    expect(await screen.findByText("Chưa có thông báo thanh toán nào.")).toBeTruthy();
    expect(screen.queryByRole("navigation",{name:"Phân trang thông báo chuyển khoản"})).toBeNull();
    expect(screen.queryByRole("button",{name:"Trang trước"})).toBeNull();
    expect(screen.queryByRole("button",{name:"Trang sau"})).toBeNull();
  });

  it("keeps staff on permitted pages without owner-only report or COD links", async () => {
    accessState.role = "staff";
    persistedLinked = true;
    accessState.can = (permission: string) => permission === "orders.view";

    render(<PaymentsPage />, { wrapper: QueryWrapper });

    expect(screen.getByRole("link", { name: /Đối soát thanh toán/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Hoàn tiền/ })).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Báo cáo thanh toán/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /Thu hộ COD/ })).toBeNull();
    expect(screen.getByText(/Chỉ chủ cửa hàng có quyền kết nối tài khoản ngân hàng/)).toBeTruthy();
    expect(await screen.findByText("SEVQR BH1X0123456789ABCDEF thanh toan")).toBeTruthy();
  });

  it("allows admin navigation links while keeping Bank Hub owner-only", async () => {
    accessState.role = "admin";
    persistedLinked = true;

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
    expect(await screen.findByText("SEVQR BH1X0123456789ABCDEF thanh toan")).toBeTruthy();
  });

  it("does not invent a payment amount, time, content, or order link when fields are absent or invalid", async () => {
    linkedFixture();
    const previous = vi.mocked(api.get).getMockImplementation()!;
    vi.mocked(api.get).mockImplementation(async (url, config) => {
      if (url === "/admin/payment-notices") return { data: { data: [{ id: 91, order_id: "invalid", order_number: "ORD-91", amount_dong: null, message: "Thông báo cũ", title: "Thanh toán thành công", created_at: "invalid", reference: "PRIVATE-REFERENCE" }] } } as never;
      return previous(url, config);
    });
    render(<PaymentsPage />, { wrapper: QueryWrapper });
    const list = await screen.findByRole("list", { name: "Thông báo thanh toán" });
    expect(within(list).getByRole("listitem").textContent).toBe("ORD-91 - — - — - —");
    expect(within(list).queryByRole("link")).toBeNull();
    expect(screen.queryByText("PRIVATE-REFERENCE")).toBeNull();
  });

  it("does not fetch notices for an unlinked owner, even if history is present", async () => {
    render(<PaymentsPage />, { wrapper: QueryWrapper });
    await screen.findByRole("button", { name: "Kết nối tài khoản ngân hàng" });
    expect(screen.queryByRole("heading", { name: "Thông báo thanh toán" })).toBeNull();
    expect(vi.mocked(api.get).mock.calls.some(([url]) => url === "/admin/payment-notices")).toBe(false);
  });

  it("hides staff notice rows if the last verified connection is absent or false, without owner-only lookup", async () => {
    accessState.role = "staff";
    const { rerender } = render(<PaymentsPage />, { wrapper: QueryWrapper });
    await waitFor(() => expect(vi.mocked(api.get).mock.calls.some(([url]) => url === "/admin/payment-notices")).toBe(true));
    expect(screen.queryByRole("heading", { name: "Thông báo thanh toán" })).toBeNull();
    expect(bankStatusCalls()).toBe(0);
    persistedLinked = undefined;
    accessState.tenantId = "shop-b";
    rerender(<PaymentsPage />);
    await waitFor(() => expect(vi.mocked(api.get).mock.calls.some(([url, config]) => url === "/admin/payment-notices" && config?.headers?.["X-Tenant-Id"] === "shop-b")).toBe(true));
    expect(screen.queryByRole("heading", { name: "Thông báo thanh toán" })).toBeNull();
  });

  it("hides stale notice rows while checking the provider, on error, and when active membership is incomplete", async () => {
    linkedFixture();
    render(<PaymentsPage />, { wrapper: QueryWrapper });
    await screen.findByText("SEVQR BH1X0123456789ABCDEF thanh toan");
    failStatus = true;
    fireEvent.click(screen.getByRole("button", { name: "Kiểm tra kết nối" }));
    await screen.findByRole("alert");
    expect(screen.queryByRole("heading", { name: "Thông báo thanh toán" })).toBeNull();
    failStatus = false;
    connection = { enabled: true, account: sampleAccount, active_account_keys: null };
    fireEvent.click(screen.getByRole("button", { name: "Kiểm tra kết nối" }));
    await waitFor(() => expect((screen.getByRole("button", { name: "Kiểm tra kết nối" }) as HTMLButtonElement).disabled).toBe(false));
    expect(screen.queryByRole("heading", { name: "Thông báo thanh toán" })).toBeNull();
    connection = { enabled: true, account: sampleAccount };
    fireEvent.click(screen.getByRole("button", { name: "Kiểm tra kết nối" }));
    await screen.findByText("SEVQR BH1X0123456789ABCDEF thanh toan");
    connection = { enabled: true, account: null };
    fireEvent.click(screen.getByRole("button", { name: "Kiểm tra kết nối" }));
    await screen.findByRole("button", { name: "Kết nối tài khoản ngân hàng" });
    expect(screen.queryByRole("heading", { name: "Thông báo thanh toán" })).toBeNull();
  });

  it("revalidates a still-fresh cached owner status before displaying notices on page reopen", async () => {
    linkedFixture();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60_000 } } });
    client.setQueryData(["admin", "payments", "sepay-bank-hub", "shop-a"], {
      enabled: true, account: sampleAccount, active_account_keys: [sampleAccount.account_key],
    });
    connection = { enabled: true, account: null };
    render(<QueryClientProvider client={client}><PaymentsPage /></QueryClientProvider>);
    expect(screen.queryByRole("heading", { name: "Thông báo thanh toán" })).toBeNull();
    await screen.findByRole("button", { name: "Kết nối tài khoản ngân hàng" });
    expect(bankStatusCalls()).toBe(1);
    expect(vi.mocked(api.get).mock.calls.some(([url]) => url === "/admin/payment-notices")).toBe(false);
    expect(screen.queryByRole("heading", { name: "Thông báo thanh toán" })).toBeNull();
  });

  it("revalidates a cached staff link flag without making an owner-only request", async () => {
    accessState.role = "staff";
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60_000 } } });
    client.setQueryData(["admin", "payment-notices", "shop-a", 1, 15], { bankHubLinked: true, notices: [{ id: 1, order_number: "OLD" }] });
    render(<QueryClientProvider client={client}><PaymentsPage /></QueryClientProvider>);
    expect(screen.queryByRole("heading", { name: "Thông báo thanh toán" })).toBeNull();
    await waitFor(() => expect(client.getQueryData(["admin", "payment-notices", "shop-a", 1, 15])).toMatchObject({ bankHubLinked: false }));
    expect(screen.queryByText("OLD")).toBeNull();
    expect(bankStatusCalls()).toBe(0);
  });

  it("formats notice time explicitly in UTC+7 without inferring missing timestamps", () => {
    expect(formatPaymentNoticeTime("2026-12-18T17:00:59Z")).toBe("00:00:59 19/12/2026");
    expect(formatPaymentNoticeTime("2026-12-19T03:05:09+07:00")).toBe("03:05:09 19/12/2026");
    for (const value of [null, undefined, "", "not-a-date", "2026-12-19T03:05:09"]) expect(formatPaymentNoticeTime(value)).toBe("—");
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
    await screen.findByText("SEVQR BH1X0123456789ABCDEF thanh toan");
    const frame = await openUnlink();
    expect(screen.queryByRole("heading", { name: "Thông báo thanh toán" })).toBeNull();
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
    expect(screen.queryByRole("heading", { name: "Thông báo thanh toán" })).toBeNull();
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
    expect(await screen.findByText("SEVQR BH1X0123456789ABCDEF thanh toan")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Hủy liên kết$/ })).toBeTruthy();
    expect(screen.queryByTitle("Liên kết tài khoản SePay Bank Hub sandbox")).toBeNull();
  });

  it("shows a non-direct QR link with its warning and allows unlink", async () => {
    linkedFixture();
    connection = { enabled: true, account: { ...sampleAccount, bank_name: "OCB", qr_status: "virtual_account_required" } };
    render(<PaymentsPage />, { wrapper: QueryWrapper });
    expect(await screen.findByText(/Đã liên kết OCB/)).toBeTruthy();
    expect(screen.getByText(/Tenantify chưa hỗ trợ thanh toán QR qua VA/)).toBeTruthy();
    expect(await screen.findByText("SEVQR BH1X0123456789ABCDEF thanh toan")).toBeTruthy();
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
    expect(await screen.findByText("Tài khoản đã liên kết nhưng đang mất kết nối với ngân hàng. Chưa thể nhận thanh toán QR.")).toBeTruthy();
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
