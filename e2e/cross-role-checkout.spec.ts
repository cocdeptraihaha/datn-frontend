import { expect, test } from "@playwright/test";

const centralApi = "http://127.0.0.1:8000/api";
const tenantApi = "http://demo-shop.localhost:8000/api";

test("staff can enter assigned merchant sections but cannot manage members", async ({ page }) => {
  let staffApiCalled = false;
  await page.route(`${centralApi}/auth/me`, (route) => route.fulfill({
    json: { user: { tenants: [{ id: "demo-shop", pivot: { role: "staff" } }] } },
  }));
  await page.route(`${centralApi}/admin/access-context`, (route) => route.fulfill({
    json: {
      tenant: "demo-shop",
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
  }));
  await page.route(`${centralApi}/admin/staff`, (route) => {
    staffApiCalled = true;
    return route.fulfill({ status: 403, json: { message: "Forbidden" } });
  });

  await page.goto("/admin/staff");

  await expect(page.getByText("Bạn không có quyền quản lý nhân viên.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Đơn hàng" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Nhân viên" })).toHaveCount(0);
  expect(staffApiCalled).toBe(false);
});

test("owner creates a staff account from Merchant Admin", async ({ page }) => {
  const members = [{ id: 1, role: "owner", user: { id: 1, name: "Store Owner", email: "owner@example.test" } }];
  await page.route(`${centralApi}/auth/me`, (route) => route.fulfill({
    json: { user: { tenants: [{ id: "demo-shop", pivot: { role: "owner" } }] } },
  }));
  await page.route(`${centralApi}/admin/access-context`, (route) => route.fulfill({
    json: { tenant: "demo-shop", role: "owner", permissions: ["*"] },
  }));
  await page.route(`${centralApi}/admin/staff`, async (route) => {
    if (route.request().method() === "POST") {
      const payload = route.request().postDataJSON();
      members.push({
        id: 2,
        role: "staff",
        user: { id: 2, name: payload.name, email: payload.email },
      });
      await route.fulfill({ status: 201, json: { staff: members[1] } });
      return;
    }
    await route.fulfill({ json: { staff: members } });
  });

  await page.goto("/admin/staff");
  await expect(page.getByRole("heading", { name: "Quản lý nhân viên" })).toBeVisible();
  await page.getByLabel("Họ tên").fill("Lan Staff");
  await page.getByLabel("Email đăng nhập").fill("lan@example.test");
  await page.getByLabel("Mật khẩu tạm (tối thiểu 8 ký tự)").fill("initial-pass-123");
  await page.getByRole("button", { name: "Tạo nhân viên" }).click();

  await expect(page.getByText("lan@example.test")).toBeVisible();
  await expect(page.getByText("staff", { exact: true })).toBeVisible();
});

test("customer completes a storefront checkout and sees the order confirmation", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("cart_session_id", "e2e-cart-session"));
  await page.route(`${tenantApi}/cart`, (route) => route.fulfill({
    json: {
      cart: {
        items: [{
          id: 10,
          variant_id: 20,
          quantity: 1,
          variant: {
            id: 20,
            sku: "E2E-SKU",
            price: 125000,
            stock_quantity: 4,
            product: {
              id: 30,
              name: "E2E Product",
              slug: "e2e-product",
              thumbnail: { media: { file_url: "/favicon.ico" } },
            },
          },
        }],
      },
    },
  }));
  await page.route(`${tenantApi}/checkout`, (route) => route.fulfill({
    status: 201,
    json: { order: { order_number: "ORD-E2E-001" } },
  }));
  await page.route(`${tenantApi}/orders/ORD-E2E-001`, (route) => route.fulfill({
    json: {
      order: {
        order_number: "ORD-E2E-001",
        grand_total: 125000,
        customer_name: "Nguyen An",
        customer_phone: "0900000000",
        payment_method: "cod",
        shipping_address: { address: "1 Test Street", city: "Hà Nội" },
      },
    },
  }));

  await page.goto("http://demo-shop.localhost:3000/checkout");
  await expect(page.getByText("E2E Product")).toBeVisible();
  await page.getByPlaceholder("Nguyễn Văn A").fill("Nguyen An");
  await page.getByPlaceholder("0912345678").fill("0900000000");
  await page.getByPlaceholder("Số nhà, tên đường, phường/xã...").fill("1 Test Street");
  await page.getByRole("button", { name: "Hoàn tất đặt hàng" }).click();

  await expect(page.getByRole("heading", { name: "Đặt hàng thành công!" })).toBeVisible();
  await expect(page.getByText("ORD-E2E-001")).toBeVisible();
});

test("owner opens the store selector and switches the active store", async ({ page }) => {
  const stores = [
    { id: "shop-a", name: "Fashion Store", domain: "fashion.localhost", role: "owner" },
    { id: "shop-b", name: "Tech Accessories", domain: "tech.localhost", role: "staff" },
  ];

  await page.route(`${centralApi}/auth/me`, (route) => route.fulfill({
    json: {
      user: {
        tenants: [
          { id: "shop-a", domains: [{ domain: "fashion.localhost" }] },
          { id: "shop-b", domains: [{ domain: "tech.localhost" }] },
        ],
      },
    },
  }));
  await page.route(`${centralApi}/admin/access-context`, (route) => {
    const selected = route.request().headers()["x-tenant-id"];
    const store = stores.find((item) => item.id === selected) ?? stores[0];

    return route.fulfill({
      json: {
        tenant: store.id,
        name: store.name,
        domain: store.domain,
        role: store.role,
        permissions: ["*"],
        stores,
      },
    });
  });
  await page.route(`${centralApi}/admin/dashboard`, (route) => route.fulfill({
    json: {
      kpis: {
        total_revenue: { value: 0, change: 0 },
        total_orders: { value: 0, change: 0 },
        total_customers: { value: 0, change: 0 },
        low_stock_items: { value: 0, change: 0 },
      },
      revenue_trend: [],
      top_products: [],
    },
  }));

  await page.goto("/admin/select-store");

  await expect(page.getByRole("heading", { name: "Chọn cửa hàng" })).toBeVisible();
  await expect(page.getByText("Fashion Store")).toBeVisible();
  await expect(page.getByText("Tech Accessories")).toBeVisible();
  await expect(page.getByText("Quản lý cửa hàng")).toBeVisible();
  await expect(page.getByText("Nhân viên bán hàng")).toBeVisible();

  await page.getByRole("button", { name: /Tech Accessories/ }).click();

  await expect(page).toHaveURL(/\/admin$/);
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("tenant_id")))
    .toBe("shop-b");
});
