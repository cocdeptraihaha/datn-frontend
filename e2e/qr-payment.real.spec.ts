import { expect, test } from "./support/loopback-test";
import { realpathSync, readFileSync, readdirSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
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

test("merchant cancels a verified paid VietQR fixture and sees a pending refund obligation", async ({ page, request }, info) => {
  test.setTimeout(300_000);
  // Verify the runner's disposable synthetic database, never access DATN/VPS data.
  const root = realpathSync(resolve(process.env.E2E_RUN_ROOT ?? ""));
  expect(dirname(root)).toBe(realpathSync(tmpdir()));
  expect(basename(root)).toMatch(/^datn-e2e-/);
  const demo = realpathSync(join(root, "demo-data"));
  expect(dirname(demo)).toBe(root);
  const marker = JSON.parse(readFileSync(join(demo, ".datn-demo-platform.json"), "utf8"));
  expect(marker).toMatchObject({ format: "datn-demo-platform", version: 1 });
  const dbPath = realpathSync(join(demo, "tenant-goc-so.sqlite"));
  expect(dirname(dbPath)).toBe(demo);
  // Seed a matched synthetic IPN on an existing reserved, unpaid demo order.
  // The actual IPN interleaving is separately covered by Laravel contract tests.
  const fixtureScript = String.raw`
    $pdo = new PDO('sqlite:'.$argv[1]); $pdo->setAttribute(PDO::ATTR_ERRMODE,PDO::ERRMODE_EXCEPTION);
    $pdo->exec('PRAGMA foreign_keys=ON'); $pdo->beginTransaction();
    $o = $pdo->query("SELECT id, order_number, grand_total FROM orders WHERE status IN ('open','confirmed') AND fulfillment_status='unfulfilled' AND financial_status='pending' AND payment_method='cod' AND cod_collected_at IS NULL AND NOT EXISTS (SELECT 1 FROM order_refunds r WHERE r.order_id=orders.id) AND EXISTS (SELECT 1 FROM inventory_reservations i WHERE i.checkout_id=orders.order_number AND i.status='reserved') ORDER BY id DESC LIMIT 1")->fetch(PDO::FETCH_ASSOC);
    if (!$o) throw new Exception('No isolated reserved demo order');
    $amount=(int) round((float)$o['grand_total']); if ($amount<=0) throw new Exception('No positive fixture total');
    $txn='E2E-CANCEL-'.$o['id']; $transfer='E2ECANCEL'.$o['id']; $now=gmdate('Y-m-d H:i:s');
    $pdo->prepare("UPDATE orders SET payment_method='banking', financial_status='paid' WHERE id=?")->execute([$o['id']]);
    $pdo->prepare("INSERT INTO bank_hub_payments(order_id,transfer_code,token_hash,account_xid,bank_bin,bank_name,account_number,account_holder,amount_vnd,transaction_id,paid_at,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)")->execute([$o['id'],$transfer,hash('sha256',$txn),'00000000-0000-4000-8000-000000000001','970422','Fixture bank','0000000001','Synthetic demo',$amount,$txn,$now,$now,$now]);
    $pdo->prepare("INSERT INTO payment_events(order_id,event_type,actor_type,amount_dong,is_sandbox,evidence_type,evidence_reference,occurred_at,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)")->execute([$o['id'],'bank_ipn_matched','system',$amount,1,'bank_transfer',$txn,$now,$now,$now]);
    $pdo->commit(); echo json_encode(['id'=>(int)$o['id'],'amount'=>$amount,'orderNumber'=>$o['order_number']]);
  `;
  const seeded = spawnSync("php", ["-r", fixtureScript, dbPath], { encoding: "utf8" });
  expect(seeded.status, seeded.stderr).toBe(0);
  const fixture = JSON.parse(seeded.stdout) as { id: number; amount: number; orderNumber: string };

  await loginUser(page, DEMO_USERS.ownerGocSo);
  await page.waitForURL("**/admin", { timeout: 120_000, waitUntil: "domcontentloaded" });
  await page.goto(`${APP}/admin/orders/${fixture.id}`, { waitUntil: "domcontentloaded" });
  const cancel = page.getByRole("button", { name: "Hủy đơn & lập hoàn tiền" });
  await expect(cancel).toBeVisible({ timeout: 120_000 });
  await expect(page.getByText(/Không tự chuyển tiền\./)).toBeVisible();
  await info.attach("cancel paid VietQR before confirm", { body: await page.screenshot(), contentType: "image/png" });
  const response = page.waitForResponse(res => res.request().method() === "PUT" && new URL(res.url()).pathname === `/api/admin/orders/${fixture.id}/status`);
  page.once("dialog", async dialog => {
    expect(dialog.message()).toContain("không tự chuyển tiền");
    await dialog.accept();
  });
  await cancel.click();
  expect((await response).status()).toBe(200);
  await expect(cancel).toHaveCount(0);
  const token = await page.evaluate(() => localStorage.getItem("access_token"));
  const headers = { Accept: "application/json", Authorization: `Bearer ${token}`, "X-Tenant-Id": "goc-so" };
  const detail = await request.get(`${API}/admin/orders/${fixture.id}`, { headers });
  expect(detail.ok()).toBe(true);
  const data = (await detail.json()).data;
  expect(data.status).toBe("cancelled");
  expect(data.financial_status).toBe("paid");
  const obligation = data.refunds.filter((row: { is_cancellation_refund?: boolean }) => row.is_cancellation_refund);
  expect(obligation).toHaveLength(1);
  expect(obligation[0]).toMatchObject({ status: "pending", amount_dong: fixture.amount, is_sandbox: true });
  await expect(page.getByText(/Nghĩa vụ hoàn tiền do hủy đơn/)).toBeVisible({ timeout: 30_000 });
  await info.attach("cancelled order pending refund", { body: await page.screenshot(), contentType: "image/png" });
  const refundId = obligation[0].id;
  const record = page.getByRole("link", { name: `Mở hồ sơ hoàn tiền #${refundId}` });
  await expect(record).toHaveAttribute("href", `/admin/payments/refunds?refund_id=${refundId}&tenant=goc-so`);
  await record.click();
  await page.waitForURL(url => url.pathname === "/admin/payments/refunds" && url.searchParams.get("refund_id") === String(refundId));
  await expect(page.getByTestId(`refund-row-${refundId}`)).toBeVisible();
  await expect(page.locator('[data-testid^="refund-row-"]')).toHaveCount(1);

  await page.goto(`${APP}/admin/orders`, { waitUntil: "domcontentloaded" });
  const search = page.getByPlaceholder("Tìm theo mã đơn, người nhận, SĐT...");
  await search.fill(fixture.orderNumber);
  const orderRow = page.locator("tr").filter({ has: page.getByRole("link", { name: fixture.orderNumber, exact: true }) });
  await expect(orderRow).toBeVisible({ timeout: 60_000 });
  const first = data.items[0];
  await expect(orderRow.getByText(first.product_name, { exact: true })).toBeVisible();
  if (data.items.length > 1) await expect(orderRow.getByText(`và ${data.items.length - 1} sản phẩm khác`, { exact: true })).toBeVisible();
  await expect(orderRow.getByRole("link", { name: `Hoàn tiền #${refundId}` })).toHaveAttribute("href", `/admin/payments/refunds?refund_id=${refundId}&tenant=goc-so`);
  await orderRow.getByRole("link", { name: fixture.orderNumber, exact: true }).click();
  await expect(page.getByRole("heading", { name: `Đơn hàng ${fixture.orderNumber}`, exact: true })).toBeVisible();
  const firstProduct = page.getByRole("region", { name: "Sản phẩm và thanh toán" }).getByRole("listitem").first();
  await expect(firstProduct.getByRole("img")).toHaveCount(1);
  await expect(firstProduct.getByText(first.product_name, { exact: true })).toBeVisible();

});


test("buyer history shows the first historic product and own order details on mobile", async ({ page }, info) => {
  test.setTimeout(300_000);
  const root = realpathSync(resolve(process.env.E2E_RUN_ROOT ?? ""));
  expect(dirname(root)).toBe(realpathSync(tmpdir()));
  expect(basename(root)).toMatch(/^datn-e2e-/);
  const demo = realpathSync(join(root, "demo-data"));
  expect(dirname(demo)).toBe(root);
  expect(JSON.parse(readFileSync(join(demo, ".datn-demo-platform.json"), "utf8")))
    .toMatchObject({ format: "datn-demo-platform", version: 1 });
  const dbPath = realpathSync(join(demo, "tenant-goc-so.sqlite"));
  expect(dirname(dbPath)).toBe(demo);
  // Read only a synthetic demo customer's multi-line order from the runner.
  const query = String.raw`
    $db=new PDO('sqlite:'.$argv[1]); $db->exec('PRAGMA query_only=ON');
    $row=$db->query("SELECT o.order_number,c.email,(SELECT COUNT(*) FROM order_items i WHERE i.order_id=o.id) AS lines,(SELECT product_name FROM order_items i WHERE i.order_id=o.id ORDER BY id LIMIT 1) AS first_name FROM orders o JOIN customers c ON c.id=o.customer_id WHERE c.customer_account_id IS NOT NULL AND (SELECT COUNT(*) FROM order_items i WHERE i.order_id=o.id)>1 ORDER BY o.id DESC LIMIT 1")->fetch(PDO::FETCH_ASSOC);
    if(!$row) throw new Exception('No synthetic multitem buyer order'); echo json_encode($row);
  `;
  const selected = spawnSync("php", ["-r", query, dbPath], { encoding: "utf8" });
  expect(selected.status, selected.stderr).toBe(0);
  const fixture = JSON.parse(selected.stdout) as { order_number: string; email: string; lines: number; first_name: string };
  expect(fixture.email).toMatch(/@example\.invalid$/);
  const logs = realpathSync(join(root, "backend", "storage", "logs"));
  expect(logs.startsWith(root + (process.platform === "win32" ? "\\" : "/"))).toBe(true);
  const readFixtureOtp = () => {
    const content = readdirSync(logs).filter(name => name.endsWith(".log")).map(name => readFileSync(join(logs,name),"utf8")).join("\n");
    const matches = [...content.matchAll(/CUSTOMER_OTP \{"email":"([^"]+)","code":"(\d{6})"\}/g)];
    return matches.filter(match => match[1] === fixture.email).at(-1)?.[2] ?? "";
  };

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${STORE_GOC_SO}/account`, { waitUntil: "domcontentloaded" });
  const loginHeading = page.getByRole("heading", { name: "Đăng nhập để xem tài khoản" });
  await expect(loginHeading).toBeVisible({ timeout: 120_000 });
  await loginHeading.locator("..").getByRole("button", { name: "Đăng nhập", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Email").fill(fixture.email);
  const otpResponse = page.waitForResponse(r => r.request().method() === "POST" && r.url().includes("/customer/otp/request"));
  await dialog.getByRole("button", { name: "Gửi mã đăng nhập" }).click();
  expect((await otpResponse).ok()).toBe(true);
  // The isolated local runner explicitly enables OTP log; never touch any
  // production or existing account log. Do not print the generated OTP.
  await expect.poll(() => readFixtureOtp().length, { timeout: 15_000 }).toBe(6);
  await dialog.getByLabel("Mã đăng nhập").fill(readFixtureOtp());
  const verify = page.waitForResponse(r => r.request().method() === "POST" && r.url().includes("/customer/otp/verify"));
  await dialog.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  expect((await verify).ok()).toBe(true);
  await page.getByRole("searchbox", { name: "Tìm theo mã đơn hàng" }).fill(fixture.order_number);
  await page.getByRole("button", { name: "Tìm", exact: true }).click();
  const orderCode = page.getByRole("button", { name: `Xem chi tiết đơn ${fixture.order_number}` });
  const card = page.getByRole("listitem").filter({ has: orderCode });
  await expect(card).toHaveCount(1);
  const title = card.getByText(fixture.first_name, { exact: true });
  await expect(title).toBeVisible();
  await expect(card.getByText(`và ${fixture.lines - 1} sản phẩm khác`, { exact: true })).toBeVisible();
  const firstBox = await title.boundingBox();
  const codeBox = await orderCode.boundingBox();
  expect(firstBox!.y).toBeLessThan(codeBox!.y);
  expect(await card.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await expect(card.getByRole("img")).toHaveCount(1);
  await info.attach("buyer order preview mobile", { body: await page.screenshot(), contentType: "image/png" });
  await orderCode.click();
  await expect(page.getByRole("dialog").getByText(`Mã đơn ${fixture.order_number}`, { exact: true })).toBeVisible();
  await expect.poll(async () => await page.getByRole("dialog").getByRole("img").count()).toBeGreaterThanOrEqual(fixture.lines);
});
