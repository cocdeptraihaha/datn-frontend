import { expect, test, type Page } from "./support/loopback-test";
import {
  API,
  APP,
  DEMO_USERS,
  PRODUCT_BEP_NHA,
  STORE_BEP_NHA,
  fillCheckoutAddress,
  installProvincesMock,
  loginUser,
} from "./support/real-e2e";

async function advanceOrderStatus(page: Page, orderRow: ReturnType<Page["locator"]>, orderNumber: string, action: string) {
  const dialogHeading = page.getByRole("heading", { name: `Đơn hàng ${orderNumber}`, exact: true, level: 1 });
  await orderRow.getByRole("button", { name: "Xem & Xử lý" }).click();
  await expect(dialogHeading).toBeVisible({ timeout: 30_000 });
  const responsePromise = page.waitForResponse(
    (response) =>
      response.request().method() === "PUT" &&
      /\/admin\/orders\/\d+\/status$/.test(new URL(response.url()).pathname),
    { timeout: 30_000 },
  );
  await page.getByRole("button", { name: action, exact: true }).click();
  expect((await responsePromise).status()).toBe(200);
  await page.getByRole("button", { name: "Đóng", exact: true }).click();
  await expect(dialogHeading).toHaveCount(0);
}

test("guest places a cart COD order and merchant fulfills it to completion", async ({ page }) => {
  test.setTimeout(600_000);

  await installProvincesMock(page);
  const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  const phone = `09${Math.floor(Date.now() / 1000).toString().slice(-8)}`;
  const customerName = "E2E Guest Customer";
  const email = `e2e-guest-${stamp}@example.test`;

  await page.goto(`${STORE_BEP_NHA}/products/${PRODUCT_BEP_NHA.slug}`, { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: PRODUCT_BEP_NHA.name })).toBeVisible({
    timeout: 120_000,
  });
  await page.getByRole("button", { name: "Thêm vào giỏ", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Giỏ hàng của bạn" })).toBeVisible({
    timeout: 30_000,
  });

  await page.goto(`${STORE_BEP_NHA}/cart`, { waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("heading", { name: /Giỏ hàng của bạn \(1 sản phẩm\)/ }),
  ).toBeVisible({ timeout: 60_000 });
  await page.getByRole("link", { name: "Tiến hành thanh toán" }).click();
  await page.waitForURL("**/checkout", { timeout: 60_000, waitUntil: "domcontentloaded" });
  await expect(page.getByText(PRODUCT_BEP_NHA.name).first()).toBeVisible({ timeout: 60_000 });

  await fillCheckoutAddress(page, {
    name: customerName,
    phone,
    email,
    street: "1 Đường Cart E2E",
  });
  const submit = page.getByRole("button", { name: "Hoàn tất đặt hàng" });
  await expect(submit).toBeEnabled({ timeout: 30_000 });
  await submit.click();
  await page.waitForURL(/\/checkout\/success\?order_number=/, { timeout: 120_000, waitUntil: "domcontentloaded" });

  await expect(page.getByRole("heading", { name: "Đặt hàng thành công!" })).toBeVisible({
    timeout: 60_000,
  });
  const orderNumber = new URL(page.url()).searchParams.get("order_number") ?? "";
  expect(orderNumber).toMatch(/^ORD-[A-Z0-9]{4}-\d{14}$/);
  const confirmationText = await page.locator("body").innerText();
  expect(confirmationText).toContain(customerName);
  expect(confirmationText).toContain(phone);
  expect(confirmationText.toLowerCase()).toContain("thanh toán tiền mặt");

  await loginUser(page, DEMO_USERS.ownerBepNha);
  await page.waitForURL("**/admin", { timeout: 120_000, waitUntil: "domcontentloaded" });
  await page.goto(`${APP}/admin/orders`, { waitUntil: "domcontentloaded" });
  const orderRow = page.locator("tr").filter({ has: page.getByText(orderNumber, { exact: true }) });
  await expect(orderRow).toBeVisible({ timeout: 120_000 });

  // Order codes navigate to the merchant's numeric order detail, not a search
  // or a guessed route derived from the visible order number.
  const orderLink = orderRow.getByRole("link", { name: orderNumber, exact: true });
  await expect(orderLink).toHaveAttribute("href", /^\/admin\/orders\/\d+$/);
  const detailPath = await orderLink.getAttribute("href");
  await orderLink.click();
  await page.waitForURL(url => url.pathname === detailPath, { timeout: 120_000 });
  await expect(page.getByRole("heading", { name: `Đơn hàng ${orderNumber}`, exact: true, level: 1 })).toBeVisible({ timeout: 60_000 });
  await page.goto(`${APP}/admin/orders`, { waitUntil: "domcontentloaded" });
  await expect(orderRow).toBeVisible({ timeout: 120_000 });

  for (const action of ["Xác nhận đơn", "Bắt đầu giao hàng", "Xác nhận đã giao", "Hoàn thành đơn"]) {
    await advanceOrderStatus(page, orderRow, orderNumber, action);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(orderRow).toBeVisible({ timeout: 120_000 });
  }
  await expect(orderRow).toContainText("Hoàn thành", { timeout: 30_000 });
});

