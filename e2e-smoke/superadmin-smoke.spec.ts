import http from "node:http";
import { expect, test, type Page } from "@playwright/test";

const APP = "http://localhost:18350";
const PLATFORM = "http://platform.localhost:18350";
const STORE_BEP_NHA = "http://bep-nha.localhost:18350";
const PASSWORD = process.env.E2E_DEMO_PASSWORD ?? "E2e-Demo-Pass-123456";

const SUPER_ADMIN = "superadmin@demo.example.invalid";
const OWNER_BEP_NHA = "owner.bep-nha@demo.example.invalid";
const NO_SHOP = "no.shop@demo.example.invalid";

async function login(page: Page, origin: string, email: string) {
  await page.goto(`${origin}/auth/login?switch=1`);
  await expect(page.locator("#email")).toBeVisible({ timeout: 120_000 });
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(PASSWORD);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
}

function platformApi(
  method: string,
  apiPath: string,
  token: string,
  payload?: unknown,
): Promise<{ status: number; body: string }> {
  const body = payload === undefined ? undefined : JSON.stringify(payload);
  return new Promise((resolve, reject) => {
    const request = http.request(
      {
        host: "127.0.0.1",
        port: 18000,
        path: `/api${apiPath}`,
        method,
        headers: {
          Host: "platform.localhost",
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
          ...(body
            ? {
                "Content-Type": "application/json",
                "Content-Length": String(Buffer.byteLength(body)),
              }
            : {}),
        },
      },
      (response) => {
        let data = "";
        response.setEncoding("utf8");
        response.on("data", (chunk) => {
          data += chunk;
        });
        response.on("end", () => resolve({ status: response.statusCode ?? 0, body: data }));
      },
    );
    request.on("error", reject);
    if (body) request.write(body);
    request.end();
  });
}

test.describe.configure({ mode: "serial" });

test("superadmin portal and platform-origin support workspace use real backend", async ({ page }) => {
  await login(page, PLATFORM, SUPER_ADMIN);
  await expect(page).toHaveURL(`${PLATFORM}/superadmin`, { timeout: 120_000 });
  await expect(
    page.getByRole("heading", { name: "Tổng quan nền tảng", exact: true }),
  ).toBeVisible({ timeout: 120_000 });
  await expect(page.getByRole("link", { name: "Cửa hàng (Tenants)" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Truy cập hỗ trợ" })).toBeVisible();

  await page.getByRole("link", { name: "Cửa hàng (Tenants)" }).click();
  await expect(page).toHaveURL(`${PLATFORM}/superadmin/tenants`);
  await expect(page.getByRole("heading", { name: "Cửa hàng (Tenants)" })).toBeVisible({
    timeout: 60_000,
  });
  await expect(page.getByText("Bếp Nhà").first()).toBeVisible({ timeout: 60_000 });

  await page.goto(`${PLATFORM}/superadmin/support-access?tenant_id=bep-nha`);
  await expect(
    page.getByRole("heading", { name: "Không gian hỗ trợ dưới danh nghĩa cửa hàng" }),
  ).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Bắt đầu hỗ trợ" }).click();
  const createDialog = page.getByRole("dialog");
  await expect(createDialog.getByLabel(/Cửa hàng/)).toHaveValue("bep-nha");
  await createDialog
    .getByLabel(/Lý do/)
    .fill("E2E smoke kiểm tra không gian hỗ trợ trên origin nền tảng");
  await createDialog.getByRole("button", { name: "Bắt đầu hỗ trợ" }).click();
  await expect(page.getByText("Phiên hỗ trợ vừa bắt đầu")).toBeVisible({
    timeout: 60_000,
  });

  await page.getByRole("link", { name: /Mở không gian hỗ trợ/ }).first().click();
  await expect(page).toHaveURL(/\/superadmin\/support-access\/\d+$/);
  expect(page.url()).not.toContain("support_session");
  await expect(
    page.getByRole("heading", { name: "Không gian hỗ trợ chỉ đọc" }),
  ).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText("Bếp Nhà").first()).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(/Hết hạn:/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sản phẩm" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Đơn hàng" })).toBeVisible();
  await expect(page.getByText(/Không gửi mã phiên sang Merchant Admin/)).toBeVisible();

  await page.getByRole("button", { name: "Thoát hỗ trợ" }).click();
  const endDialog = page.getByRole("dialog");
  await endDialog.getByRole("button", { name: "Kết thúc phiên" }).click();
  await expect(page).toHaveURL(`${PLATFORM}/superadmin/support-access`, {
    timeout: 60_000,
  });
});

