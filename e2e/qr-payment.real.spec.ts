import { expect, test } from "./support/loopback-test";
import {
  API,
  PRODUCT_GOC_SO,
  STORE_GOC_SO,
  fillCheckoutAddress,
  installProvincesMock,
} from "./support/real-e2e";

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const apiRoute = (path: string) =>
  new RegExp(`^${escapeRegExp(API)}${escapeRegExp(path)}(?:\\?.*)?$`);

test("banking checkout shows a pending QR payment and becomes paid after sandbox confirmation", async ({
  page,
}) => {
  test.setTimeout(600_000);

  const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`.toUpperCase();
  const orderNumber = `ORD-QR-${stamp}`;
  const paymentToken = "a".repeat(64);
  let paid = false;
  let simulateCalls = 0;

  await installProvincesMock(page);

  await page.route(apiRoute("/checkout/sepay-bank-hub"), (route) =>
    route.fulfill({ json: { data: { available: true } } }),
  );

  await page.route(apiRoute("/checkout"), (route) => {
    const payload = route.request().postDataJSON() as Record<string, unknown>;
    expect(payload.payment_method).toBe("banking");
    return route.fulfill({
      status: 201,
      json: {
        data: { order_number: orderNumber },
        meta: { bank_hub_payment_token: paymentToken },
      },
    });
  });

  await page.route(apiRoute("/checkout/sepay-bank-hub/status"), (route) => {
    expect(route.request().headers()["x-payment-token"]).toBe(paymentToken);
    return route.fulfill({
      json: {
        data: {
          order_number: orderNumber,
          status: paid ? "paid" : "pending",
          qr_url: "/favicon.ico",
          amount_vnd: 123000,
          bank_name: "Ngân hàng Demo E2E",
          account_number: "0000000001",
          account_holder: "DATN E2E",
          transfer_code: "SEPAY QR E2E",
          can_simulate: !paid,
          simulation_state: paid ? "accepted" : null,
          expires_at: null,
        },
      },
    });
  });

  await page.route(apiRoute("/checkout/sepay-bank-hub/simulate"), (route) => {
    simulateCalls += 1;
    expect(route.request().headers()["x-payment-token"]).toBe(paymentToken);
    expect(route.request().postDataJSON()).toEqual({ order_number: orderNumber });
    paid = true;
    return route.fulfill({
      status: 202,
      json: {
        data: {
          order_number: orderNumber,
          accepted: true,
          duplicate: false,
          simulation_state: "accepted",
          simulation_reference: "SIM-REF-E2E-001",
        },
      },
    });
  });

  await page.goto(`${STORE_GOC_SO}/products/${PRODUCT_GOC_SO.slug}`, { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: PRODUCT_GOC_SO.name })).toBeVisible({
    timeout: 120_000,
  });
  await page.getByRole("button", { name: "Thêm vào giỏ", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Giỏ hàng của bạn" })).toBeVisible({
    timeout: 30_000,
  });

  await page.goto(`${STORE_GOC_SO}/cart`, { waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("heading", { name: /Giỏ hàng của bạn \(1 sản phẩm\)/ }),
  ).toBeVisible({ timeout: 60_000 });
  await page.getByRole("link", { name: "Tiến hành thanh toán" }).click();
  await page.waitForURL("**/checkout", { timeout: 60_000, waitUntil: "domcontentloaded" });
  await expect(page.getByText(PRODUCT_GOC_SO.name).first()).toBeVisible({ timeout: 60_000 });

  await fillCheckoutAddress(page, {
    name: "E2E QR Customer",
    phone: "0909123456",
    email: "e2e-qr@example.test",
    street: "12 Đường QR E2E",
  });

  await page
    .locator("label", { hasText: "Chuyển khoản ngân hàng (SePay)" })
    .locator('input[type="radio"]')
    .check();
  const submit = page.getByRole("button", { name: "Hoàn tất đặt hàng" });
  await expect(submit).toBeEnabled({ timeout: 30_000 });
  await submit.click();

  await page.waitForURL(`**/checkout/payment?order_number=${orderNumber}`, { timeout: 60_000, waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Chờ thanh toán" })).toBeVisible({
    timeout: 60_000,
  });
  await expect(page.getByText("SEPAY QR E2E")).toBeVisible();
  await expect(page.getByText(orderNumber).first()).toBeVisible();
  expect(
    await page.evaluate(
      (order) => sessionStorage.getItem(`sepay_payment_token:${order}`),
      orderNumber,
    ),
  ).toBe(paymentToken);

  const simulateResponse = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      response.url().includes("/api/checkout/sepay-bank-hub/simulate"),
  );
  await page.getByRole("button", { name: "Giả lập quét QR thanh toán" }).click();
  expect((await simulateResponse).status()).toBe(202);

  await expect(page.getByRole("heading", { name: "Đã thanh toán" })).toBeVisible({
    timeout: 60_000,
  });
  await expect(page.getByText(orderNumber).first()).toBeVisible();
  expect(simulateCalls).toBe(1);
});
