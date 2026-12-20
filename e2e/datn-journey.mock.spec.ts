import { expect, test, type Page, type Request } from "@playwright/test";
import {
  MOCK_MERCHANT_TOKEN,
  mockSessionMeta,
} from "./support/mock-auth";
import {
  MOCK_API_ORIGIN,
  MOCK_APP_ORIGIN,
  MOCK_APP_PORT,
  mockApiRoute,
} from "./support/mock-env";

const APP_PORT = MOCK_APP_PORT;
const APP = MOCK_APP_ORIGIN;
const apiRoute = mockApiRoute;
const MERCHANT_TOKEN = MOCK_MERCHANT_TOKEN;
const PASSWORD = "secret-pass-123";
const INVOICE_ID = 701;
const INVOICE_NUMBER = "INV-E2E-MOCK-701";

type CapturedRequest = {
  method: string;
  url: string;
  headers: Record<string, string>;
  postData: string | null;
  body?: unknown;
};

type StoreRequestRecord = CapturedRequest & { status: number };

const capture = (request: Request, body?: unknown): CapturedRequest => ({
  method: request.method(),
  url: request.url(),
  headers: request.headers(),
  postData: request.postData(),
  ...(body === undefined ? {} : { body }),
});

const starterPlan = {
  id: 1,
  name: "Starter",
  slug: "starter",
  price: 250000,
  interval: "month",
  features: [] as string[],
};

const initialHomeData = () => ({
  content: [
    {
      type: "HeroSection",
      props: {
        id: "hero-home-1",
        eyebrow: "Bộ sưu tập mới",
        title: "Phong cách của riêng bạn",
        description: "Khám phá các sản phẩm mới nhất tại cửa hàng.",
        buttonLabel: "Xem sản phẩm",
        buttonHref: "/collections/all",
        image: null,
      },
    },
  ],
  root: { props: { title: "Trang chủ" } },
});