// No order is placed: opt in to discovery as the merchant, then request
// and explicitly apply the real, tenant-scoped checkout quote as a shopper.
test("checkout recommends only the opted-in code and waits for Sử dụng", async ({ page }) => {
  await loginUser(page, DEMO_USERS.ownerBepNha);
  await page.waitForURL("**/admin", { waitUntil: "domcontentloaded" });
  await page.goto(`${APP}/admin/discounts`);
  const stamp = Date.now().toString(36).toUpperCase();
  const privateCode = `VIP${stamp}`;
  const publicCode = `SHOP${stamp}`;
  for (const [code, percent] of [[privateCode, "90"], [publicCode, "25"]]) {
    await page.getByRole("button", { name: "Tạo mã giảm giá" }).click();
    await page.locator("#discount-code").fill(code);
    await page.locator("#discount-value").fill(percent);
    await page.getByRole("button", { name: "Lưu mã giảm giá" }).click();
    const toggle = page.getByRole("checkbox", { name: `Gợi ý mã ${code} tại thanh toán` });
    await expect(toggle).toBeEnabled();
    await expect(toggle).not.toBeChecked();
    if (code === publicCode) {
      const saved = page.waitForResponse(r => r.request().method() === "PUT" && r.url().includes("/admin/discounts/"));
      await toggle.check();
      expect((await saved).status()).toBe(200);
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await installProvincesMock(page);
  await page.goto(`${STORE_BEP_NHA}/products/${PRODUCT_BEP_NHA.slug}`, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Thêm vào giỏ", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Giỏ hàng của bạn" })).toBeVisible();
  const quoteRequests: Array<string | null> = [];
  let submits = 0;
  page.on("request", req => {
    const path = new URL(req.url()).pathname;
    if (req.method() === "POST" && path.endsWith("/checkout/quote")) {
      quoteRequests.push(req.postDataJSON()?.coupon_code ?? null);
    }
    if (req.method() === "POST" && path.endsWith("/api/checkout")) submits++;
  });
  await page.goto(`${STORE_BEP_NHA}/checkout`, { waitUntil: "domcontentloaded" });
  const suggestion = page.getByTestId("checkout-coupon-suggestion");
  await expect(suggestion).toContainText(publicCode);
  await expect(page.getByText(privateCode, { exact: true })).toHaveCount(0);
  const input = page.getByRole("textbox", { name: "Mã giảm giá" });
  await expect(input).toHaveValue("");
  expect(quoteRequests.length).toBeGreaterThan(0);
  expect(quoteRequests.every(code => code === null)).toBe(true);
  const inputBox = await input.boundingBox();
  const suggestionBox = await suggestion.boundingBox();
  expect(suggestionBox!.y).toBeGreaterThanOrEqual(inputBox!.y + inputBox!.height);
  expect(suggestionBox!.x + suggestionBox!.width).toBeLessThanOrEqual(390);
  await suggestion.getByRole("button", { name: "Sử dụng", exact: true }).click();
  await expect(input).toHaveValue(publicCode);
  await expect(page.getByText(`Giảm giá (${publicCode})`)).toBeVisible();
  await expect(suggestion).toHaveCount(0);
  expect(quoteRequests.filter(code => code === publicCode)).toHaveLength(1);
  expect(submits).toBe(0);
});

