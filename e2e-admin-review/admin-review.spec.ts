import { expect, test, type Page, type Route } from "@playwright/test";
import {
  MOCK_MERCHANT_TOKEN,
  MOCK_SUPERADMIN_TOKEN,
  mockSessionMeta,
  seedMockSession,
} from "../e2e/support/mock-auth";
import { MOCK_APP_ORIGIN, MOCK_PLATFORM_ORIGIN } from "../e2e/support/mock-env";

const SHOP = "shop-a";
const APP = MOCK_APP_ORIGIN;
const PLATFORM = MOCK_PLATFORM_ORIGIN;

type Notice = {
  id: number;
  order_number: string;
  customer_name: string;
  grand_total: string;
  created_at: string | null;
  read_at: string | null;
  is_unread: boolean;
};

type Invoice = {
  id: number;
  invoice_number: string;
  amount: string;
  status: string;
  billing_start: string | null;
  billing_end: string | null;
  paid_at: string | null;
  created_at: string | null;
  tenant: { id: string; name: string } | null;
  plan: { id: number; name: string } | null;
};

type State = {
  notices: Notice[];
  readIds: number[];
  invoices: Invoice[];
  invoiceQueries: URLSearchParams[];
};

function json(route: Route, body: unknown, status = 200) {
  return fulfillJson(route, body, status);
}

function paginated(data: unknown[], meta: Record<string, unknown> = {}) {
  return {
    data,
    meta: { current_page: 1, last_page: 1, per_page: data.length, total: data.length, ...meta },
  };
}

const orderDetail = {
  id: 2,
  order_number: "ORD-NEW-2",
  customer_name: "Khách Mới",
  customer_phone: "0900000002",
  status: "open",
  financial_status: "pending",
  fulfillment_status: "unfulfilled",
  payment_method: "cod",
  uses_bank_hub: false,
  grand_total: 250000,
  subtotal: 250000,
  discount_total: 0,
  shipping_total: 0,
  created_at: "2026-12-04T03:00:00.000Z",
  shipping_address: { address: "1 Trần Phú", city: "Hà Nội" },
  items: [
    { id: 11, product_name: "Áo thử", sku: "SKU-1", price: 250000, quantity: 1, total: 250000 },
  ],
};

function initialState(): State {
  return {
    notices: [
      {
        id: 2,
        order_number: "ORD-NEW-2",
        customer_name: "Khách Mới",
        grand_total: "250000.00",
        created_at: "2026-12-04T03:00:00.000Z",
        read_at: null,
        is_unread: true,
      },
      {
        id: 1,
        order_number: "ORD-HIST-1",
        customer_name: "Khách Cũ",
        grand_total: "100000.00",
        created_at: "2026-11-01T02:00:00.000Z",
        read_at: null,
        is_unread: false,
      },
    ],
    readIds: [],
    invoices: [
      {
        id: 1,
        invoice_number: "INV-PAID-1",
        amount: "100000.00",
        status: "paid",
        billing_start: "2026-05-01",
        billing_end: "2026-05-31",
        paid_at: "2026-06-01T10:00:00.000Z",
        created_at: "2026-05-01T00:00:00.000Z",
        tenant: { id: SHOP, name: "Acme Store" },
        plan: { id: 1, name: "Pro" },
      },
      {
        id: 2,
        invoice_number: "INV-PENDING-1",
        amount: "250000.00",
        status: "pending",
        billing_start: "2026-06-01",
        billing_end: "2026-06-30",
        paid_at: null,
        created_at: "2026-06-01T00:00:00.000Z",
        tenant: { id: "shop-b", name: "Beta Store" },
        plan: { id: 1, name: "Pro" },
      },
    ],
    invoiceQueries: [],
  };
}

function corsHeaders(origin?: string | null) {
  return {
    "access-control-allow-origin": origin || "*",
    "access-control-allow-methods": "GET, POST, PUT, DELETE, OPTIONS, PATCH",
    "access-control-allow-headers": "authorization, content-type, x-tenant-id, x-tenant-host, x-cart-session",
    "access-control-allow-credentials": "true",
  };
}

async function fulfillJson(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    status,
    contentType: "application/json",
    headers: corsHeaders(route.request().headers().origin),
    body: JSON.stringify(body),
  });
}

