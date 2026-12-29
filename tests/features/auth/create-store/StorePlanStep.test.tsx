import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Mock } from "vitest";
import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-keys";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import api from "@/lib/api";
import { QueryWrapper } from "../../../support/test-utils";
import StorePlanStep from "@/features/auth/create-store/StorePlanStep";
import { resetOnboardingMerchantCache } from "@/features/auth/create-store/resetOnboardingMerchantCache";

const { push, writeRememberedTenant } = vi.hoisted(() => ({
  push: vi.fn(),
  writeRememberedTenant: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));

vi.mock("@/lib/useStoreStatus", () => ({
  writeRememberedTenant,
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

const get = api.get as unknown as Mock;
const post = api.post as unknown as Mock;

const planList = [
  {
    id: 1,
    name: "Starter",
    slug: "starter",
    price: "250000.00",
    interval: "month",
    features: ["Không giới hạn sản phẩm", "Tên miền phụ riêng"],
  },
  {
    id: 2,
    name: "Growth",
    slug: "growth",
    price: "590000.00",
    interval: "month",
    features: ["Tất cả tính năng Starter", "Hỗ trợ ưu tiên"],
  },
];

const trialingPayload = {
  status: "trialing",
  subscription: {
    id: 1,
    tenant_id: "shop-new",
    plan_id: 1,
    status: "trialing",
    starts_at: "2026-12-20T00:00:00Z",
    trial_ends_at: "2026-12-27T00:00:00Z",
    ends_at: "2026-12-27T00:00:00Z",
    plan: { id: 1, name: "Starter", price: "250000.00", interval: "month" },
  },
};

const activePayload = {
  status: "active",
  subscription: {
    id: 1,
    tenant_id: "shop-new",
    plan_id: 1,
    status: "active",
    starts_at: "2026-12-20T00:00:00Z",
    ends_at: "2027-01-20T00:00:00Z",
    plan: { id: 1, name: "Starter", price: "250000.00", interval: "month" },
  },
};

const mockStepGets = ({
  subscription = trialingPayload,
  plans = planList,
  pendingInvoices = [],
  history = [],
}: {
  subscription?: unknown;
  plans?: unknown;
  pendingInvoices?: unknown[];
  history?: unknown[];
} = {}) => {
  get.mockImplementation(async (url: string, config?: { params?: { status?: string } }) => {
    if (url === "/admin/subscription") {
      return { data: { data: subscription } } as never;
    }
    if (url === "/subscription/plans") {
      return { data: { data: plans } } as never;
    }
    if (url === "/subscription/invoices") {
      return {
        data: {
          data: config?.params?.status === "pending" ? pendingInvoices : history,
          meta: {
            current_page: 1,
            last_page: 1,
            per_page: 100,
            total: pendingInvoices.length,
          },
        },
      } as never;
    }
    throw new Error(`Unexpected GET ${url}`);
  });
};

const onFinish = vi.fn();

const renderStep = (tenantId = "shop-new", storeName: string | undefined = "Cửa hàng Mới") =>
  render(
    <QueryWrapper>
      <StorePlanStep tenantId={tenantId} storeName={storeName} onFinish={onFinish} />
    </QueryWrapper>,
  );

afterEach(cleanup);

describe("StorePlanStep", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    onFinish.mockReset();
    push.mockReset();
    writeRememberedTenant.mockReset();
    get.mockReset();
    post.mockReset();
  });

  it("cancels late old-shop requests instead of allowing them to repopulate cleared cache", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    let finishOldRequest: (data: unknown) => void = () => {};
    const oldResponse = new Promise((resolve) => { finishOldRequest = resolve; });
    const pending = client.fetchQuery({ queryKey: queryKeys.accessContext, queryFn: () => oldResponse }).catch(() => undefined);
    client.setQueryData(queryKeys.subscriptionState, { status: "trialing" });
    client.setQueryData(["customer", "orders"], ["unrelated"]);
    await resetOnboardingMerchantCache(client);
    finishOldRequest({ data: { tenant: "old-shop" } });
    await pending;
    await Promise.resolve();
    expect(client.getQueryData(queryKeys.accessContext)).toBeUndefined();
    expect(client.getQueryState(queryKeys.subscriptionState)?.isInvalidated).toBe(true);
    expect(client.getQueryData(["customer", "orders"])).toEqual(["unrelated"]);
  });

  it("clears the old shop's cached membership and access context before payment navigation", async () => {
    mockStepGets({ subscription: { status: "none", subscription: null } });
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: 60000, retry: false } } });
    client.setQueryData(queryKeys.authMe, { data: { tenants: [{ id: "shop-first" }] } });
    client.setQueryData(queryKeys.accessContext, { data: { tenant: "shop-first", permissions: ["*"] } });
    client.setQueryData(["admin", "dashboard"], { tenant: "shop-first" });
    client.setQueryData(["customer", "orders"], ["unrelated"]);
    push.mockImplementation(() => {
      expect(client.getQueryData(queryKeys.authMe)).toBeUndefined();
      expect(client.getQueryData(queryKeys.accessContext)).toBeUndefined();
      expect(client.getQueryData(["admin", "dashboard"])).toBeUndefined();
      expect(client.getQueryData(["customer", "orders"])).toEqual(["unrelated"]);
      expect(writeRememberedTenant).toHaveBeenLastCalledWith("shop-second");
    });
    render(<QueryClientProvider client={client}>
      <StorePlanStep tenantId="shop-second" storeName="Second Shop" onFinish={onFinish} />
    </QueryClientProvider>);
    fireEvent.click(await screen.findByRole("radio", { name: /Growth/ }));
    post.mockResolvedValue({ data: { data: { id: 42, tenant_id: "shop-second", plan_id: 2, status: "pending" } } });
    fireEvent.click(screen.getByRole("button", { name: "Thanh toán qua SePay" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/admin/subscription/invoices/42?onboarding=1"));
    expect(client.getQueryData(queryKeys.accessContext)).toBeUndefined();
  });

  it("requires an explicit paid selection for an additional shop with no subscription", async () => {
    mockStepGets({ subscription: { status: "none", subscription: null } });
    renderStep("shop-second");

    const pay = await screen.findByRole("button", { name: "Thanh toán qua SePay" });
    expect((pay as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole("button", { name: "Tiếp tục dùng thử" })).toBeNull();
    expect((screen.getByRole("radio", { name: /^Starter/ }) as HTMLInputElement).checked).toBe(false);
    expect((screen.getByRole("radio", { name: /Growth/ }) as HTMLInputElement).checked).toBe(false);
    fireEvent.click(screen.getByRole("radio", { name: /Growth/ }));
    expect((pay as HTMLButtonElement).disabled).toBe(false);
    post.mockResolvedValue({ data: { data: { id: 42, tenant_id: "shop-second", plan_id: 2, status: "pending" } } });
    fireEvent.click(pay);
    await waitFor(() => expect(post).toHaveBeenCalledWith("/subscription/invoices",
      expect.objectContaining({ tenant_id: "shop-second", plan_id: 2 }),
      { headers: { "X-Tenant-Id": "shop-second" } }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/admin/subscription/invoices/42?onboarding=1"));
    expect(onFinish).not.toHaveBeenCalled();
  });

  it("renders the heading, real plans/prices and trial + SePay actions with explicit tenant context", async () => {
    mockStepGets();
    renderStep();

    expect(
      await screen.findByRole("heading", { level: 1, name: "Chọn gói cước" }),
    ).toBeTruthy();
    expect((await screen.findAllByText("Starter")).length).toBeGreaterThan(0);
    expect(screen.getByText("Growth")).toBeTruthy();
    expect(screen.getAllByText(/250\.000/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/590\.000/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/\/ tháng/).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: "Tiếp tục dùng thử" }));
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole("button", { name: "Thanh toán qua SePay" }),
    ).toBeTruthy();

    const subscriptionCall = get.mock.calls.find(
      ([url]) => url === "/admin/subscription",
    );
    expect(subscriptionCall?.[1]).toMatchObject({
      headers: { "X-Tenant-Id": "shop-new" },
    });
    const plansCall = get.mock.calls.find(([url]) => url === "/subscription/plans");
    expect(plansCall?.[1]).toMatchObject({
      headers: { "X-Tenant-Id": "shop-new" },
    });
    expect(writeRememberedTenant).toHaveBeenCalledWith("shop-new");
    expect(post).not.toHaveBeenCalled();
  });

  it("refreshes a mounted merchant wizard after a new plan becomes available", async () => {
    mockStepGets();
    renderStep();
    await screen.findByText("Growth");
    mockStepGets({ plans: [...planList, { ...planList[1], id: 3, name: "New Plan" }] });
    focusManager.setFocused(false);
    focusManager.setFocused(true);
    expect(await screen.findByText("New Plan")).toBeTruthy();
    focusManager.setFocused(undefined);
  });

  it("sends only the selected plan and optional coupon to the server and uses the returned invoice", async () => {
    mockStepGets();
    post.mockResolvedValue({ data: { data: { id: 52, tenant_id: "shop-new", plan_id: 2, coupon_code: "DEMO10", amount: "531000.00", status: "pending" } } });
    renderStep();
    fireEvent.click(await screen.findByRole("radio", { name: /Growth/ }));
    fireEvent.change(screen.getByLabelText(/Mã giảm giá gói cước/), { target: { value: " demo10 " } });
    fireEvent.click(screen.getByRole("button", { name: "Thanh toán qua SePay" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/admin/subscription/invoices/52?onboarding=1"));
    expect(post).toHaveBeenCalledWith("/subscription/invoices", { tenant_id: "shop-new", plan_id: 2, coupon_code: "DEMO10", idempotency_key: "store-onboarding:shop-new:2" }, { headers: { "X-Tenant-Id": "shop-new" } });
  });

  it("shows the server validation error for a rejected coupon without navigating", async () => {
    mockStepGets();
    post.mockRejectedValue({ response: { status: 422, data: { message: "Invalid", errors: { coupon_code: ["Mã không áp dụng cho gói này."] } } } });
    renderStep();
    await screen.findByText("Growth");
    fireEvent.change(screen.getByLabelText(/Mã giảm giá gói cước/), { target: { value: "BADCODE" } });
    fireEvent.click(screen.getByRole("button", { name: "Thanh toán qua SePay" }));
    expect(await screen.findByText("Mã không áp dụng cho gói này.")).toBeTruthy();
    expect(push).not.toHaveBeenCalled();
  });

  it("does not silently reuse a pending invoice with a different coupon", async () => {
    mockStepGets({ pendingInvoices: [{ id: 50, tenant_id: "shop-new", plan_id: 1, status: "pending", expires_at: "2099-01-01T00:00:00Z", coupon_code: null }] });
    renderStep();
    await screen.findByText("Growth");
    fireEvent.change(screen.getByLabelText(/Mã giảm giá gói cước/), { target: { value: "DEMO10" } });
    fireEvent.click(screen.getByRole("button", { name: "Thanh toán qua SePay" }));
    expect(await screen.findByText(/hoá đơn chờ thanh toán với mã giảm giá khác/)).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it("reuses the matching pending invoice for the tenant and selected plan instead of creating a duplicate", async () => {
    const pendingInvoices = [
      {
        id: 31,
        tenant_id: "shop-other",
        plan_id: 2,
        status: "pending",
        expires_at: "2099-01-01T00:00:00Z",
      },
      {
        id: 32,
        tenant_id: "shop-new",
        plan_id: 1,
        status: "pending",
        expires_at: "2099-01-01T00:00:00Z",
      },
      {
        id: 33,
        tenant_id: "shop-new",
        plan_id: 2,
        status: "pending",
        expires_at: "2099-01-01T00:00:00Z",
      },
    ];
    mockStepGets({ pendingInvoices });
    renderStep();

    await screen.findByRole("heading", { level: 1, name: "Chọn gói cước" });
    fireEvent.click(await screen.findByRole("radio", { name: /Growth/ }));
    fireEvent.click(screen.getByRole("button", { name: "Thanh toán qua SePay" }));

    await waitFor(() =>
      expect(push).toHaveBeenCalledWith(
        "/admin/subscription/invoices/33?onboarding=1",
      ),
    );
    expect(post).not.toHaveBeenCalled();
    const invoicesCall = get.mock.calls.find(
      ([url]) => url === "/subscription/invoices",
    );
    expect(invoicesCall?.[1]).toMatchObject({
      params: {
        tenant_id: "shop-new",
        status: "pending",
        page: 1,
        per_page: 1,
        plan_id: 2,
      },
      headers: { "X-Tenant-Id": "shop-new" },
    });
    expect(writeRememberedTenant).toHaveBeenCalledWith("shop-new");
  });

  it("creates a pending invoice with explicit tenant and prevents duplicate requests while navigating", async () => {
    mockStepGets({ pendingInvoices: [] });
    let resolvePost: (value: unknown) => void = () => {};
    post.mockReturnValue(
      new Promise((resolve) => {
        resolvePost = resolve;
      }),
    );
    renderStep();

    await screen.findByRole("radio", { name: /^Starter/ });
    const payButton = screen.getByRole("button", {
      name: "Thanh toán qua SePay",
    }) as HTMLButtonElement;
    fireEvent.click(payButton);
    fireEvent.click(payButton);

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith(
      "/subscription/invoices",
      {
        tenant_id: "shop-new",
        plan_id: 1,
        idempotency_key: "store-onboarding:shop-new:1",
      },
      { headers: { "X-Tenant-Id": "shop-new" } },
    );
    await waitFor(() => expect(payButton.disabled).toBe(true));
    expect(payButton.getAttribute("aria-busy")).toBe("true");
    expect(
      screen.getByRole("button", { name: /Đang mở hoá đơn/ }),
    ).toBeTruthy();

    resolvePost({
      data: {
        data: {
          id: 77,
          tenant_id: "shop-new",
          plan_id: 1,
          status: "pending",
        },
      },
    });
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith(
        "/admin/subscription/invoices/77?onboarding=1",
      ),
    );
    expect(push).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledTimes(1);
    expect(writeRememberedTenant).toHaveBeenCalledWith("shop-new");
  });

  it("creates a fresh invoice with a deterministic retry key when the keyed onboarding invoice is terminal", async () => {
    mockStepGets({ pendingInvoices: [] });
    post
      .mockResolvedValueOnce({
        data: {
          data: { id: 10, tenant_id: "shop-new", plan_id: 1, status: "failed" },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: { id: 11, tenant_id: "shop-new", plan_id: 1, status: "pending" },
        },
      });
    renderStep();

    await screen.findByRole("radio", { name: /^Starter/ });
    fireEvent.click(screen.getByRole("button", { name: "Thanh toán qua SePay" }));

    await waitFor(() =>
      expect(push).toHaveBeenCalledWith(
        "/admin/subscription/invoices/11?onboarding=1",
      ),
    );
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[0]).toEqual([
      "/subscription/invoices",
      {
        tenant_id: "shop-new",
        plan_id: 1,
        idempotency_key: "store-onboarding:shop-new:1",
      },
      { headers: { "X-Tenant-Id": "shop-new" } },
    ]);
    expect(post.mock.calls[1]).toEqual([
      "/subscription/invoices",
      {
        tenant_id: "shop-new",
        plan_id: 1,
        idempotency_key: "store-onboarding-retry:10:shop-new:1",
      },
      { headers: { "X-Tenant-Id": "shop-new" } },
    ]);
  });

  it("treats a keyed pending invoice with a past expiry as stale and retries with the old invoice id", async () => {
    mockStepGets({ pendingInvoices: [] });
    post
      .mockResolvedValueOnce({
        data: {
          data: {
            id: 15,
            tenant_id: "shop-new",
            plan_id: 1,
            status: "pending",
            expires_at: "2000-01-01T00:00:00Z",
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: {
            id: 16,
            tenant_id: "shop-new",
            plan_id: 1,
            status: "pending",
            expires_at: "2099-01-01T00:00:00Z",
          },
        },
      });
    renderStep();

    await screen.findByRole("radio", { name: /^Starter/ });
    fireEvent.click(screen.getByRole("button", { name: "Thanh toán qua SePay" }));

    await waitFor(() =>
      expect(push).toHaveBeenCalledWith(
        "/admin/subscription/invoices/16?onboarding=1",
      ),
    );
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[1]).toEqual([
      "/subscription/invoices",
      {
        tenant_id: "shop-new",
        plan_id: 1,
        idempotency_key: "store-onboarding-retry:15:shop-new:1",
      },
      { headers: { "X-Tenant-Id": "shop-new" } },
    ]);
  });

  it("starts a fresh attempt after two previous invoices expired without reusing either payment code", async () => {
    const expired = { tenant_id: "shop-new", plan_id: 1, status: "expired" };
    mockStepGets({ history: [{ ...expired, id: 22 }] });
    post.mockResolvedValueOnce({ data: { data: { ...expired, id: 15 } } })
      .mockResolvedValueOnce({ data: { data: { ...expired, id: 23, status: "pending" } } });
    renderStep();
    await screen.findByRole("radio", { name: /^Starter/ });
    expect(post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Thanh toán qua SePay" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/admin/subscription/invoices/23?onboarding=1"));
    expect(get).toHaveBeenCalledWith("/subscription/invoices", {
      params: { tenant_id: "shop-new", plan_id: 1, page: 1, per_page: 1 },
      headers: { "X-Tenant-Id": "shop-new" },
    });
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[1][1].idempotency_key).toBe("store-onboarding-retry:22:shop-new:1");
  });

  it("does not open a stale retry invoice", async () => {
    mockStepGets({ pendingInvoices: [] });
    post
      .mockResolvedValueOnce({
        data: {
          data: { id: 20, tenant_id: "shop-new", plan_id: 1, status: "expired" },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: {
            id: 21,
            tenant_id: "shop-new",
            plan_id: 1,
            status: "pending",
            expires_at: "2000-01-01T00:00:00Z",
          },
        },
      });
    renderStep();

    await screen.findByRole("radio", { name: /^Starter/ });
    fireEvent.click(screen.getByRole("button", { name: "Thanh toán qua SePay" }));

    expect(
      await screen.findByText(
        "Hoá đơn thanh toán đã hết hạn hoặc không còn hiệu lực. Vui lòng thử lại.",
      ),
    ).toBeTruthy();
    expect(push).not.toHaveBeenCalled();
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[1]).toEqual([
      "/subscription/invoices",
      {
        tenant_id: "shop-new",
        plan_id: 1,
        idempotency_key: "store-onboarding-retry:20:shop-new:1",
      },
      { headers: { "X-Tenant-Id": "shop-new" } },
    ]);
    expect(toast.error).toHaveBeenCalledWith(
      "Hoá đơn thanh toán đã hết hạn hoặc không còn hiệu lực. Vui lòng thử lại.",
    );
  });

  it.each([
    {
      label: "tenant",
      row: { id: 30, tenant_id: "shop-other", plan_id: 1, status: "pending" },
    },
    {
      label: "plan",
      row: { id: 31, tenant_id: "shop-new", plan_id: 2, status: "pending" },
    },
  ])("does not open an invoice for a mismatched $label", async ({ row }) => {
    mockStepGets({ pendingInvoices: [] });
    post.mockResolvedValueOnce({ data: { data: row } });
    renderStep();

    await screen.findByRole("radio", { name: /^Starter/ });
    fireEvent.click(screen.getByRole("button", { name: "Thanh toán qua SePay" }));

    expect(
      await screen.findByText(
        "Hoá đơn thanh toán không khớp với cửa hàng hoặc gói cước đã chọn.",
      ),
    ).toBeTruthy();
    expect(push).not.toHaveBeenCalled();
    expect(post).toHaveBeenCalledTimes(1);
  });

  it("does not open a mismatched retry invoice after a stale keyed invoice", async () => {
    mockStepGets({ pendingInvoices: [] });
    post
      .mockResolvedValueOnce({
        data: {
          data: { id: 40, tenant_id: "shop-new", plan_id: 1, status: "failed" },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: { id: 41, tenant_id: "shop-other", plan_id: 1, status: "pending" },
        },
      });
    renderStep();

    await screen.findByRole("radio", { name: /^Starter/ });
    fireEvent.click(screen.getByRole("button", { name: "Thanh toán qua SePay" }));

    expect(
      await screen.findByText(
        "Hoá đơn thanh toán không khớp với cửa hàng hoặc gói cước đã chọn.",
      ),
    ).toBeTruthy();
    expect(push).not.toHaveBeenCalled();
    expect(post).toHaveBeenCalledTimes(2);
  });

  it("shows continue with the current paid plan instead of the trial and SePay actions", async () => {
    mockStepGets({ subscription: activePayload });
    renderStep();

    expect(
      await screen.findByRole("heading", { level: 1, name: "Chọn gói cước" }),
    ).toBeTruthy();
    const continueButton = await screen.findByRole("button", {
      name: /Tiếp tục với gói hiện tại/,
    });
    expect(screen.queryByRole("button", { name: "Tiếp tục dùng thử" })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Thanh toán qua SePay" }),
    ).toBeNull();
    expect(screen.getAllByText("Starter").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/250\.000/).length).toBeGreaterThan(0);

    fireEvent.click(continueButton);
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(post).not.toHaveBeenCalled();
    expect(
      get.mock.calls.some(([url]) => url === "/subscription/invoices"),
    ).toBe(false);
  });

  it("surfaces invoice creation errors and unlocks retry", async () => {
    mockStepGets({ pendingInvoices: [] });
    post.mockRejectedValueOnce({
      response: {
        status: 422,
        data: { message: "Không thể tạo hoá đơn lúc này." },
      },
    });
    renderStep();

    await screen.findByRole("radio", { name: /^Starter/ });
    const payButton = screen.getByRole("button", {
      name: "Thanh toán qua SePay",
    }) as HTMLButtonElement;
    fireEvent.click(payButton);

    expect(
      await screen.findByText("Không thể tạo hoá đơn lúc này."),
    ).toBeTruthy();
    expect(toast.error).toHaveBeenCalledWith("Không thể tạo hoá đơn lúc này.");
    await waitFor(() => expect(payButton.disabled).toBe(false));
    expect(push).not.toHaveBeenCalled();

    post.mockResolvedValueOnce({
      data: {
        data: { id: 88, tenant_id: "shop-new", plan_id: 1, status: "pending" },
      },
    });
    fireEvent.click(payButton);
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith(
        "/admin/subscription/invoices/88?onboarding=1",
      ),
    );
  });

  it("uses the created tenant explicitly when the active shop changes", async () => {
    mockStepGets({ pendingInvoices: [] });
    post.mockImplementation(
      async (
        _url: string,
        body: unknown,
        config: unknown,
      ): Promise<unknown> => {
        expect(body).toEqual({
          tenant_id: "shop-b",
          plan_id: 1,
          idempotency_key: "store-onboarding:shop-b:1",
        });
        expect(config).toEqual({ headers: { "X-Tenant-Id": "shop-b" } });
        return {
          data: {
            data: { id: 99, tenant_id: "shop-b", plan_id: 1, status: "pending" },
          },
        };
      },
    );
    const { rerender } = renderStep();
    await screen.findByRole("radio", { name: /^Starter/ });

    rerender(
      <QueryWrapper>
        <StorePlanStep tenantId="shop-b" onFinish={onFinish} />
      </QueryWrapper>,
    );

    const payButton = await screen.findByRole("button", {
      name: "Thanh toán qua SePay",
    });
    await waitFor(() => {
      const lastSubscriptionCall = get.mock.calls
        .filter(([url]) => url === "/admin/subscription")
        .at(-1);
      expect(lastSubscriptionCall?.[1]).toMatchObject({
        headers: { "X-Tenant-Id": "shop-b" },
      });
    });
    expect(writeRememberedTenant).toHaveBeenCalledWith("shop-b");

    fireEvent.click(payButton);
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith(
        "/admin/subscription/invoices/99?onboarding=1",
      ),
    );
    expect(post).toHaveBeenCalledTimes(1);
  });
});
