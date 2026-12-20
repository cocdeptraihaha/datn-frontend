import { expect, test } from "@playwright/test";
import {
  MOCK_CUSTOMER_TOKEN,
  mockSessionExpiresAt,
  mockSessionMeta,
} from "./support/mock-auth";
import { MOCK_APP_PORT, mockApiRoute } from "./support/mock-env";
import {
  buildCartResponse,
  expectQuoteRequest,
  increaseCartQuantityFromOne,
  installProvincesMock,
  installQuoteRoute,
} from "./support/mock-storefront";

const STORE = `http://demo-shop.localhost:${MOCK_APP_PORT}`;
const apiRoute = mockApiRoute;

const product = {
  id: 30,
  name: "E2E Product",
  slug: "san-pham-mock",
  base_price: "125000",
  description: "San pham kiem thu thanh toan QR.",
  specs: null,
  thumbnail: { media: { url: "/favicon.ico" } },
  images: [],
  variants: [
    {
      id: 20,
      sku: "E2E-SKU",
      price: "125000",
      stock_quantity: 4,
      options_summary: null,
      attribute_values: [],
    },
  ],
};

test("customer uses OTP, adds to cart and completes a QR payment through the sandbox simulation stub", async ({
  page,
}) => {
  const paymentToken = "a".repeat(64);
  let cartQuantity = 0;
  let quantityUpdatePayload: Record<string, unknown> | null = null;
  const quoteRequest: {
    payload: Record<string, unknown> | null;
    sessionHeader: string | undefined;
  } = { payload: null, sessionHeader: undefined };
  let checkoutPayload: Record<string, unknown> | null = null;
  let checkoutIdempotencyHeader: string | undefined;
  let statusTokenHeader: string | undefined;
  let simulatePayload: Record<string, unknown> | null = null;
  let statusPaid = false;
  let simulateCalls = 0;
  let simulateTokenHeader: string | undefined;

  await installProvincesMock(page);

  await page.route(apiRoute("/tenant-info"), (route) =>
    route.fulfill({
      json: { data: { name: "Demo Shop", status: "active", open_for_sales: true, notice: null } },
    }),
  );
  await page.route(apiRoute("/storefront-theme"), (route) =>
    route.fulfill({ json: { data: { theme: null, banners: [] } } }),
  );
  await page.route(apiRoute("/categories"), (route) => route.fulfill({ json: { data: [] } }));
  await page.route(apiRoute("/products"), (route) => route.fulfill({ json: { data: [] } }));
  await page.route(apiRoute("/products/san-pham-mock"), (route) =>
    route.fulfill({ json: { data: product } }),
  );
  await page.route(apiRoute("/products/30/reviews"), (route) =>
    route.fulfill({ json: { data: [], meta: { average_rating: 0, total_reviews: 0 } } }),
  );
  await page.route(apiRoute("/products/san-pham-mock/related"), (route) =>
    route.fulfill({ json: { data: [] } }),
  );

  await page.route(apiRoute("/customer/otp/request"), (route) =>
    route.fulfill({ json: { message: "Mã đăng nhập đã được gửi tới email." } }),
  );
  await page.route(apiRoute("/customer/otp/verify"), (route) => {
    const body = route.request().postDataJSON() as { email: string; code: string };
    expect(body.code).toBe("123456");
    return route.fulfill({
      json: {
        token: MOCK_CUSTOMER_TOKEN,
        expires_at: mockSessionExpiresAt(),
        account: { id: 1, name: "E2E Customer", email: body.email },
        customer: { id: 1, name: "E2E Customer", email: body.email },
      },
    });
  });
  await page.route(apiRoute("/customer/me"), (route) =>
    route.fulfill({
      json: {
        data: {
          account: { id: 1, name: "E2E Customer", email: "e2e-qr@example.test" },
          customer: { id: 1, name: "E2E Customer", email: "e2e-qr@example.test" },
        },
        meta: mockSessionMeta(),
      },
    }),
  );

  const cartResponse = () =>
    buildCartResponse({
      quantity: cartQuantity,
      price: "125000",
      productName: product.name,
      productSlug: product.slug,
    });
  await page.route(apiRoute("/cart"), (route) => route.fulfill({ json: cartResponse() }));
  await page.route(apiRoute("/cart/items"), (route) => {
    if (route.request().method() === "POST") {
      const body = route.request().postDataJSON() as { quantity: number };
      cartQuantity += body.quantity;
      return route.fulfill({ json: cartResponse() });
    }
    return route.fulfill({ status: 405, json: { message: "Method not allowed" } });
  });
  await page.route(apiRoute("/cart/items/10"), (route) => {
    if (route.request().method() === "PUT") {
      const body = route.request().postDataJSON() as { quantity: number };
      quantityUpdatePayload = body;
      cartQuantity = body.quantity;
      return route.fulfill({ json: cartResponse() });
    }
    return route.fulfill({ status: 405, json: { message: "Method not allowed" } });
  });

  await page.route(apiRoute("/checkout/sepay-bank-hub"), (route) =>
    route.fulfill({ json: { data: { available: true } } }),
  );
  await installQuoteRoute(page, {
    getQuantity: () => cartQuantity,
    productName: product.name,
    onRequest: (payload, sessionHeader) => {
      quoteRequest.payload = payload;
      quoteRequest.sessionHeader = sessionHeader;
    },
    paymentMethods: [
      { code: "cod", label: "COD", available: true, requires_positive_total: true },
      { code: "banking", label: "SePay", available: true, requires_positive_total: true },
    ],
  });
  await page.route(apiRoute("/checkout"), (route) => {
    checkoutPayload = route.request().postDataJSON() as Record<string, unknown>;
    checkoutIdempotencyHeader = route.request().headers()["idempotency-key"];
    return route.fulfill({
      status: 201,
      json: {
        data: { order_number: "ORD-QR-001" },
        meta: { bank_hub_payment_token: paymentToken },
      },
    });
  });
  await page.route(apiRoute("/checkout/sepay-bank-hub/status"), (route) => {
    statusTokenHeader = route.request().headers()["x-payment-token"];
    return route.fulfill({
      json: {
        data: {
          order_number: "ORD-QR-001",
          status: statusPaid ? "paid" : "pending",
          qr_url: "/favicon.ico",
          amount_vnd: 125000 * cartQuantity,
          bank_name: "Ngân hàng Demo E2E",
          account_number: "0000000001",
          account_holder: "DATN E2E",
          transfer_code: "SEPAY QR 001",
          can_simulate: !statusPaid,
          simulation_state: statusPaid ? "accepted" : null,
          expires_at: null,
        },
      },
    });
  });
  await page.route(apiRoute("/checkout/sepay-bank-hub/simulate"), (route) => {
    simulateCalls += 1;
    simulatePayload = route.request().postDataJSON() as Record<string, unknown>;
    simulateTokenHeader = route.request().headers()["x-payment-token"];
    statusPaid = true;
    return route.fulfill({
      status: 202,
      json: {
        data: {
          order_number: "ORD-QR-001",
          accepted: true,
          duplicate: false,
          simulation_state: "accepted",
          simulation_reference: "SIM-REF-001",
        },
      },
    });
  });

  await page.goto(`${STORE}/`);
  await page.getByRole("button", { name: "Đăng nhập" }).first().click();
  const loginDialog = page.getByRole("dialog");
  await expect(loginDialog).toBeVisible();
  await loginDialog.getByLabel("Email").fill("e2e-qr@example.test");
  await loginDialog.getByRole("button", { name: "Gửi mã đăng nhập" }).click();
  await expect(loginDialog.getByLabel("Mã đăng nhập")).toBeVisible();
  const loginButton = loginDialog.getByRole("button", { name: "Đăng nhập", exact: true });
  await expect(loginButton).toBeDisabled();
  await loginDialog.getByLabel("Mã đăng nhập").fill("123456");
  await expect(loginButton).toBeEnabled();
  await loginButton.click();
  await expect(loginDialog).toBeHidden();

  await page.goto(`${STORE}/products/san-pham-mock`);
  await expect(page.getByRole("heading", { name: product.name })).toBeVisible();
  await page.getByRole("button", { name: "Thêm vào giỏ", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Giỏ hàng của bạn" })).toBeVisible();
  await expect(page.getByText(product.name).first()).toBeVisible();

  await page.goto(`${STORE}/cart`);
  await expect(
    page.getByRole("heading", { name: /Giỏ hàng của bạn \(1 sản phẩm\)/ }),
  ).toBeVisible();

  await increaseCartQuantityFromOne(page);
  expect(quantityUpdatePayload).toEqual({ quantity: 2 });

  await page.getByRole("link", { name: "Tiến hành thanh toán" }).click();
  await page.waitForURL("**/checkout");
  await expect(page.getByText(product.name).first()).toBeVisible();
  await expect(page.getByText(/SL: 2 x/)).toBeVisible();
  const cartSessionId = await page.evaluate(() => localStorage.getItem("cart_session_id"));
  expect(cartSessionId).toBeTruthy();
  expectQuoteRequest(quoteRequest, cartSessionId!);

  await page.locator("#checkout-name").fill("E2E Customer");
  await page.locator("#checkout-phone").fill("0909123456");
  await page.locator("#checkout-email").fill("e2e-qr@example.test");
  await page.locator("#address-street").fill("12 Đường E2E");
  await page.locator("#address-province").selectOption("1");
  const ward = page.locator("#address-ward");
  await expect(ward).toBeEnabled();
  await ward.click();
  await page.locator("#address-ward-option-10").getByRole("button").click();

  await page
    .locator("label", { hasText: "Chuyển khoản ngân hàng (SePay)" })
    .locator('input[type="radio"]')
    .check();
  const submit = page.getByRole("button", { name: "Hoàn tất đặt hàng" });
  await expect(submit).toBeEnabled();
  await submit.click();

  await expect(page).toHaveURL(`${STORE}/checkout/payment?order_number=ORD-QR-001`);
  await expect(page.getByRole("heading", { name: "Chờ thanh toán" })).toBeVisible();
  await expect(page.getByText("SEPAY QR 001")).toBeVisible();
  await expect(page.getByText("Sandbox")).toBeVisible();
  expect(checkoutPayload).toMatchObject({
    session_id: cartSessionId,
    payment_method: "banking",
    quote_token: "e2e-quote-token",
    customer_name: "E2E Customer",
    customer_phone: "0909123456",
    customer_email: "e2e-qr@example.test",
    notes: null,
    coupon_code: null,
    shipping_address: {
      address: "12 Đường E2E",
      city: "Thành phố Hà Nội",
      ward: "Phường Tràng Tiền",
      province_code: 1,
      ward_code: 10,
    },
  });
  expect(checkoutIdempotencyHeader).toMatch(/^co_/);
  expect(await page.evaluate(() => localStorage.getItem("cart_session_id"))).not.toBe(
    cartSessionId,
  );
  expect(
    await page.evaluate(
      (orderNumber) => sessionStorage.getItem(`sepay_payment_token:${orderNumber}`),
      "ORD-QR-001",
    ),
  ).toBe(paymentToken);
  expect(statusTokenHeader).toBe(paymentToken);
  await expect(page.getByText(/250\.000/).first()).toBeVisible();

  const simulateResponse = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      response.url().includes("/api/checkout/sepay-bank-hub/simulate"),
  );
  await page.getByRole("button", { name: "Giả lập quét QR thanh toán" }).click();
  expect((await simulateResponse).status()).toBe(202);
  await expect(page.getByRole("heading", { name: "Đã thanh toán" })).toBeVisible();
  await expect(page.getByText("ORD-QR-001")).toBeVisible();
  expect(simulateCalls).toBe(1);
  expect(simulatePayload).toEqual({ order_number: "ORD-QR-001" });
  expect(simulateTokenHeader).toBe(paymentToken);
});
