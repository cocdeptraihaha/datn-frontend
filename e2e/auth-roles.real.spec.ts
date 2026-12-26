import { expect, test } from "./support/loopback-test";
import { API, APP, DEMO_USERS, loginUser } from "./support/real-e2e";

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
