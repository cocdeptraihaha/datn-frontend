import { expect, test } from "@playwright/test";

test("merchant tạo shop, khách đăng ký, đặt hàng và đơn hoàn tất", async ({ page }) => {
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

  // 4. Khách đăng ký trên storefront của shop vừa tạo
  await page.goto(`${shopOrigin}/account/register`);
  const registerForm = page.locator("form");
  await registerForm.locator("input").nth(0).fill("E2E Customer");
  await registerForm.locator('input[type="email"]').fill(customerEmail);
  await registerForm.locator("input").nth(2).fill("0909123456");
  await registerForm.locator('input[type="password"]').nth(0).fill(password);
  await registerForm.locator('input[type="password"]').nth(1).fill(password);
  await page.getByRole("button", { name: "Đăng ký" }).click();
  await page.waitForURL("**/account", { timeout: 120_000 });
  await expect(
    page.getByRole("heading", { name: "Tài khoản của tôi" }),
  ).toBeVisible({ timeout: 60_000 });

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
