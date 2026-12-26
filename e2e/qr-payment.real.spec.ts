import { expect, test } from "./support/loopback-test";
import {
  API,
  APP,
  DEMO_USERS,
  loginUser,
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

test("merchant Bank Hub hosted dialog fits desktop and mobile while provider controls remain reachable", async ({ page }, info) => {
  // Real storefront/admin build, synthetic SQLite login, and intercepted
  // link session/provider only. No bank link, unlink, QR or real provider call.
  const hostedURL = "https://bankhub.sepay.vn/hosted/layout-fixture";
  let hostedRequests = 0;
  let linkRequests = 0;
  await page.route(apiRoute("/admin/payments/sepay-bank-hub"), route =>
    route.fulfill({ json: { data: { enabled: true, account: null } } }),
  );
  await page.route(apiRoute("/admin/payments/sepay-bank-hub/link"), route => {
    expect(route.request().method()).toBe("POST");
    linkRequests++;
    return route.fulfill({ json: { data: { hosted_link_url: hostedURL } } });
  });
  await page.route("https://**.sepay.vn/**", route => {
    if (route.request().url() !== hostedURL) return route.abort();
    hostedRequests++;
    return route.fulfill({ contentType: "text/html; charset=utf-8", body: `
      <!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
      <style>
      *{box-sizing:border-box} body{margin:0;color:#142c4c;background:#fff;font:16px system-ui;padding:20px;}
      h1{font-size:20px;margin:0 0 16px} .banks{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:12px}
      .bank{border:1px solid #cbd5e1;border-radius:10px;padding:16px} .details{min-height:760px;background:#f1f5f9;padding:16px;margin-top:16px;border-radius:10px}
      button{padding:14px;background:#0651af;color:white;border:none;border-radius:8px}
      </style></head><body><h1>SePay Sandbox - Giao diện mô phỏng</h1>
      <div class="banks"><div class="bank">MBBank</div><div class="bank">ACB</div><div class="bank">TPBank</div><div class="bank">VietinBank</div></div>
      <div class="details">Các bước xác nhận do nhà cung cấp kiểm soát. Đây chỉ là nội dung thử nghiệm.</div>
      <button type="button">Tiếp tục (mô phỏng)</button></body></html>` });
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await loginUser(page, DEMO_USERS.ownerBepNha);
  await page.waitForURL("**/admin", { waitUntil: "domcontentloaded" });
  await page.goto(`${APP}/admin/payments`, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Kết nối tài khoản ngân hàng" }).click();
  const dialog = page.getByTestId("bank-hub-hosted-dialog");
  const frame = dialog.locator("iframe");
  await expect(dialog).toBeVisible();
  await expect(frame).toHaveAttribute("src", hostedURL);
  await expect(frame).toHaveAttribute("referrerpolicy", "no-referrer");
  const fixture = page.frameLocator('iframe[title="Liên kết tài khoản SePay Bank Hub sandbox"]');
  const finish = fixture.getByRole("button", { name: "Tiếp tục (mô phỏng)" });
  await expect(finish).toBeAttached();
  const close = dialog.getByRole("button", { name: "Đóng cửa sổ liên kết" });
  const refresh = dialog.getByRole("button", { name: "Kiểm tra kết nối" });
  const checkLayout = async (w: number, h: number, minWidth: number, minHeight: number) => {
    await page.setViewportSize({ width: w, height: h });
    // Allow the Dialog's entry animation and responsive sizing to settle.
    await expect.poll(async () => {
      const box = await dialog.boundingBox();
      const f = await frame.boundingBox();
      return Boolean(box && f && box.x >= 0 && box.y >= 0 && box.x + box.width <= w + 1 && box.y + box.height <= h + 1 && f.width >= minWidth && f.height >= minHeight);
    }).toBe(true);
    // Only the mocked fixture scrolls; the admin and dialog controls stay fixed.
    await fixture.getByRole("heading").scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath(`bank-hub-top-${w}x${h}.png`) });
    await finish.scrollIntoViewIfNeeded();
    const f = (await frame.boundingBox())!;
    const b = (await finish.boundingBox())!;
    expect(b.y).toBeGreaterThanOrEqual(f.y - 1);
    expect(b.y + b.height).toBeLessThanOrEqual(f.y + f.height + 1);
    for (const button of [close, refresh]) {
      const box = (await button.boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(h + 1);
      await button.click({ trial: true });
    }
    expect(await dialog.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
    await page.screenshot({ path: info.outputPath(`bank-hub-${w}x${h}.png`) });
  };
  await checkLayout(1440, 900, 900, 680);
  await checkLayout(1280, 720, 900, 480);
  await checkLayout(390, 844, 340, 600);
  await checkLayout(390, 650, 340, 400);
  expect(linkRequests).toBe(1);
  expect(hostedRequests).toBe(1);
  await close.click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText("Bạn đã đóng cửa sổ liên kết. Chưa xác minh kết quả.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Kết nối tài khoản ngân hàng" })).toBeVisible();
});