async function installMerchantOnboardingMocks(
  page: Page,
  options: { stamp: string; failFirstPublish?: boolean },
) {
  const { stamp } = options;
  const failFirstPublish = options.failFirstPublish === true;
  const merchantEmail = `e2e-mock-${stamp}@example.test`;
  const storeName = `E2E Mock Shop ${stamp}`;
  const shopSlug = `e2emock${stamp}`;
  const shopOrigin = `http://${shopSlug}.localhost:${APP_PORT}`;
  const trialEndsAt = new Date(Date.now() + 7 * 86400000).toISOString();

  let registered: { name: string; email: string; password: string } | null = null;
  let accessToken: string | null = null;
  let trialed = false;
  let createdTenantId: string | null = null;
  const tenants: Array<{ id: string; names: Array<{ domain: string }> }> = [];

  const trialRequests: CapturedRequest[] = [];
  const storeRequests: StoreRequestRecord[] = [];
  const invoiceListRequests: CapturedRequest[] = [];
  const invoiceCreateRequests: CapturedRequest[] = [];
  const invoiceDetailRequests: CapturedRequest[] = [];
  const invoiceSimulateRequests: CapturedRequest[] = [];
  const accessContextRequests: CapturedRequest[] = [];
  const sitePageGetRequests: CapturedRequest[] = [];
  const draftSaveRequests: CapturedRequest[] = [];
  const publishRequests: CapturedRequest[] = [];

  let draftVersion = 1;
  let draftData: unknown = initialHomeData();
  let publishedVersion = 1;
  let failNextPublish = failFirstPublish;
  let invoicePaid = false;

  const subscriptionData = () =>
    trialed
      ? {
          status: "trialing",
          plan: starterPlan,
          is_trial: true,
          trial_ends_at: trialEndsAt,
          trial_days: 7,
          ends_at: trialEndsAt,
          days_remaining: 7,
          trial_available: false,
          can_create_store: true,
          can_provision_new_store: true,
        }
      : {
          status: "none",
          plan: null,
          is_trial: false,
          trial_ends_at: null,
          trial_days: 7,
          ends_at: null,
          days_remaining: null,
          trial_available: true,
          can_create_store: false,
          can_provision_new_store: false,
        };

  const userPayload = () => ({
    data: {
      id: 1,
      name: registered?.name ?? "E2E Mock Merchant",
      email: registered?.email ?? merchantEmail,
      is_super_admin: false,
      tenants: tenants.map((tenant) => ({
        id: tenant.id,
        domains: tenant.names,
        pivot: { role: "owner" },
      })),
    },
  });

  const adminPage = (extra: Record<string, unknown> = {}) => ({
    slug: "home",
    title: "Trang chủ",
    page_type: "home",
    draft_data: draftData,
    draft_version: draftVersion,
    published_version: publishedVersion,
    published_at: publishedVersion ? new Date().toISOString() : null,
    updated_at: new Date().toISOString(),
    has_unpublished_changes: publishedVersion !== draftVersion,
    unpublished_changes: [],
    ...extra,
  });

  const invoiceDetail = (paid: boolean) => {
    const tenantId = createdTenantId ?? shopSlug;
    const base = {
      id: INVOICE_ID,
      invoice_number: INVOICE_NUMBER,
      tenant_id: tenantId,
      plan_id: starterPlan.id,
      subtotal: "250000.00",
      discount_amount: "0.00",
      amount: "250000.00",
      refunded_amount: "0.00",
      currency: "VND",
      coupon_code: null,
      environment: "sandbox",
      expires_at: "2099-12-31T10:00:00Z",
      created_at: "2026-12-20T09:00:00Z",
      billing_start: "2026-12-20",
      billing_end: "2027-01-20",
      plan: { id: starterPlan.id, name: starterPlan.name },
      tenant: { id: tenantId, name: storeName },
      reconciliation: null,
    };

    if (paid) {
      return {
        ...base,
        status: "paid",
        paid_at: "2026-12-20T10:15:00Z",
        can_simulate: false,
        can_download_pdf: true,
        payment_instructions_available: null,
        payment_instructions: null,
      };
    }

    return {
      ...base,
      status: "pending",
      paid_at: null,
      can_simulate: true,
      can_download_pdf: false,
      payment_instructions_available: true,
      payment_instructions: {
        environment: "sandbox",
        amount: "250000.00",
        currency: "VND",
        reference: INVOICE_NUMBER,
        expires_at: "2099-12-31T10:00:00Z",
        qr_url: null,
        transfer_content: INVOICE_NUMBER,
        note: "Chuyển khoản đúng số tiền và nội dung.",
        bank: {
          bank_bin: "970422",
          bank_name: "Ngân hàng Demo E2E",
          account_number: "0000000001",
          account_holder: "DATN E2E",
        },
      },
    };
  };

  const routeApi = async (path: string, handler: Parameters<Page["route"]>[1]) => {
    await page.route(apiRoute(path), handler);
  };

  await routeApi("/auth/register/otp", (route) => {
    const body = route.request().postDataJSON() as {
      name: string;
      email: string;
      password: string;
      password_confirmation: string;
    };
    if (!body.name || !body.email || !body.password) {
      return route.fulfill({
        status: 422,
        json: {
          message: "The given data was invalid.",
          errors: { email: ["Dữ liệu đăng ký không hợp lệ."] },
        },
      });
    }
    return route.fulfill({
      json: { message: "Mã xác minh đã được gửi tới email." },
    });
  });

  await routeApi("/auth/register", (route) => {
    const body = route.request().postDataJSON() as {
      name: string;
      email: string;
      password: string;
      otp: string;
    };
    if (body.otp !== "123456") {
      return route.fulfill({
        status: 422,
        json: {
          message: "The given data was invalid.",
          errors: { otp: ["Mã xác minh không hợp lệ hoặc đã hết hạn."] },
        },
      });
    }
    registered = { name: body.name, email: body.email, password: body.password };
    accessToken = MERCHANT_TOKEN;
    return route.fulfill({
      status: 201,
      json: {
        data: { id: 1, name: body.name, email: body.email },
        meta: mockSessionMeta({ token: MERCHANT_TOKEN }),
      },
    });
  });

  await routeApi("/auth/login", (route) => {
    const body = route.request().postDataJSON() as { email: string; password: string };
    if (!registered || body.email !== registered.email || body.password !== registered.password) {
      return route.fulfill({
        status: 422,
        json: { message: "Invalid credentials", errors: { email: ["Sai thông tin đăng nhập."] } },
      });
    }
    accessToken = MERCHANT_TOKEN;
    return route.fulfill({
      json: { ...userPayload(), meta: mockSessionMeta({ token: accessToken }) },
    });
  });

  await routeApi("/auth/me", (route) =>
    accessToken
      ? route.fulfill({ json: { ...userPayload(), meta: mockSessionMeta() } })
      : route.fulfill({ status: 401, json: { message: "Unauthenticated." } }),
  );

  await routeApi("/auth/logout", (route) => {
    accessToken = null;
    return route.fulfill({ json: { message: "Logged out successfully." } });
  });

  await routeApi("/subscription/plans", (route) =>
    route.fulfill({ json: { data: [starterPlan] } }),
  );

  await routeApi("/subscription", (route) =>
    route.fulfill({ json: { data: subscriptionData() } }),
  );

  await routeApi("/subscription/trial", (route) => {
    trialRequests.push(capture(route.request()));
    if (trialed) {
      return route.fulfill({
        status: 422,
        json: {
          message: "Tài khoản đã sử dụng gói dùng thử trước đó.",
          errors: { subscription: ["Tài khoản đã sử dụng gói dùng thử trước đó."] },
        },
      });
    }
    trialed = true;
    return route.fulfill({
      status: 201,
      json: {
        message: "Đã bắt đầu dùng thử miễn phí 7 ngày.",
        data: { id: 10, status: "trialing" },
        meta: subscriptionData(),
      },
    });
  });

  await routeApi("/auth/stores", (route) => {
    const request = route.request();
    const body = request.postDataJSON() as {
      domain: string;
      store_id?: string;
      store_name: string;
    };
    if (body.domain === "bep-nha") {
      storeRequests.push({ ...capture(request, body), status: 422 });
      return route.fulfill({
        status: 422,
        json: {
          message: "Tên miền này đã có người sử dụng. Vui lòng chọn tên khác.",
          errors: { domain: ["Tên miền này đã có người sử dụng. Vui lòng chọn tên khác."] },
        },
      });
    }
    createdTenantId = body.domain;
    tenants.push({ id: body.domain, names: [{ domain: `${body.domain}.localhost` }] });
    storeRequests.push({ ...capture(request, body), status: 201 });
    return route.fulfill({
      status: 201,
      json: {
        data: { id: body.domain, status: "active" },
        meta: { store_url: `http://${body.domain}.localhost:${APP_PORT}` },
      },
    });
  });

  await routeApi("/admin/site-pages/home", (route) => {
    sitePageGetRequests.push(capture(route.request()));
    return route.fulfill({ json: { data: adminPage() } });
  });

  await routeApi("/admin/site-pages/home/draft", (route) => {
    draftSaveRequests.push(capture(route.request()));
    const body = route.request().postDataJSON() as { data: unknown; expected_version: number };
    expect(body.expected_version).toBe(draftVersion);
    draftVersion += 1;
    draftData = body.data;
    return route.fulfill({ json: { data: adminPage() } });
  });

  await routeApi("/admin/site-pages/home/publish", (route) => {
    publishRequests.push(capture(route.request()));
    if (failNextPublish) {
      failNextPublish = false;
      return route.fulfill({ status: 500, json: { message: "Publish failed" } });
    }
    const body = route.request().postDataJSON() as { expected_version?: number };
    if (typeof body.expected_version === "number") {
      expect(body.expected_version).toBe(draftVersion);
    }
    publishedVersion = draftVersion;
    return route.fulfill({ json: { data: adminPage() } });
  });

  await routeApi("/admin/access-context", (route) => {
    accessContextRequests.push(capture(route.request()));
    const tenantId = tenants[0]?.id ?? shopSlug;
    return route.fulfill({
      json: {
        data: {
          tenant: tenantId,
          name: storeName,
          domain: `${tenantId}.localhost`,
          role: "owner",
          permissions: ["*"],
          stores: [
            {
              id: tenantId,
              name: storeName,
              domain: `${tenantId}.localhost`,
              role: "owner",
              groups: null,
            },
          ],
          tenant_status: "active",
          can_write: true,
        },
      },
    });
  });

  await routeApi("/admin/subscription", (route) =>
    route.fulfill({
      json: {
        data: {
          status: trialed ? "trialing" : "none",
          subscription: trialed
            ? {
                id: 99,
                tenant_id: tenants[0]?.id ?? shopSlug,
                status: "trialing",
                plan_id: starterPlan.id,
                plan: starterPlan,
                trial_ends_at: trialEndsAt,
              }
            : null,
        },
      },
    }),
  );

  await routeApi("/subscription/invoices", (route) => {
    const request = route.request();
    if (request.method() === "GET") {
      invoiceListRequests.push(capture(request));
      return route.fulfill({
        json: {
          data: [],
          meta: { current_page: 1, last_page: 1, per_page: 100, total: 0 },
        },
      });
    }
    const body = request.postDataJSON() as {
      tenant_id?: string;
      plan_id?: number;
      idempotency_key?: string;
    };
    invoiceCreateRequests.push(capture(request, body));
    return route.fulfill({
      status: 201,
      json: { data: invoiceDetail(invoicePaid) },
    });
  });

  await routeApi(`/subscription/invoices/${INVOICE_ID}`, (route) => {
    invoiceDetailRequests.push(capture(route.request()));
    return route.fulfill({ json: { data: invoiceDetail(invoicePaid) } });
  });

  await routeApi(`/subscription/invoices/${INVOICE_ID}/simulate`, (route) => {
    invoiceSimulateRequests.push(capture(route.request()));
    invoicePaid = true;
    return route.fulfill({
      status: 202,
      json: {
        data: {
          invoice_id: INVOICE_ID,
          accepted: true,
          duplicate: false,
          simulation_state: "accepted",
          simulation_reference: "SIM-E2E-001",
        },
      },
    });
  });

  await routeApi("/admin/dashboard", (route) =>
    route.fulfill({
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
    }),
  );

  await routeApi("/admin/order-notifications", (route) =>
    route.fulfill({
      json: {
        data: [],
        meta: { current_page: 1, last_page: 1, per_page: 5, total: 0, unread_count: 0 },
      },
    }),
  );

  return {
    merchantEmail,
    storeName,
    shopSlug,
    shopOrigin,
    password: PASSWORD,
    get trialRequests() {
      return trialRequests;
    },
    get storeRequests() {
      return storeRequests;
    },
    get storeCreateStatuses() {
      return storeRequests.map((request) => request.status);
    },
    get invoiceListRequests() {
      return invoiceListRequests;
    },
    get invoiceCreateRequests() {
      return invoiceCreateRequests;
    },
    get invoiceDetailRequests() {
      return invoiceDetailRequests;
    },
    get invoiceSimulateRequests() {
      return invoiceSimulateRequests;
    },
    get accessContextRequests() {
      return accessContextRequests;
    },
    get sitePageGetRequests() {
      return sitePageGetRequests;
    },
    get draftSaveRequests() {
      return draftSaveRequests;
    },
    get publishRequests() {
      return publishRequests;
    },
    get draftVersion() {
      return draftVersion;
    },
    get publishedVersion() {
      return publishedVersion;
    },
  };
}