test("restricted platform staff enters portal with backend RBAC and token stays on platform", async ({
  browser,
}) => {
  const adminContext = await browser.newContext();
  const adminPage = await adminContext.newPage();
  await login(adminPage, PLATFORM, SUPER_ADMIN);
  await expect(adminPage).toHaveURL(`${PLATFORM}/superadmin`, { timeout: 120_000 });

  const adminToken = await adminPage.evaluate(() => localStorage.getItem("access_token"));
  expect(adminToken).toBeTruthy();
  const usersResponse = await platformApi(
    "GET",
    `/superadmin/users?search=${encodeURIComponent("no.shop@demo.example.invalid")}&per_page=10`,
    adminToken!,
  );
  expect(usersResponse.status).toBe(200);
  const users = JSON.parse(usersResponse.body) as {
    data?: Array<{ id?: number; email?: string }>;
  };
  const user = (users.data ?? []).find(
    (item) => item.email === "no.shop@demo.example.invalid",
  );
  expect(user?.id).toBeTruthy();
  const roleUpdate = await platformApi(
    "PUT",
    `/superadmin/users/${user!.id}/platform-role`,
    adminToken!,
    {
      platform_role: "platform_viewer",
      reason: "E2E smoke restricted platform staff",
    },
  );
  expect(roleUpdate.status).toBe(200);
  await adminContext.close();

  const restrictedContext = await browser.newContext();
  const restrictedPage = await restrictedContext.newPage();

  await login(restrictedPage, APP, NO_SHOP);
  await expect(restrictedPage).toHaveURL(`${PLATFORM}/auth/login?switch=1`, {
    timeout: 120_000,
  });

  const rootCheck = await restrictedContext.newPage();
  await rootCheck.goto(`${APP}/auth/login?switch=1`);
  expect(await rootCheck.evaluate(() => localStorage.getItem("access_token"))).toBeNull();
  await rootCheck.close();

  await restrictedPage.locator("#email").fill(NO_SHOP);
  await restrictedPage.locator("#password").fill(PASSWORD);
  await restrictedPage.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(restrictedPage).toHaveURL(`${PLATFORM}/superadmin`, {
    timeout: 120_000,
  });
  expect(
    await restrictedPage.evaluate(() => localStorage.getItem("access_token")),
  ).toBeTruthy();
  await expect(
    restrictedPage.getByRole("heading", { name: "Tổng quan nền tảng", exact: true }),
  ).toBeVisible({ timeout: 120_000 });
  await expect(restrictedPage.getByText("Chỉ đọc").first()).toBeVisible({
    timeout: 60_000,
  });
  await expect(
    restrictedPage.getByRole("link", { name: "Truy cập hỗ trợ" }),
  ).toHaveCount(0);

  await restrictedPage.goto(`${PLATFORM}/superadmin/tenants`);
  await expect(
    restrictedPage.getByRole("heading", { name: "Cửa hàng (Tenants)" }),
  ).toBeVisible({ timeout: 60_000 });
  await expect(restrictedPage.getByText("Bếp Nhà").first()).toBeVisible({
    timeout: 60_000,
  });
  await expect(
    restrictedPage.getByRole("button", { name: "Tạo cửa hàng", exact: true }),
  ).toHaveCount(0);
  await expect(
    restrictedPage.getByRole("button", { name: /Khóa Store/ }),
  ).toHaveCount(0);

  await restrictedContext.close();
});