async function installMocks(page: Page, state: State, sessionToken = MOCK_MERCHANT_TOKEN) {
  await seedMockSession(page, { token: sessionToken });
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/api/, "");
    const method = request.method();
    const origin = request.headers().origin;

    if (method === "OPTIONS") {
      return route.fulfill({ status: 204, headers: corsHeaders(origin), body: "" });
    }

    if (path === "/auth/me") {
      return json(route, {
        data: {
          id: 1,
          name: "Store Owner",
          email: "owner@example.test",
          tenants: [{ id: SHOP, domains: [{ domain: "shop-a.localhost" }] }],
        },
        meta: mockSessionMeta(),
      });
    }

    if (path === "/admin/access-context") {
      return json(route, { data: { tenant: SHOP, role: "owner", permissions: ["*"] } });
    }

    if (path === "/superadmin/access-context") {
      return json(route, {
        data: {
          role: "super_admin",
          role_label: "Quản trị viên nền tảng",
          wildcard: true,
          permissions: ["*"],
          roles_grantable: [],
          user: {
            id: 1,
            name: "Store Owner",
            email: "owner@example.test",
            is_super_admin: true,
          },
          support_access: null,
        },
      });
    }

    if (path === "/subscription") {
      return json(route, { data: null });
    }

    if (path === "/admin/order-notifications" && method === "GET") {
      const perPage = Number(url.searchParams.get("per_page") ?? 15);
      const rows = state.notices.slice(0, perPage).map((notice) => ({ ...notice }));
      return json(
        route,
        paginated(rows, {
          per_page: perPage,
          total: state.notices.length,
          unread_count: state.notices.filter((notice) => notice.is_unread).length,
        }),
      );
    }

    const readMatch = path.match(/^\/admin\/order-notifications\/(\d+)\/read$/);
    if (readMatch && method === "PUT") {
      const id = Number(readMatch[1]);
      const notice = state.notices.find((item) => item.id === id);
      if (!notice) return json(route, { message: "Not found." }, 404);
      state.readIds.push(id);
      if (notice.is_unread) {
        notice.is_unread = false;
        notice.read_at = "2026-12-04T04:00:00.000Z";
      }
      return route.fulfill({ status: 204, headers: corsHeaders(origin), body: "" });
    }

    const detailMatch = path.match(/^\/admin\/order-notifications\/(\d+)$/);
    if (detailMatch && method === "GET") {
      const notice = state.notices.find((item) => item.id === Number(detailMatch[1]));
      if (!notice) return json(route, { message: "Not found." }, 404);
      return json(route, { data: { ...notice } });
    }

    if (path === "/admin/orders" && method === "GET") {
      return json(
        route,
        paginated([orderDetail], {
          status_counts: { all: 1, open: 1, confirmed: 0, completed: 0, cancelled: 0 },
        }),
      );
    }

    if (path === "/admin/orders/2" && method === "GET") {
      return json(route, { data: orderDetail });
    }

    if (path === "/admin/invoices" && method === "GET") {
      return json(route, { data: [] });
    }

    if (path === "/superadmin/invoices" && method === "GET") {
      state.invoiceQueries.push(url.searchParams);
      const status = url.searchParams.get("status");
      const tenantId = url.searchParams.get("tenant_id");
      const rows = state.invoices.filter(
        (invoice) =>
          (!status || invoice.status === status) &&
          (!tenantId || invoice.tenant?.id === tenantId),
      );
      return json(route, paginated(rows));
    }

    return fulfillJson(route, { message: `Unmocked: ${method} ${url.pathname}` }, 404);
  });
}

test.describe("admin review: order notifications", () => {
  test("keeps historical orders visible while only new orders count as unread", async ({ page }) => {
    const state = initialState();
    await installMocks(page, state);

    await page.goto(`${APP}/admin/notifications`);

    await expect(page.getByRole("heading", { name: "Thông báo", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: /^Chưa đọc\. Đơn hàng ORD-NEW-2/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /^Đã đọc\. Đơn hàng ORD-HIST-1/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "Thông báo, 1 chưa đọc", exact: true })).toBeVisible();
  });

  test("marks a new notification read, updates the unread count, and opens the order", async ({ page }) => {
    const state = initialState();
    await installMocks(page, state);

    await page.goto(`${APP}/admin/notifications`);
    await page.getByRole("link", { name: /^Chưa đọc\. Đơn hàng ORD-NEW-2/ }).click();

    await expect(page.getByRole("heading", { name: "Đơn hàng ORD-NEW-2 đã được đặt" })).toBeVisible();
    await expect.poll(() => state.readIds).toContain(2);
    await expect(page.getByRole("button", { name: "Thông báo", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: /^Đã đọc\. Đơn hàng ORD-NEW-2/ })).toBeVisible();

    await page.getByRole("link", { name: "Xem đơn hàng" }).click();
    await expect(page.getByRole("heading", { name: "Chi Tiết Đơn: ORD-NEW-2" })).toBeVisible();
  });

  test("never marks a historical notification as read", async ({ page }) => {
    const state = initialState();
    await installMocks(page, state);

    await page.goto(`${APP}/admin/notifications?orderId=1`);

    await expect(page.getByRole("heading", { name: "Đơn hàng ORD-HIST-1 đã được đặt" })).toBeVisible();
    await page.waitForLoadState("networkidle");

    expect(state.readIds).not.toContain(1);
    await expect(page.getByRole("button", { name: "Thông báo, 1 chưa đọc", exact: true })).toBeVisible();
  });
});

test.describe("admin review: platform invoice filters", () => {
  test("filters platform invoices by status and by tenant", async ({ page }) => {
    const state = initialState();
    await installMocks(page, state, MOCK_SUPERADMIN_TOKEN);

    await page.goto(`${PLATFORM}/superadmin/invoices`);

    await expect(page.getByRole("heading", { name: "Hóa đơn nền tảng" })).toBeVisible();
    await expect(page.getByText("INV-PAID-1", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("INV-PENDING-1", { exact: true }).first()).toBeVisible();

    await page.getByLabel("Trạng thái").selectOption("paid");

    await expect(page.getByText("INV-PAID-1", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("INV-PENDING-1", { exact: true })).toHaveCount(0);
    await expect.poll(() => state.invoiceQueries.at(-1)?.get("status")).toBe("paid");

    await page.goto(`${PLATFORM}/superadmin/invoices?tenant_id=shop-b`);

    await expect(page.getByText("Đang lọc theo cửa hàng:")).toBeVisible();
    await expect(page.getByText("INV-PENDING-1", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("INV-PAID-1", { exact: true })).toHaveCount(0);
  });
});