async function registerMerchantByOtp(page: Page, merchantEmail: string) {
  await page.goto(`${APP}/auth/register`);
  await page.locator("#name").fill("E2E Mock Merchant");
  await page.locator("#email").fill(merchantEmail);
  await page.locator("#password").fill(PASSWORD);
  await page.locator("#password_confirmation").fill(PASSWORD);
  await page.getByRole("button", { name: "Gửi mã xác minh" }).click();
  await expect(page.locator("#otp")).toBeVisible({ timeout: 15_000 });
  await page.locator("#otp").fill("123456");
  await page.getByRole("button", { name: "Tạo tài khoản" }).click();
  await page.waitForURL("**/auth/create-store", { timeout: 15_000 });
  await expect(
    page.getByRole("heading", { name: "Thiết lập cửa hàng của bạn" }),
  ).toBeVisible();
}

const themeKits = [
  { id: "minimal", name: "Tối giản" },
  { id: "fashion", name: "Thời trang" },
  { id: "modern", name: "Hiện đại" },
];

async function expectThemePreviews(page: Page, storeName: string) {
  for (const kit of themeKits) {
    await page.locator(`label[for="theme-kit-${kit.id}"]`).click();
    await expect(page.locator(`#theme-kit-${kit.id}`)).toBeChecked();
    await expect(page.getByRole("heading", { name: `Xem trước · ${kit.name}` })).toBeVisible();
    await expect(
      page.getByRole("img", { name: `Xem trước giao diện ${kit.name} cho ${storeName}` }),
    ).toBeVisible();
  }
  await page.locator('label[for="theme-kit-modern"]').click();
  await expect(page.locator("#theme-kit-modern")).toBeChecked();
}

