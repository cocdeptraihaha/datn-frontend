import { expect, test, type Page } from "@playwright/test";
import {
  MOCK_MERCHANT_TOKEN,
  MOCK_STAFF_TOKEN,
  mockSessionMeta,
  seedMockSession,
} from "./support/mock-auth";
import { MOCK_APP_PORT, mockApiRoute } from "./support/mock-env";
import {
  buildCartResponse,
  expectQuoteRequest,
  increaseCartQuantityFromOne,
  installProvincesMock,
  installQuoteRoute,
} from "./support/mock-storefront";

const TENANT_APP = `http://demo-shop.localhost:${MOCK_APP_PORT}`;
const apiRoute = mockApiRoute;

const mockOrderNotifications = (page: Page) =>
  page.route(apiRoute("/admin/order-notifications"), (route) =>
    route.fulfill({
      json: {
        data: [],
        meta: { current_page: 1, last_page: 1, per_page: 5, total: 0, unread_count: 0 },
      },
    }),
  );

test("staff can enter assigned merchant sections but cannot manage members", async ({ page }) => {
  let staffApiCalled = false;
  await seedMockSession(page, { token: MOCK_STAFF_TOKEN });
  await mockOrderNotifications(page);
  await page.route(apiRoute("/auth/me"), (route) => route.fulfill({
    json: {
      data: {
        id: 2,
        name: "Demo Staff",
        email: "staff@example.test",
        is_super_admin: false,
        tenants: [{ id: "demo-shop", domains: [{ domain: "demo-shop.localhost" }], pivot: { role: "staff" } }],
      },
      meta: mockSessionMeta(),
    },
  }));
  await page.route(apiRoute("/admin/access-context"), (route) => route.fulfill({
    json: {
      data: {
        tenant: "demo-shop",
        name: "Demo Shop",
        domain: "demo-shop.localhost",
        role: "staff",
        permissions: [
          "categories.view",
          "attributes.view",
          "products.view",
          "reviews.view",
          "orders.view",
          "media.view",
          "site_pages.manage",
        ],
      },
    },
  }));
  await page.route(apiRoute("/admin/staff"), (route) => {
    staffApiCalled = true;
    return route.fulfill({ status: 403, json: { message: "Forbidden" } });
  });

  await page.goto("/admin/staff");

  await expect(page.getByText("Bạn không có quyền quản lý nhân viên.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Đơn hàng" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Nhân viên" })).toHaveCount(0);
  expect(staffApiCalled).toBe(false);
});

test("owner invites a staff member with permission groups from Merchant Admin", async ({ page }) => {
  const members = [
    {
      id: 1,
      role: "owner",
      user: { id: 1, name: "Store Owner", email: "owner@example.test" },
      permissions: null,
      groups: null,
    },
  ];
  const invitations: Array<Record<string, unknown>> = [];

  await seedMockSession(page, { token: MOCK_MERCHANT_TOKEN });
  await mockOrderNotifications(page);
  await page.route(apiRoute("/subscription"), (route) => route.fulfill({
    json: { data: null },
  }));
  await page.route(apiRoute("/auth/me"), (route) => route.fulfill({
    json: {
      data: {
        id: 1,
        name: "Store Owner",
        email: "owner@example.test",
        is_super_admin: false,
        tenants: [{ id: "demo-shop", domains: [{ domain: "demo-shop.localhost" }], pivot: { role: "owner" } }],
      },
      meta: mockSessionMeta(),
    },
  }));
  await page.route(apiRoute("/admin/access-context"), (route) => route.fulfill({
    json: { data: { tenant: "demo-shop", name: "Demo Shop", domain: "demo-shop.localhost", role: "owner", permissions: ["*"] } },
  }));
  await page.route(apiRoute("/admin/staff"), (route) => route.fulfill({
    json: { data: members },
  }));
  await page.route(apiRoute("/admin/staff/invitations"), async (route) => {
    if (route.request().method() === "POST") {
      const payload = route.request().postDataJSON();
      const invitation = {
        id: 2,
        email: payload.email,
        name: payload.name,
        status: "pending",
        groups: payload.groups,
        permissions: [],
        last_sent_at: new Date().toISOString(),
      };
      invitations.push(invitation);
      await route.fulfill({ status: 201, json: { message: "Đã gửi lời mời.", data: invitation } });
      return;
    }
    await route.fulfill({ json: { data: invitations } });
  });

  await page.goto("/admin/staff");
  await expect(page.getByRole("heading", { name: "Quản lý nhân viên" })).toBeVisible();
  await page.getByLabel("Họ tên").fill("Lan Staff");
  await page.getByLabel("Email nhận lời mời").fill("lan@example.test");
  await page.getByLabel("Đơn hàng & xử lý giao hàng").check();
  await page.getByRole("button", { name: "Gửi lời mời" }).click();

  const invitationRow = page.locator("li", { hasText: "lan@example.test" });
  await expect(invitationRow).toBeVisible();
  await expect(invitationRow.getByText("Đang chờ", { exact: true })).toBeVisible();
});

test("customer completes a storefront checkout and sees the order confirmation", async ({ page }) => {
  let cartQuantity = 1;
  let quantityUpdatePayload: Record<string, unknown> | null = null;
  const quoteRequest: {
    payload: Record<string, unknown> | null;
    sessionHeader: string | undefined;
  } = { payload: null, sessionHeader: undefined };
  let checkoutPayload: Record<string, unknown> | null = null;
  let checkoutTenantHost: string | undefined;
  let checkoutSessionHeader: string | undefined;
  let checkoutIdempotencyHeader: string | undefined;
  await page.addInitScript(() => localStorage.setItem("cart_session_id", "e2e-cart-session"));
  await installProvincesMock(page);
  const cartResponse = () => buildCartResponse({ quantity: cartQuantity });
  await page.route(apiRoute("/cart"), (route) => route.fulfill({ json: cartResponse() }));
  await page.route(apiRoute("/cart/items/10"), (route) => {
    if (route.request().method() === "PUT") {
      const body = route.request().postDataJSON() as { quantity: number };
      quantityUpdatePayload = body;
      cartQuantity = body.quantity;
      return route.fulfill({ json: cartResponse() });
    }
    return route.fulfill({ status: 405, json: { message: "Method not allowed" } });
  });
  await page.route(apiRoute("/tenant-info"), (route) => route.fulfill({
    json: { data: { name: "Demo Shop", status: "active", open_for_sales: true, notice: null } },
  }));
  await page.route(apiRoute("/checkout/sepay-bank-hub"), (route) => route.fulfill({
    json: { data: { available: false } },
  }));

  await installQuoteRoute(page, {
    getQuantity: () => cartQuantity,
    onRequest: (payload, sessionHeader) => {
      quoteRequest.payload = payload;
      quoteRequest.sessionHeader = sessionHeader;
    },
  });

  await page.route(apiRoute("/checkout"), (route) => {
    checkoutPayload = route.request().postDataJSON() as Record<string, unknown>;
    checkoutTenantHost = route.request().headers()["x-tenant-host"];
    checkoutSessionHeader = route.request().headers()["x-cart-session"];
    checkoutIdempotencyHeader = route.request().headers()["idempotency-key"];
    return route.fulfill({
      status: 201,
      json: { data: { order_number: "ORD-E2E-001" } },
    });
  });
  await page.route(apiRoute("/orders/ORD-E2E-001"), (route) => route.fulfill({
    json: {
      data: {
        order_number: "ORD-E2E-001",
        grand_total: 125000 * cartQuantity,
        customer_name: "Nguyen An",
        customer_phone: "0900000000",
        payment_method: "cod",
        shipping_address: { address: "1 Test Street", city: "Hà Nội" },
      },
    },
  }));

  await page.goto(`${TENANT_APP}/cart`);
  await expect(
    page.getByRole("heading", { name: /Giỏ hàng của bạn \(1 sản phẩm\)/ }),
  ).toBeVisible();
  await increaseCartQuantityFromOne(page);
  expect(quantityUpdatePayload).toEqual({ quantity: 2 });

  await page.getByRole("link", { name: "Tiến hành thanh toán" }).click();
  await page.waitForURL("**/checkout");
  await expect(page.getByText("E2E Product")).toBeVisible();
  await expect(page.getByText(/SL: 2 x/)).toBeVisible();
  expectQuoteRequest(quoteRequest, "e2e-cart-session");
  await page.getByPlaceholder("Nguyễn Văn A").fill("Nguyen An");
  await page.getByPlaceholder("0912345678").fill("0900000000");
  await page.getByPlaceholder("Số nhà, tên đường...").fill("1 Test Street");
  await page.locator("#address-province").selectOption("1");
  const wardInput = page.locator("#address-ward");
  await expect(wardInput).toBeEnabled();
  await wardInput.click();
  await page.locator("#address-ward-option-10").getByRole("button").click();
  const submit = page.getByRole("button", { name: "Hoàn tất đặt hàng" });
  await expect(submit).toBeEnabled();
  await submit.click();

  await expect(page).toHaveURL(`${TENANT_APP}/checkout/success?order_number=ORD-E2E-001`);
  await expect(page.getByRole("heading", { name: "Đặt hàng thành công!" })).toBeVisible();
  await expect(page.getByText("ORD-E2E-001")).toBeVisible();
  await expect(page.getByText(/250\.000/).first()).toBeVisible();
  expect(checkoutPayload).toMatchObject({
    session_id: "e2e-cart-session",
    customer_name: "Nguyen An",
    customer_phone: "0900000000",
    customer_email: null,
    notes: null,
    coupon_code: null,
    payment_method: "cod",
    quote_token: "e2e-quote-token",
    shipping_address: {
      address: "1 Test Street",
      city: "Thành phố Hà Nội",
      ward: "Phường Tràng Tiền",
      province_code: 1,
      ward_code: 10,
    },
  });
  expect(checkoutTenantHost).toBe("demo-shop.localhost");
  expect(checkoutSessionHeader).toBe("e2e-cart-session");
  expect(checkoutIdempotencyHeader).toMatch(/^co_/);
  expect(await page.evaluate(() => localStorage.getItem("cart_session_id"))).not.toBe(
    "e2e-cart-session",
  );
});

test("owner opens the store selector and switches the active store", async ({ page }) => {
  const stores = [
    { id: "shop-a", name: "Fashion Store", domain: "fashion.localhost", role: "owner", groups: null },
    { id: "shop-b", name: "Tech Accessories", domain: "tech.localhost", role: "staff", groups: ["orders"] },
  ];

  await seedMockSession(page, { token: MOCK_MERCHANT_TOKEN });
  await mockOrderNotifications(page);
  await page.route(apiRoute("/subscription"), (route) => route.fulfill({
    json: { data: null },
  }));
  await page.route(apiRoute("/auth/me"), (route) => route.fulfill({
    json: {
      data: {
        id: 1,
        name: "Store Owner",
        email: "owner@example.test",
        is_super_admin: false,
        tenants: [
          { id: "shop-a", domains: [{ domain: "fashion.localhost" }], pivot: { role: "owner" } },
          { id: "shop-b", domains: [{ domain: "tech.localhost" }], pivot: { role: "staff" } },
        ],
      },
      meta: mockSessionMeta(),
    },
  }));
  await page.route(apiRoute("/admin/access-context"), (route) => {
    const selected = route.request().headers()["x-tenant-id"];
    const store = stores.find((item) => item.id === selected) ?? stores[0];

    return route.fulfill({
      json: {
        data: {
          tenant: store.id,
          name: store.name,
          domain: store.domain,
          role: store.role,
          permissions: store.role === "owner" ? ["*"] : ["orders.view"],
          stores,
        },
      },
    });
  });

  await page.route(apiRoute("/admin/dashboard"), (route) => route.fulfill({
    json: {
      data: {
        kpis: {
          total_revenue: { value: 0, change: 0 },
          total_orders: { value: 0, change: 0 },
          total_customers: { value: 0, change: 0 },
          low_stock_items: { value: 0, change: 0 },
        },
        revenue_trend: [],
        top_products: [],
      },
    },
  }));

  await page.goto("/admin/select-store");

  await expect(page.getByRole("heading", { name: "Chọn cửa hàng" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Fashion Store/ })).toContainText("Chủ cửa hàng");
  const staffCard = page.getByRole("button", { name: /Tech Accessories/ });
  await expect(staffCard).toContainText("Nhân viên");
  await expect(staffCard).toContainText("Đơn hàng & xử lý giao hàng");

  await staffCard.click();

  await expect(page).toHaveURL(/\/admin$/);
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("tenant_id")))
    .toBe("shop-b");

  // A reload must stay on the selected shop and load that membership's scope.
  await page.reload();

  await expect(page.getByText("Tech Accessories").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Đơn hàng" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Nhân viên" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Thanh toán", exact: true })).toHaveCount(0);
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("tenant_id")))
    .toBe("shop-b");
});
