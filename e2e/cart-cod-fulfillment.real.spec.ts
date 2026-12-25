import { expect, test, type Page } from "./support/loopback-test";
import {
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

  for (const action of ["Xác nhận đơn", "Bắt đầu giao hàng", "Xác nhận đã giao", "Hoàn thành đơn"]) {
    await advanceOrderStatus(page, orderRow, orderNumber, action);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(orderRow).toBeVisible({ timeout: 120_000 });
  }
  await expect(orderRow).toContainText("Hoàn thành", { timeout: 30_000 });
});