test("merchant onboarding mock journey: OTP to create-store, automatic trial, theme retry and plan step", async ({
  page,
}) => {
  const harness = await installMerchantOnboardingMocks(page, {
    stamp: "trial1",
    failFirstPublish: true,
  });

  await test.step("register by OTP, land on create-store and reload without starting trial", async () => {
    await registerMerchantByOtp(page, harness.merchantEmail);
    expect(await page.evaluate(() => localStorage.getItem("access_token"))).toBe(MERCHANT_TOKEN);
    expect(harness.trialRequests).toHaveLength(0);

    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Thiết lập cửa hàng của bạn" }),
    ).toBeVisible({ timeout: 15_000 });
    expect(harness.trialRequests).toHaveLength(0);
  });

  await test.step("wizard validates subdomains, starts trial once and retries failed theme publish", async () => {
    const next = page.getByRole("button", { name: "Tiếp tục: Chọn giao diện" });
    await page.locator("#store_name").fill(harness.storeName);
    await page.locator("#domain").fill("ab");
    await next.click();
    await expect(page.locator("#domain-error")).toContainText("ít nhất 3 ký tự");
    await page.locator("#domain").fill("www");
    await next.click();
    await expect(page.locator("#domain-error")).toContainText("tên miền hệ thống");

    await page.locator("#domain").fill("bep-nha");
    await next.click();
    await expect(page.getByRole("heading", { name: "Chọn giao diện ban đầu" })).toBeVisible();
    await page.getByRole("button", { name: "Tiếp tục: Xem lại" }).click();
    await expect(page.getByRole("heading", { name: "Xem lại thông tin cửa hàng" })).toBeVisible();
    await page.getByRole("button", { name: "Tạo cửa hàng ngay" }).click();
    await expect(page.locator("#domain-error")).toContainText("đã có người sử dụng", {
      timeout: 15_000,
    });
    await expect(
      page.getByRole("heading", { name: "Thiết lập cửa hàng của bạn" }),
    ).toBeVisible();
    expect(harness.trialRequests).toHaveLength(1);
    expect(harness.storeCreateStatuses).toEqual([422]);

    await page.locator("#domain").fill(harness.shopSlug);
    await next.click();
    await expect(page.getByRole("heading", { name: "Chọn giao diện ban đầu" })).toBeVisible();
    await expectThemePreviews(page, harness.storeName);
    await page.getByRole("button", { name: "Tiếp tục: Xem lại" }).click();
    await expect(page.getByRole("heading", { name: "Xem lại thông tin cửa hàng" })).toBeVisible();
    await page.getByRole("button", { name: "Tạo cửa hàng ngay" }).click();

    await expect(page.getByRole("heading", { name: "Cửa hàng đã được tạo" })).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByText(/chưa thiết lập xong giao diện trang chủ/)).toBeVisible();
    await page.getByRole("button", { name: "Thử lại thiết lập giao diện" }).click();

    await expect(page.getByRole("heading", { name: "Chọn gói cước" })).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByRole("button", { name: "Tiếp tục dùng thử" })).toBeEnabled({
      timeout: 30_000,
    });
    await expect(page.locator("#store-plan-1")).toBeChecked();
    expect(harness.trialRequests).toHaveLength(1);
    expect(harness.storeCreateStatuses).toEqual([422, 201]);
    expect(harness.storeRequests.map((request) => (request.body as { domain: string }).domain)).toEqual(
      ["bep-nha", harness.shopSlug],
    );
    expect(harness.draftVersion).toBe(2);
    expect(harness.publishedVersion).toBe(2);
    expect(harness.draftSaveRequests).toHaveLength(1);
    expect(harness.publishRequests).toHaveLength(2);
    expect(harness.sitePageGetRequests).toHaveLength(2);
    expect(await page.evaluate(() => localStorage.getItem("tenant_id"))).toBe(harness.shopSlug);
    await expect(page).toHaveURL(/\/auth\/create-store\?resume=plan$/);
  });

  await test.step("refresh resumes the plan step without repeating store or theme requests", async () => {
    const storeCount = harness.storeRequests.length;
    const trialCount = harness.trialRequests.length;
    const fetchCount = harness.sitePageGetRequests.length;
    const publishCount = harness.publishRequests.length;

    await page.reload();
    await expect(page.getByRole("heading", { name: "Chọn gói cước" })).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByRole("button", { name: "Tiếp tục dùng thử" })).toBeEnabled({
      timeout: 30_000,
    });
    await expect(page.locator("#store-plan-1")).toBeChecked();
    expect(harness.storeRequests).toHaveLength(storeCount);
    expect(harness.trialRequests).toHaveLength(trialCount);
    expect(harness.sitePageGetRequests).toHaveLength(fetchCount);
    expect(harness.publishRequests).toHaveLength(publishCount);
    expect(await page.evaluate(() => localStorage.getItem("tenant_id"))).toBe(harness.shopSlug);
  });

  await test.step("trial finish enters admin, logout, re-login and reload", async () => {
    await page.getByRole("button", { name: "Tiếp tục dùng thử" }).click();
    await page.waitForURL("**/admin", { timeout: 30_000 });
    await expect(page.getByRole("heading", { name: "Tổng quan cửa hàng" })).toBeVisible({
      timeout: 30_000,
    });
    expect(harness.invoiceCreateRequests).toHaveLength(0);
    expect(harness.accessContextRequests.length).toBeGreaterThanOrEqual(1);
    expect(
      harness.accessContextRequests.every(
        (request) => request.headers["x-tenant-id"] === harness.shopSlug,
      ),
    ).toBe(true);

    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await page.waitForURL("**/auth/login", { timeout: 15_000 });
    expect(await page.evaluate(() => localStorage.getItem("access_token"))).toBeNull();

    await page.locator("#email").fill(harness.merchantEmail);
    await page.locator("#password").fill(harness.password);
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await page.waitForURL("**/admin", { timeout: 30_000 });
    await expect(page.getByRole("heading", { name: "Tổng quan cửa hàng" })).toBeVisible({
      timeout: 30_000,
    });
    await page.reload();
    await expect(page.getByRole("heading", { name: "Tổng quan cửa hàng" })).toBeVisible({
      timeout: 30_000,
    });
  });
});