// Browser layout test with synthetic BankHub/notice status only; no link,
// payment, or provider mutation. The merchant session is the isolated fixture.
test("payment notices are compact and shown only below the verified linked bank", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await loginUser(page, DEMO_USERS.ownerBepNha);
  await page.waitForURL("**/admin", { waitUntil: "domcontentloaded" });
  let linked = false;
  let noticeRequests = 0;
  const key = "a".repeat(64);
  const apiOrigin = new URL(API).origin;
  await page.route(url => url.origin === apiOrigin && url.pathname === "/api/admin/payments/sepay-bank-hub", route =>
    route.fulfill({ json: { data: {
      enabled: true,
      account: linked ? { account_key: key, bank_name: "MBBank", account_holder: "FIXTURE HOLDER", last_four: "1234", qr_status: "ready" } : null,
      active_account_keys: linked ? [key] : [],
    } } }),
  );
  await page.route(url => url.origin === apiOrigin && url.pathname === "/api/admin/payment-notices", route => {
    noticeRequests++;
    return route.fulfill({ json: { data: [{
      id: 9, order_id: 9, order_number: "ORD-9", amount_dong: 240000,
      message: "Đã nhận thanh toán cho đơn hàng.", payment_content: "SEVQR BH1X0123456789ABCDEF thanh toan", created_at: "2026-12-18T18:23:45Z",
    }], meta: { bank_hub_linked: linked } } });
  });

  await page.goto(`${APP}/admin/payments`, { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("button", { name: "Kết nối tài khoản ngân hàng" })).toBeEnabled({ timeout: 60_000 });
  const noticeHeading = page.getByRole("heading", { name: "Thông báo thanh toán", exact: true });
  await expect(noticeHeading).toHaveCount(0);
  expect(noticeRequests).toBe(0);

  linked = true;
  await page.getByRole("button", { name: "Kiểm tra kết nối" }).click();
  const row = page.getByRole("list", { name: "Thông báo thanh toán" }).getByRole("listitem");
  await expect(row).toHaveCount(1);
  await expect(row).toContainText(/ORD-9\s*-\s*240\.000\s+₫\s*-\s*SEVQR BH1X0123456789ABCDEF thanh toan\s*-\s*01:23:45 19\/12\/2026/);
  await expect(row.getByRole("link", { name: "ORD-9" })).toHaveAttribute("href", "/admin/orders/9");
  const bankHeading = await page.getByRole("heading", { name: "SePay Bank Hub sandbox" }).boundingBox();
  const notices = await noticeHeading.boundingBox();
  expect(notices!.y).toBeGreaterThan(bankHeading!.y);
  expect(await row.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);

  await page.setViewportSize({ width: 390, height: 844 });
  await row.scrollIntoViewIfNeeded();
  await expect(row).toBeVisible();
  expect(await row.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await expect(row.getByRole("link", { name: "ORD-9" })).toBeVisible();

  linked = false;
  await page.getByRole("button", { name: "Kiểm tra kết nối" }).click();
  await expect(page.getByRole("button", { name: "Kết nối tài khoản ngân hàng" })).toBeEnabled();
  await expect(noticeHeading).toHaveCount(0);
});
