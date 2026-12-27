import { expect, test } from "./support/loopback-test";
import { API, APP, PLATFORM, PLATFORM_API, DEMO_USERS, loginUser } from "./support/real-e2e";

test("owner signs in to Merchant Admin and signs out", async ({ page }) => {
  await loginUser(page, DEMO_USERS.ownerBepNha);
  await page.waitForURL("**/admin", { timeout: 120_000, waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Tổng quan cửa hàng" })).toBeVisible({
    timeout: 120_000,
  });

  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await expect(page).toHaveURL(/auth[/]login$/, { timeout: 30_000 });
  expect(await page.evaluate(() => localStorage.getItem("access_token"))).toBeNull();
});

test("staff can open assigned catalog sections but is denied staff management", async ({
  page,
}) => {
  await loginUser(page, DEMO_USERS.staffCatalogBepNha);
  await page.waitForURL("**/admin", { timeout: 120_000, waitUntil: "domcontentloaded" });

  await page.goto(`${APP}/admin/products`, { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Sản phẩm & Biến thể" })).toBeVisible({
    timeout: 120_000,
  });
  await expect(page.getByRole("link", { name: "Sản phẩm & Biến thể" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Nhân viên" })).toHaveCount(0);

  await page.goto(`${APP}/admin/staff`, { waitUntil: "domcontentloaded" });
  await expect(page.getByText("Bạn không có quyền quản lý nhân viên.")).toBeVisible({
    timeout: 60_000,
  });
});

test("owner dashboard keeps action queue first and fits desktop and phone", async ({ page }) => {
  await loginUser(page, DEMO_USERS.ownerBepNha);
  await page.waitForURL("**/admin", { timeout: 120_000, waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Cần xử lý ngay" })).toBeVisible({ timeout: 120_000 });
  const sections = page.getByRole("region", { name: /^(Cần xử lý ngay|Kết quả theo kỳ|Hoạt động gần đây)$/ });
  await expect(sections).toHaveCount(3);
  const ordered = await sections.evaluateAll((nodes) => nodes.map((el) => el.getBoundingClientRect().top + window.scrollY));
  expect(ordered[1]).toBeGreaterThan(ordered[0]);
  expect(ordered[2]).toBeGreaterThan(ordered[1]);
  await expect(page.getByRole("link", { name: /Đơn chờ xử lý/ })).toHaveAttribute("href", "/admin/orders?status=open");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("heading", { name: "Cần xử lý ngay" })).toBeVisible();
  const viewport = await page.evaluate(() => ({
    width: window.innerWidth,
    pageWidth: document.documentElement.scrollWidth,
  }));
  expect(viewport.pageWidth).toBeLessThanOrEqual(viewport.width + 1);
  const preset = page.getByRole("button", { name: "7 ngày", exact: true });
  await preset.click();
  await expect(preset).toHaveAttribute("aria-pressed", "true", { timeout: 30000 });
  await expect(page.getByRole("heading", { name: "Hoạt động gần đây" })).toBeVisible();
});

test("merchant AI opens deterministic overview without calling chat provider", async ({ page }) => {
  await loginUser(page, DEMO_USERS.ownerBepNha);
  await page.waitForURL("**/admin", { timeout: 120_000, waitUntil: "domcontentloaded" });
  await page.goto(`${APP}/admin/ai/settings`, { waitUntil: "domcontentloaded" });
  const merchant = page.getByRole("switch", { name: "Trợ lý AI cho merchant" });
  const orders = page.getByRole("switch", { name: "Đơn hàng" });
  await expect(merchant).toBeVisible({ timeout: 120000 });
  for (const toggle of [merchant, orders]) if ((await toggle.getAttribute("aria-checked")) === "false") await toggle.click();
  const saved = page.waitForResponse((response) => response.url().includes("/admin/ai/settings") && response.request().method() === "PUT");
  await page.getByRole("button", { name: "Lưu cài đặt" }).click();
  expect((await saved).ok()).toBeTruthy();
  let chatCalls = 0;
  let overviewCalls = 0;
  page.on("request", (request) => {
    if (request.url().includes("/admin/ai/chat") && request.method() === "POST") chatCalls++;
    if (request.url().includes("/admin/ai/overview") && request.method() === "GET") overviewCalls++;
  });
  await page.goto(`${APP}/admin`, { waitUntil: "domcontentloaded" });
  const open = page.getByRole("button", { name: "Mở trợ lý AI" });
  await expect(open).toBeVisible({ timeout: 120000 });
  expect(overviewCalls).toBe(0);
  await open.click();
  const summary = page.getByRole("region", { name: "Tóm tắt cửa hàng" });
  await expect(summary.getByText(/Đơn chờ/).first()).toBeVisible({ timeout: 30000 });
  expect(chatCalls).toBe(0);
  expect(overviewCalls).toBe(1);
  await page.screenshot({ path: "e2e/artifacts/merchant-ai-overview-desktop.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(summary).toBeVisible();
  await page.screenshot({ path: "e2e/artifacts/merchant-ai-overview-mobile.png" });
  await page.getByRole("button", { name: "Đóng trợ lý AI" }).click();
  await open.click();
  await expect(summary.getByText(/Đơn chờ/).first()).toBeVisible();
  expect(overviewCalls).toBe(1);
  expect(chatCalls).toBe(0);

  // Deterministic shortcut uses the real API and needs no model key.
  const aiDialog = page.getByRole("dialog", { name: "Trợ lý AI" });
  await aiDialog.getByRole("button", { name: "Đơn hàng", exact: true }).click();
  const responseText = aiDialog.getByTestId("ai-message-text").last();
  await expect(responseText.locator("ul li").first()).toBeVisible({ timeout: 30000 });
  expect(await responseText.locator("ul li").count()).toBeGreaterThanOrEqual(2);
  expect(await responseText.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await page.screenshot({ path: "e2e/artifacts/merchant-ai-formatted-mobile.png" });
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(responseText.locator("ul li").first()).toBeVisible();
  expect(await responseText.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await page.screenshot({ path: "e2e/artifacts/merchant-ai-formatted-desktop.png" });
  expect(chatCalls).toBe(1);
});


test("inventory history uses the selected tenant across two real merchant sessions", async ({ page, request }) => {
  test.setTimeout(300_000);
  // Only this runner's isolated, synthetic SQLite demo may receive adjustments.
  expect(new URL(API).hostname).toBe("localhost");
  let previousSku: string | null = null;
  const shops = [
    { email: DEMO_USERS.ownerBepNha, tenant: "bep-nha", other: "goc-so" },
    { email: DEMO_USERS.ownerGocSo, tenant: "goc-so", other: "bep-nha" },
  ];

  for (const shop of shops) {
    await loginUser(page, shop.email);
    await page.waitForURL("**/admin", { timeout: 120_000, waitUntil: "domcontentloaded" });
    const token = await page.evaluate(() => localStorage.getItem("access_token"));
    expect(Boolean(token)).toBe(true);
    const headers = { Accept: "application/json", Authorization: `Bearer ${token}`, "X-Tenant-Id": shop.tenant };

    const levels = await request.get(`${API}/admin/inventory/levels`, { headers });
    expect(levels.ok()).toBe(true);
    const level = (await levels.json()).data[0] as { location_id: number; variant_id: number; variant: { sku: string } };
    expect(level.variant.sku).toBeTruthy();
    const adjustment = await request.post(`${API}/admin/inventory/adjust`, {
      headers,
      data: { location_id: level.location_id, variant_id: level.variant_id, qty: 1, type: "on_hand", reason: "e2e_history_scope" },
    });
    expect(adjustment.ok()).toBe(true);

    // Existing tenancy middleware still denies a forged other-shop header.
    const denied = await request.get(`${API}/admin/inventory/movements`, {
      headers: { ...headers, "X-Tenant-Id": shop.other },
    });
    expect(denied.status()).toBe(403);

    await page.goto(`${APP}/admin/inventory`, { waitUntil: "domcontentloaded" });
    const history = page.getByRole("tab", { name: "Lịch sử tồn kho" });
    await expect(history).toBeVisible({ timeout: 120_000 });
    const pending = page.waitForResponse((response) =>
      response.request().method() === "GET" && new URL(response.url()).pathname.endsWith("/admin/inventory/movements"));
    await history.click();
    const response = await pending;
    expect(response.ok()).toBe(true);
    expect(response.request().headers()["x-tenant-id"]).toBe(shop.tenant);
    const table = page.getByRole("region", { name: "Bảng lịch sử tồn kho" });
    await expect(table.getByText(level.variant.sku, { exact: true }).first()).toBeVisible({ timeout: 30_000 });
    if (previousSku && previousSku !== level.variant.sku) {
      await expect(table.getByText(previousSku, { exact: true })).toHaveCount(0);
    }

    const filter = page.getByRole("textbox", { name: "Tìm sản phẩm / SKU" });
    await filter.fill(level.variant.sku);
    const filtered = page.waitForResponse((r) =>
      new URL(r.url()).pathname.endsWith("/admin/inventory/movements") &&
      new URL(r.url()).searchParams.get("search") === level.variant.sku);
    await page.getByRole("button", { name: "Áp dụng" }).click();
    const filteredResponse = await filtered;
    expect(filteredResponse.ok()).toBe(true);
    expect(filteredResponse.request().headers()["x-tenant-id"]).toBe(shop.tenant);
    await expect(table.getByText(level.variant.sku, { exact: true }).first()).toBeVisible();
    previousSku = level.variant.sku;
    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await page.waitForURL(/auth[/]login$/, { timeout: 30_000 });
  }
});


test("superadmin mobile navigation overlays content and restores keyboard focus", async ({ page }, info) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${PLATFORM}/auth/login?switch=1`, { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Đăng nhập quản trị nền tảng" })).toBeVisible({ timeout: 120_000 });
  await expect(page.getByRole("link", { name: "Tạo tài khoản" })).toHaveCount(0);
  await loginUser(page, DEMO_USERS.superadmin, PLATFORM);
  await page.waitForURL("**/superadmin", { timeout: 120_000, waitUntil: "domcontentloaded" });

  const menu = page.getByRole("button", { name: "Mở điều hướng" });
  const main = page.getByRole("main");
  await expect(menu).toBeVisible();
  await expect(main.locator("h1").first()).toBeVisible({ timeout: 120_000 });
  const mainTop = async () => await main.evaluate(el => el.getBoundingClientRect().top + window.scrollY);
  const originalY = await mainTop();
  const headerHeight = await page.getByRole("banner").boundingBox();
  expect(headerHeight!.height).toBeLessThanOrEqual(64);
  await expect(page.getByRole("navigation", { name: "Điều hướng quản trị" })).toHaveCount(0);

  await menu.click();
  const dialog = page.getByRole("dialog", { name: "Điều hướng quản trị nền tảng" });
  const close = dialog.getByRole("button", { name: "Đóng điều hướng" });
  await expect(dialog).toBeVisible();
  await expect(close).toBeFocused();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  const bounds = await dialog.boundingBox();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.width).toBeLessThanOrEqual(390);
  expect(bounds!.height).toBeLessThanOrEqual(844);
  expect(Math.abs((await mainTop()) - originalY)).toBeLessThanOrEqual(1);
  await expect(dialog.getByRole("link", { name: "Tổng quan nền tảng" })).toHaveAttribute("aria-current", "page");
  // Native modal: a programmatic focus attempt outside the dialog cannot
  // move keyboard focus into the background page.
  await page.locator('header button[aria-label="Đăng xuất"]').evaluate((el: HTMLButtonElement) => el.focus());
  expect(await dialog.evaluate(el => el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Tab");
  expect(await dialog.evaluate(el => el.contains(document.activeElement))).toBe(true);
  await page.screenshot({ path: info.outputPath("superadmin-drawer-mobile.png") });
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(menu).toBeFocused();
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  expect(Math.abs((await mainTop()) - originalY)).toBeLessThanOrEqual(1);

  // Close by backdrop, then choose a real permitted route.
  await menu.click();
  await expect(dialog).toBeVisible();
  await page.mouse.click(384, 400);
  await expect(dialog).not.toBeVisible();
  await menu.click();
  await dialog.getByRole("link", { name: "Cửa hàng (Tenants)" }).click();
  await page.waitForURL("**/superadmin/tenants", { timeout: 60_000 });
  await expect(dialog).not.toBeVisible();
  await expect(menu).toHaveAttribute("aria-expanded", "false");

  // Open menu is also closed when changing to desktop navigation.
  await menu.click();
  await expect(dialog).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(dialog).not.toBeVisible();
  await expect(menu).not.toBeVisible();
  const desktopNav = page.getByRole("navigation", { name: "Điều hướng quản trị" });
  await expect(desktopNav).toBeVisible();
  await expect(desktopNav.getByRole("link", { name: "Cửa hàng (Tenants)" })).toHaveAttribute("aria-current", "page");
  await page.screenshot({ path: info.outputPath("superadmin-desktop-navigation.png") });
});

test("superadmin reporting and exact billing links work on desktop and mobile", async ({ page }, info) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await loginUser(page, DEMO_USERS.superadmin, PLATFORM);
  await page.waitForURL("**/superadmin", { timeout: 120_000, waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Tổng quan nền tảng" })).toBeVisible({ timeout: 120_000 });
  await expect(page.getByText("Không có cảnh báo vận hành đang mở.")).toBeVisible({ timeout: 60_000 });
  const alerts = page.getByRole("region", { name: "Cảnh báo vận hành" });
  expect((await alerts.boundingBox())?.y).toBeLessThan(900);
  await expect(page.getByText("Phí SaaS thu ròng (mô phỏng)", { exact: true })).toBeVisible();
  const allTimeResponse = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return url.pathname.endsWith("/superadmin/dashboard") && url.searchParams.get("all_time") === "1" && response.ok();
  });
  await page.getByLabel("Khoảng thời gian").selectOption("all");
  const report = (await (await allTimeResponse).json()).data;
  expect(report.period.all_time).toBe(true);
  expect(report.metrics.new_tenants_in_period).toBeGreaterThanOrEqual(2);
  expect(report.growth.reduce((total: number, item: { new_tenants: number }) => total + item.new_tenants, 0)).toBe(report.metrics.new_tenants_in_period);
  await expect(page.getByText(/Khoảng dữ liệu: Toàn bộ thời gian/)).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText("Cửa hàng mới trong kỳ").locator("../..")).toContainText(String(report.metrics.new_tenants_in_period));
  await page.screenshot({ path: info.outputPath("superadmin-dashboard-desktop.png") });

  await page.setViewportSize({ width: 390, height: 844 });
  expect((await alerts.boundingBox())?.y).toBeLessThan(844);
  await page.screenshot({ path: info.outputPath("superadmin-dashboard-mobile.png") });
  await page.goto(PLATFORM + "/superadmin/invoices");
  const mobile = page.getByRole("region", { name: "Danh sách hóa đơn nền tảng" });
  const paid = mobile.locator("li").filter({ hasText: "DEMO-INV-BEP-0001" });
  await expect(paid).toBeVisible({ timeout: 120_000 });
  const pending = mobile.locator("li").filter({ hasText: "DEMO-INV-BEP-0002" });
  await expect(pending).toBeVisible();
  await pending.locator("summary").click();
  await expect(pending.getByRole("button", { name: "Hủy hóa đơn", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
  // The demo seeder creates invoices but not SaaS transaction rows.
  // Record one synthetic sandbox payment only in this runner's isolated SQLite demo.
  expect(new URL(PLATFORM).hostname).toBe("platform.localhost");
  expect(new URL(API).hostname).toBe("localhost");
  // Seed invoices are historical samples without expiry; create a valid fresh invoice
  // through the authenticated platform API instead of the removed create UI.
  await expect(page.getByRole("button", { name: "Tạo hóa đơn", exact: true })).toHaveCount(0);
  const token = await page.evaluate(() => localStorage.getItem("access_token"));
  expect(Boolean(token)).toBe(true);
  const created = await page.evaluate(
    async ({ token: authToken, url }) => {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ tenant_id: "bep-nha", amount: 123456 }),
      });
      if (response.status !== 201) {
        throw new Error(`Unexpected invoice create status ${response.status}`);
      }
      const payload = await response.json();
      return payload.data as { id: number; invoice_number: string };
    },
    { token, url: `${PLATFORM_API}/superadmin/invoices` },
  );
  await page.reload({ waitUntil: "domcontentloaded" });
  const freshInvoice = mobile.locator("li").filter({ hasText: created.invoice_number });
  await expect(freshInvoice).toBeVisible({ timeout: 60_000 });
  await freshInvoice.locator("summary").click();
  await freshInvoice.getByRole("button", { name: "Thanh toán sandbox", exact: true }).click();
  const payDialog = page.getByRole("dialog", { name: "Thanh toán hóa đơn (sandbox)" });
  await expect(payDialog).toBeVisible();
  await payDialog.getByRole("button", { name: "Thanh toán sandbox", exact: true }).click();
  await expect(payDialog).not.toBeVisible({ timeout: 60_000 });
  await expect(freshInvoice.getByText("Đã thanh toán", { exact: true })).toBeVisible({ timeout: 60_000 });
  await page.screenshot({ path: info.outputPath("superadmin-invoices-mobile.png") });
  const transactionLink = freshInvoice.getByRole("link", { name: "Giao dịch", exact: true });
  if (!(await transactionLink.isVisible())) await freshInvoice.locator("summary").click();
  const target = new URL((await transactionLink.getAttribute("href"))!, PLATFORM);
  const invoiceId = target.searchParams.get("platform_invoice_id");
  expect(invoiceId).toBe(String(created.id));
  expect(target.searchParams.get("tenant_id")).toBe("bep-nha");
  await transactionLink.click();
  await expect(page.getByLabel("Mã hóa đơn nền tảng")).toHaveValue(invoiceId!, { timeout: 120_000 });
  await page.setViewportSize({ width: 1440, height: 900 });
  const reverseLink = page.locator("table").first().locator("a").filter({ hasText: "#" + invoiceId }).first();
  await expect(reverseLink).toBeVisible({ timeout: 30_000 });
  await reverseLink.click();
  await expect(page).toHaveURL(new RegExp("invoice_id=" + invoiceId));
  // Desktop table may be wrapped in a named scroll region; assert visible data, not DOM classes.
  await expect(page.getByText(created.invoice_number, { exact: true })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText("DEMO-INV-BEP-0001", { exact: true })).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(PLATFORM + "/superadmin/payments");
  await expect(page.getByRole("region", { name: "Danh sách kết nối thanh toán cửa hàng" })).toBeVisible({ timeout: 120_000 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
  await page.goto(PLATFORM + "/superadmin/subscriptions");
  await expect(page.getByRole("region", { name: "Danh sách đăng ký gói" })).toBeVisible({ timeout: 120_000 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
});


test("superadmin nullable plan limits and merchant quota guards use real entitlements", async ({ page }, testInfo) => {
  test.setTimeout(600_000);
  // This test only runs through npm run test:e2e and its disposable demo SQLite.
  expect(new URL(API).hostname).toBe("localhost");
  expect(new URL(PLATFORM).hostname).toBe("platform.localhost");

  await loginUser(page, DEMO_USERS.superadmin, PLATFORM);
  await expect(page).toHaveURL(PLATFORM + "/superadmin", { timeout: 120_000 });
  await page.goto(PLATFORM + "/superadmin/plans", { waitUntil: "domcontentloaded" });
  const scale = page.locator("article").filter({ has: page.getByRole("heading", { name: "Demo Scale", exact: true }) });
  await expect(scale).toBeVisible({ timeout: 120_000 });
  await expect(scale.getByText("Không giới hạn", { exact: true }).first()).toBeVisible();
  await scale.getByRole("button", { name: "Chỉnh sửa gói Demo Scale" }).click();
  const planDialog = page.getByRole("dialog");
  await expect(planDialog.getByLabel("Sản phẩm tối đa")).toHaveValue("");
  await expect(planDialog.getByLabel("Nhân viên tối đa")).toHaveValue("");
  await expect(planDialog.getByLabel("AI quản trị")).toHaveValue("default");
  await planDialog.getByLabel("Nhân viên tối đa").fill("0");
  await planDialog.getByLabel("AI quản trị").selectOption("disabled");
  await expect(planDialog.getByLabel("Nhân viên tối đa")).toHaveValue("0");
  await page.screenshot({ path: testInfo.outputPath("plan-null-zero-desktop.png") });
  await planDialog.getByRole("button", { name: "Hủy" }).click();

  await scale.getByRole("button", { name: "Chỉnh sửa gói Demo Scale" }).click();
  const unchanged = page.getByRole("dialog");
  await expect(unchanged.getByLabel("Nhân viên tối đa")).toHaveValue("");
  const savePlan = page.waitForResponse((response) =>
    response.request().method() === "PUT" && /\/superadmin\/plans\/\d+$/.test(new URL(response.url()).pathname));
  await unchanged.getByRole("button", { name: "Cập nhật gói" }).click();
  const savedPlan = await savePlan;
  expect(savedPlan.ok()).toBe(true);
  expect(savedPlan.request().postDataJSON()).not.toHaveProperty("limits");
  await expect(unchanged).toHaveCount(0);
  await expect(scale.getByText("Không giới hạn", { exact: true }).first()).toBeVisible();

  const merchant = await page.context().newPage();
  let overrideApplied = false;
  const resourcePage = PLATFORM + "/superadmin/resource-usage";
  const tenantRow = page.getByRole("row").filter({ hasText: "Bếp Nhà" });
  const keys = ["products", "staff", "storage_mb"] as const;
  const labels = { products: "Sản phẩm", staff: "Nhân viên", storage_mb: "Dung lượng media" };
  const unit = { products: "", staff: "", storage_mb: " MB" };

  const refreshMerchant = async () => {
    const pending = merchant.waitForResponse((response) => response.request().method() === "GET" &&
      new URL(response.url()).pathname.endsWith("/admin/subscription/entitlements"), { timeout: 120_000 });
    await merchant.goto(APP + "/admin/subscription", { waitUntil: "domcontentloaded" });
    const response = await pending;
    expect(response.ok()).toBe(true);
    expect(response.request().headers()["x-tenant-id"]).toBe("bep-nha");
    const data = (await response.json()).data;
    expect(data.tenant_id).toBe("bep-nha");
    expect(data.active).toBe(true);
    const summary = merchant.getByRole("region", { name: "Quyền và hạn mức hiệu lực" });
    await expect(summary.getByText(data.plan.name, { exact: true })).toBeVisible({ timeout: 120_000 });
    return { summary, data };
  };

  try {
    await loginUser(merchant, DEMO_USERS.ownerBepNha);
    await merchant.waitForURL("**/admin", { timeout: 120_000, waitUntil: "domcontentloaded" });
    const { summary, data } = await refreshMerchant();
    const format = (value: number) => value.toLocaleString("vi-VN", { maximumFractionDigits: 2 });
    for (const key of keys) {
      const article = summary.locator("article").filter({ has: merchant.getByRole("heading", { name: labels[key], exact: true }) });
      const storage = key === "storage_mb";
      const used = storage ? data.storage_bytes / 1048576 : data.usage[key];
      const cap = storage ? (data.storage_limit_bytes === null ? null : data.storage_limit_bytes / 1048576) : data.limits[key];
      const left = storage ? (data.storage_remaining_bytes === null ? null : data.storage_remaining_bytes / 1048576) : data.remaining[key];
      expect(typeof used).toBe("number");
      await expect(article).toContainText(format(used) + unit[key] + " / " + (cap === null ? "Không giới hạn" : format(cap) + unit[key]));
      if (left !== null && cap !== null && used < cap) await expect(article).toContainText("Còn " + format(left) + unit[key]);
    }
    await summary.screenshot({ path: testInfo.outputPath("merchant-entitlement-desktop.png") });
    await merchant.setViewportSize({ width: 390, height: 844 });
    await expect(summary).toBeVisible();
    expect(await merchant.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    await summary.screenshot({ path: testInfo.outputPath("merchant-entitlement-mobile.png") });

    await page.goto(resourcePage, { waitUntil: "domcontentloaded" });
    await expect(tenantRow).toBeVisible({ timeout: 120_000 });
    await tenantRow.getByRole("button", { name: "Hạn mức", exact: true }).click();
    const limitDialog = page.getByRole("dialog");
    for (const key of keys) {
      const field = limitDialog.getByRole("group", { name: labels[key], exact: true });
      await expect(field.getByRole("radio", { name: "Kế thừa gói" })).toBeChecked();
      await field.getByRole("radio", { name: "Đặt ngoại lệ" }).check();
      await field.getByRole("spinbutton", { name: /Giới hạn tối đa/ }).fill("0");
    }
    await limitDialog.getByRole("textbox", { name: /Lý do điều chỉnh/ }).fill("E2E isolated: verify blocked additions at zero quota");
    const setLimits = page.waitForResponse((response) => response.request().method() === "PUT" &&
      new URL(response.url()).pathname.endsWith("/superadmin/tenants/bep-nha/limits"));
    await limitDialog.getByRole("button", { name: "Lưu hạn mức" }).click();
    const changed = await setLimits;
    expect(changed.ok()).toBe(true);
    overrideApplied = true;
    expect(changed.request().postDataJSON()).toMatchObject({ limits: { max_products: 0, max_staff: 0, max_storage_mb: 0 } });
    await expect(limitDialog).toHaveCount(0);

    const limited = await refreshMerchant();
    expect(limited.data.limits).toMatchObject({ products: 0, staff: 0, storage_mb: 0 });
    expect(limited.data.remaining).toMatchObject({ products: 0, staff: 0, storage_mb: 0 });
    for (const key of keys) {
      const article = limited.summary.locator("article").filter({ has: merchant.getByRole("heading", { name: labels[key], exact: true }) });
      await expect(article).toContainText(/Vượt hạn mức|Đã dùng hết/);
    }
    await merchant.setViewportSize({ width: 1280, height: 900 });
    for (const target of [
      { path: "/admin/products", button: "Thêm sản phẩm" },
      { path: "/admin/staff", button: "Gửi lời mời" },
      { path: "/admin/media", button: "Tải lên tệp mới" },
    ]) {
      await merchant.goto(APP + target.path, { waitUntil: "domcontentloaded" });
      await expect(merchant.getByRole("button", { name: target.button, exact: true })).toBeDisabled({ timeout: 120_000 });
      await expect(merchant.getByText(/Đã vượt hạn mức|Đã dùng hết hạn mức/).first()).toBeVisible({ timeout: 120_000 });
      await merchant.screenshot({ path: testInfo.outputPath("quota-zero-" + target.path.split("/").pop() + ".png") });
    }
  } finally {
    await merchant.close();
    if (overrideApplied) {
      await page.goto(resourcePage, { waitUntil: "domcontentloaded" });
      await expect(tenantRow).toBeVisible({ timeout: 120_000 });
      await tenantRow.getByRole("button", { name: "Hạn mức", exact: true }).click();
      const reset = page.getByRole("dialog");
      for (const key of keys) {
        await reset.getByRole("group", { name: labels[key], exact: true })
          .getByRole("radio", { name: "Kế thừa gói" }).check();
      }
      await reset.getByRole("textbox", { name: /Lý do điều chỉnh/ }).fill("E2E isolated: restore initial plan quota inheritance");
      const restored = page.waitForResponse((response) => response.request().method() === "PUT" &&
        new URL(response.url()).pathname.endsWith("/superadmin/tenants/bep-nha/limits"));
      await reset.getByRole("button", { name: "Lưu hạn mức" }).click();
      const response = await restored;
      expect(response.ok()).toBe(true);
      expect(response.request().postDataJSON().reset).toEqual(["max_products", "max_staff", "max_storage_mb"]);
      await expect(reset).toHaveCount(0);
    }
  }
});