test("merchant onboarding mock journey: SePay sandbox invoice onboarding, simulation and finish to admin", async ({
  page,
}) => {
  const harness = await installMerchantOnboardingMocks(page, { stamp: "paid1" });

  await test.step("register by OTP and land on create-store", async () => {
    await registerMerchantByOtp(page, harness.merchantEmail);
    expect(await page.evaluate(() => localStorage.getItem("access_token"))).toBe(MERCHANT_TOKEN);
  });

  await test.step("creates a store and loads the plan step", async () => {
    await page.locator("#store_name").fill(harness.storeName);
    await expect(page.locator("#domain")).not.toHaveValue("");
    await page.locator("#domain").fill(harness.shopSlug);
    await page.getByRole("button", { name: "Tiếp tục: Chọn giao diện" }).click();
    await expect(page.getByRole("heading", { name: "Chọn giao diện ban đầu" })).toBeVisible();
    await page.locator('label[for="theme-kit-fashion"]').click();
    await page.getByRole("button", { name: "Tiếp tục: Xem lại" }).click();
    await expect(page.getByRole("heading", { name: "Xem lại thông tin cửa hàng" })).toBeVisible();
    await page.getByRole("button", { name: "Tạo cửa hàng ngay" }).click();

    await expect(page.getByRole("heading", { name: "Chọn gói cước" })).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByRole("button", { name: "Tiếp tục dùng thử" })).toBeEnabled({
      timeout: 30_000,
    });
    await expect(page.locator("#store-plan-1")).toBeChecked();
    expect(harness.trialRequests).toHaveLength(1);
    expect(harness.storeCreateStatuses).toEqual([201]);
    expect(harness.draftVersion).toBe(2);
    expect(harness.publishedVersion).toBe(2);
  });

  await test.step("Thanh toán qua SePay opens an onboarding invoice for the same tenant and plan", async () => {
    await page.getByRole("button", { name: "Thanh toán qua SePay" }).click();
    await page.waitForURL(
      (url) =>
        url.pathname === `/admin/subscription/invoices/${INVOICE_ID}` &&
        url.searchParams.get("onboarding") === "1",
      { timeout: 30_000 },
    );
    await expect(page.getByRole("heading", { level: 1, name: "Hóa đơn dịch vụ" })).toBeVisible();
    await expect(page.getByText(INVOICE_NUMBER).first()).toBeVisible();
    await expect(page.getByText("Chờ thanh toán", { exact: true }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: /Chọn gói cước/ })).toHaveAttribute(
      "href",
      "/auth/create-store?resume=plan",
    );

    expect(harness.invoiceListRequests.length).toBeGreaterThanOrEqual(1);
    const listRequest = harness.invoiceListRequests[0];
    expect(listRequest.method).toBe("GET");
    const listUrl = new URL(listRequest.url);
    expect(`${listUrl.origin}${listUrl.pathname}`).toBe(`${MOCK_API_ORIGIN}/subscription/invoices`);
    expect(listUrl.searchParams.get("tenant_id")).toBe(harness.shopSlug);
    expect(listUrl.searchParams.get("status")).toBe("pending");
    expect(listRequest.headers["x-tenant-id"]).toBe(harness.shopSlug);

    expect(harness.invoiceCreateRequests).toHaveLength(1);
    const createRequest = harness.invoiceCreateRequests[0];
    expect(createRequest.method).toBe("POST");
    expect(createRequest.url).toBe(`${MOCK_API_ORIGIN}/subscription/invoices`);
    expect(createRequest.headers["x-tenant-id"]).toBe(harness.shopSlug);
    expect(createRequest.headers["authorization"]).toBe(`Bearer ${MERCHANT_TOKEN}`);
    expect(createRequest.body).toEqual({
      tenant_id: harness.shopSlug,
      plan_id: 1,
      idempotency_key: `store-onboarding:${harness.shopSlug}:1`,
    });

    expect(harness.invoiceDetailRequests.length).toBeGreaterThanOrEqual(1);
    expect(
      harness.invoiceDetailRequests.every(
        (request) => request.headers["x-tenant-id"] === harness.shopSlug,
      ),
    ).toBe(true);
    expect(harness.accessContextRequests.length).toBeGreaterThanOrEqual(1);
    expect(
      harness.accessContextRequests.every(
        (request) => request.headers["x-tenant-id"] === harness.shopSlug,
      ),
    ).toBe(true);
    expect(await page.evaluate(() => localStorage.getItem("tenant_id"))).toBe(harness.shopSlug);
  });

  await test.step("mock simulation confirms payment, refresh keeps finish link and returns to admin", async () => {
    await page.getByRole("button", { name: "Giả lập thanh toán" }).click();
    await expect(page.getByText("Thanh toán thành công")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole("heading", { name: "Hóa đơn đã thanh toán" })).toBeVisible();

    expect(harness.invoiceSimulateRequests).toHaveLength(1);
    const simulateRequest = harness.invoiceSimulateRequests[0];
    expect(simulateRequest.method).toBe("POST");
    expect(simulateRequest.url).toBe(
      `${MOCK_API_ORIGIN}/subscription/invoices/${INVOICE_ID}/simulate`,
    );
    expect(simulateRequest.headers["x-tenant-id"]).toBe(harness.shopSlug);
    expect(simulateRequest.headers["authorization"]).toBe(`Bearer ${MERCHANT_TOKEN}`);
    expect(simulateRequest.postData ?? "").toBe("");
    expect(harness.invoiceDetailRequests.length).toBeGreaterThanOrEqual(2);
    await expect(page.getByRole("link", { name: /Hoàn tất thiết lập/ })).toHaveAttribute(
      "href",
      "/admin",
    );

    const detailCountBeforeReload = harness.invoiceDetailRequests.length;
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Hóa đơn dịch vụ" })).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByText("Thanh toán thành công")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole("link", { name: /Hoàn tất thiết lập/ })).toHaveAttribute(
      "href",
      "/admin",
    );
    expect(page.url()).toContain(`/admin/subscription/invoices/${INVOICE_ID}?onboarding=1`);
    expect(harness.invoiceDetailRequests.length).toBeGreaterThan(detailCountBeforeReload);
    expect(harness.invoiceCreateRequests).toHaveLength(1);

    await page.getByRole("link", { name: /Hoàn tất thiết lập/ }).click();
    await page.waitForURL("**/admin", { timeout: 30_000 });
    await expect(page.getByRole("heading", { name: "Tổng quan cửa hàng" })).toBeVisible({
      timeout: 30_000,
    });
    expect(await page.evaluate(() => localStorage.getItem("tenant_id"))).toBe(harness.shopSlug);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Tổng quan cửa hàng" })).toBeVisible({
      timeout: 30_000,
    });
    expect(harness.invoiceCreateRequests).toHaveLength(1);
  });
});
