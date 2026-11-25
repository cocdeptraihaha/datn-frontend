import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

const OTP_LOG_PATH = path.resolve(
  process.cwd(),
  "../backend/storage/logs/laravel.log",
);

async function waitForOtpCode(email: string, timeoutMs = 60_000): Promise<string> {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    if (fs.existsSync(OTP_LOG_PATH)) {
      const lines = fs.readFileSync(OTP_LOG_PATH, "utf8").split(/\r?\n/);

      for (let index = lines.length - 1; index >= 0; index -= 1) {
        const line = lines[index];

        if (!line.includes("CUSTOMER_OTP") || !line.includes(email)) continue;

        const match = line.match(/"code":"(\d{6})"/);
        if (match) return match[1];
      }
    }

    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  throw new Error(`Không tìm thấy mã OTP trong log cho ${email}`);
}

test("merchant tạo shop, khách đăng nhập OTP, đặt hàng và đơn hoàn tất", async ({ page }) => {
  test.setTimeout(600_000);

  const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const password = "secret-pass";
  const merchantEmail = `e2e-merchant-${stamp}@example.test`;
  const customerEmail = `e2e-customer-${stamp}@example.test`;
  const shopSlug = `e2e${stamp}`;
  const shopOrigin = `http://${shopSlug}.localhost:3000`;

  // 1. Merchant đăng ký
  await page.goto("/auth/register");
  await page.locator("#name").fill("E2E Merchant");
  await page.locator("#email").fill(merchantEmail);
  await page.locator("#password").fill(password);
  await page.locator("#password_confirmation").fill(password);
  await page.getByRole("button", { name: "Tạo tài khoản" }).click();
  await page.waitForURL("**/auth/login", { timeout: 90_000 });

  // 2. Đăng nhập merchant
  await page.locator("#email").fill(merchantEmail);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await page.waitForURL("**/admin", { timeout: 90_000 });

  // 3. Tạo shop qua frontend
  await page.goto("/auth/create-store");
  await page.locator("#store_name").fill(`E2E Shop ${stamp}`);
  await page.locator("#domain").fill(shopSlug);
  await page.getByRole("button", { name: "Tạo cửa hàng ngay" }).click();
  await page.waitForURL("**/admin", { timeout: 240_000 });
  await expect(
    page.getByRole("heading", { name: "Tổng quan cửa hàng" }),
  ).toBeVisible({ timeout: 120_000 });

  // 4. Khách đăng nhập storefront bằng OTP email (không mật khẩu)
  await page.goto(`${shopOrigin}/`);
  await page.getByRole("button", { name: "Đăng nhập" }).first().click();

  const loginDialog = page.getByRole("dialog");
  await loginDialog.getByLabel("Email").fill(customerEmail);
  await loginDialog.getByRole("button", { name: "Gửi mã đăng nhập" }).click();
  await expect(loginDialog.getByLabel("Mã đăng nhập")).toBeVisible({
    timeout: 120_000,
  });

  const otp = await waitForOtpCode(customerEmail);
  await loginDialog.getByLabel("Mã đăng nhập").fill(otp);
  await loginDialog.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(loginDialog).toBeHidden({ timeout: 60_000 });

  await page.goto(`${shopOrigin}/account`);
  await expect(
    page.getByRole("heading", { name: "Tài khoản của tôi" }),
  ).toBeVisible({ timeout: 120_000 });

  // 5. Mua sản phẩm mẫu
  await page.goto(`${shopOrigin}/products/san-pham-mau`);
  await expect(
    page.getByRole("heading", { name: "Sản phẩm mẫu" }),
  ).toBeVisible({ timeout: 120_000 });
  await page.getByRole("button", { name: "Mua ngay" }).click();
  await page.waitForURL("**/checkout", { timeout: 120_000 });

  // 6. Đặt hàng COD
  await page.getByPlaceholder("Nguyễn Văn A").fill("E2E Customer");
  await page.getByPlaceholder("0912345678").fill("0909123456");
  await page.getByPlaceholder("example@gmail.com").fill(customerEmail);
  await page
    .getByPlaceholder("Số nhà, tên đường, phường/xã...")
    .fill("12 Đường E2E");
  await page.getByRole("button", { name: "Hoàn tất đặt hàng" }).click();
  await page.waitForURL(/\/checkout\/success\?order_number=/, {
    timeout: 240_000,
  });

  const orderNumber = new URL(page.url()).searchParams.get("order_number");
  expect(orderNumber).toMatch(/^ORD-/);
  await expect(page.getByText("Đặt hàng thành công!")).toBeVisible();

  // 7. Merchant duyệt và hoàn tất đơn
  await page.goto("http://127.0.0.1:3000/admin/orders");
  const orderRow = page.locator("tr", { hasText: orderNumber! });
  await expect(orderRow).toBeVisible({ timeout: 120_000 });
  await orderRow.getByRole("button", { name: "Xem & Xử lý" }).click();

  await page.getByRole("button", { name: "Duyệt Đơn Hàng (Xác nhận)" }).click();
  await expect(page.getByText("Đã xác nhận").first()).toBeVisible({
    timeout: 60_000,
  });

  await page.getByRole("button", { name: "Hoàn Thành Đơn & Thu Tiền" }).click();
  await expect(page.getByText("Hoàn thành").first()).toBeVisible({
    timeout: 60_000,
  });
});