test("merchant owner uses per-shop billing UI and storefront shows suspension notice", async ({
  browser,
}) => {
  const merchantContext = await browser.newContext();
  const page = await merchantContext.newPage();
  await login(page, APP, OWNER_BEP_NHA);
  await expect(page).toHaveURL(`${APP}/admin`, { timeout: 120_000 });

  await page.goto(`${APP}/admin/subscription`);
  await expect(
    page.getByRole("heading", { name: "Gói cước & thanh toán cửa hàng" }),
  ).toBeVisible({ timeout: 120_000 });
  await expect(page.getByText("Bếp Nhà").first()).toBeVisible({ timeout: 60_000 });
  await expect(
    page.getByRole("heading", { name: "Hóa đơn gói cước của cửa hàng" }),
  ).toBeVisible();
  await page.waitForFunction(() => {
    const select = document.querySelector("#merchant-invoice-plan");
    return select instanceof HTMLSelectElement && select.options.length > 1;
  });
  await expect(page.locator('input[type="number"]')).toHaveCount(0);

  const planSelect = page.locator("#merchant-invoice-plan");
  const planValue = await planSelect.locator("option").nth(1).getAttribute("value");
  expect(planValue).toBeTruthy();
  await planSelect.selectOption(planValue!);
  await page.getByRole("button", { name: "Tạo hóa đơn theo gói" }).click();

  await expect(
    page.getByRole("heading", { name: "Chi tiết hóa đơn & đối soát" }),
  ).toBeVisible({ timeout: 60_000 });
  await expect(
    page.getByRole("heading", { name: "Hướng dẫn thanh toán" }),
  ).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(/Ngân hàng Demo E2E/)).toBeVisible();
  await expect(page.getByText("Chủ tài khoản")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Đối soát thanh toán" }),
  ).toBeVisible();
  await expect(page.getByText("Đang chờ thanh toán").first()).toBeVisible();
  await page.getByRole("button", { name: "Làm mới hóa đơn" }).click();
  await expect(page.getByRole("button", { name: /Làm mới đối soát/ })).toBeVisible();

  const adminContext = await browser.newContext();
  const adminPage = await adminContext.newPage();
  await login(adminPage, PLATFORM, SUPER_ADMIN);
  await expect(adminPage).toHaveURL(`${PLATFORM}/superadmin`, { timeout: 120_000 });
  await adminPage.goto(`${PLATFORM}/superadmin/tenants`);
  await expect(
    adminPage.getByRole("heading", { name: "Cửa hàng (Tenants)" }),
  ).toBeVisible({ timeout: 60_000 });
  const shopRow = adminPage.locator("tr", { hasText: "Bếp Nhà" });
  await expect(shopRow).toBeVisible({ timeout: 60_000 });
  await shopRow.getByRole("button", { name: /Khóa Store/ }).click();
  const suspendDialog = adminPage.getByRole("dialog");
  await suspendDialog
    .getByLabel(/Lý do/)
    .fill("E2E tạm dừng nhận đơn để kiểm tra thông báo storefront");
  await suspendDialog.getByRole("button", { name: "Tạm khóa" }).click();
  await expect(
    adminPage.locator("tr", { hasText: "Bếp Nhà" }).getByText("Tạm khóa"),
  ).toBeVisible({ timeout: 60_000 });
  await adminContext.close();

  const storefrontPage = await merchantContext.newPage();
  await storefrontPage.goto(`${STORE_BEP_NHA}/`);
  const suspensionBanner = storefrontPage.getByTestId("storefront-suspension-banner");
  await expect(suspensionBanner).toBeVisible({ timeout: 120_000 });
  await expect(suspensionBanner).toContainText(
    "Cửa hàng tạm dừng nhận đơn. Vui lòng quay lại sau hoặc liên hệ hỗ trợ.",
  );
  await expect(suspensionBanner).toContainText(
    "Các thao tác thêm vào giỏ và thanh toán đang tạm khóa",
  );
  await expect(
    storefrontPage.getByRole("link", { name: "support@tenantify.local" }),
  ).toBeVisible();
  await merchantContext.close();
});
