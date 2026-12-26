import { expect, test, type Response } from "./support/loopback-test";
import { API, APP, DEMO_USERS, STORE_BEP_NHA, loginUser } from "./support/real-e2e";

const SEARCH_PLACEHOLDER = "Tìm theo tên sản phẩm, thương hiệu, mã SKU...";

async function expectResponseStatus(response: Response, expected: number, label: string) {
  const body = await response.text();
  expect(response.status(), `${label}: ${body}`).toBe(expected);
}

test("merchant creates, edits and deletes a product and storefront visibility follows", async ({
  page,
}) => {
  test.setTimeout(600_000);

  const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  const slug = `e2e-catalog-${stamp}`;
  const createdName = `E2E Catalog ${stamp}`;
  const updatedName = `E2E Catalog Updated ${stamp}`;

  await loginUser(page, DEMO_USERS.ownerBepNha);
  await page.waitForURL("**/admin", { timeout: 120_000, waitUntil: "domcontentloaded" });

  await page.goto(`${APP}/admin/products/new`, { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Thêm sản phẩm mới" })).toBeVisible({
    timeout: 120_000,
  });
  await page.locator("#product-name").fill(createdName);
  await page.locator("#product-slug").fill(slug);
  await page.locator("#product-base-price").fill("199000");
  const createResponsePromise = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      new URL(response.url()).pathname === "/api/admin/products",
  );
  await page.getByRole("button", { name: "Lưu sản phẩm" }).click();
  await expectResponseStatus(await createResponsePromise, 201, "POST /admin/products");
  await page.waitForURL(/\/admin\/products\/?$/, { timeout: 120_000, waitUntil: "domcontentloaded" });

  await page.getByPlaceholder(SEARCH_PLACEHOLDER).fill(stamp);
  const row = page.locator("tr", { hasText: slug });
  await expect(row).toBeVisible({ timeout: 60_000 });
  await expect(row).toContainText(createdName);

  const storefront = await page.context().newPage();
  try {
    await storefront.goto(`${STORE_BEP_NHA}/products/${slug}`, { waitUntil: "domcontentloaded" });
    await expect(storefront.getByRole("heading", { name: createdName })).toBeVisible({
      timeout: 120_000,
    });

    await row.getByTitle("Chỉnh sửa sản phẩm").click();
    await page.waitForURL(/\/admin\/products\/\d+$/, { timeout: 60_000, waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Chỉnh sửa sản phẩm" })).toBeVisible({
      timeout: 120_000,
    });
    await expect(page.locator("#product-name")).toHaveValue(createdName, { timeout: 120_000 });
    await page.locator("#product-name").fill(updatedName);
    const updateResponsePromise = page.waitForResponse(
      (response) =>
        response.request().method() === "PUT" &&
        /^\/api\/admin\/products\/\d+$/.test(new URL(response.url()).pathname),
    );
    await page.getByRole("button", { name: "Lưu thay đổi" }).click();
    await expectResponseStatus(await updateResponsePromise, 200, "PUT /admin/products");
    await page.waitForURL(/\/admin\/products\/?$/, { timeout: 120_000, waitUntil: "domcontentloaded" });

    await page.getByPlaceholder(SEARCH_PLACEHOLDER).fill(stamp);
    await expect(row).toContainText(updatedName, { timeout: 60_000 });

    await storefront.reload({ waitUntil: "domcontentloaded" });
    await expect(storefront.getByRole("heading", { name: updatedName })).toBeVisible({
      timeout: 120_000,
    });

    page.once("dialog", (dialog) => dialog.accept());
    const deleteResponsePromise = page.waitForResponse(
      (response) =>
        response.request().method() === "DELETE" &&
        /^\/api\/admin\/products\/\d+$/.test(new URL(response.url()).pathname),
    );
    await row.getByTitle("Xóa sản phẩm").click();
    await expectResponseStatus(await deleteResponsePromise, 200, "DELETE /admin/products");
    await expect(row).toHaveCount(0, { timeout: 60_000 });

    await storefront.goto(`${STORE_BEP_NHA}/products/${slug}`, { waitUntil: "domcontentloaded" });
    await expect(
      storefront.getByRole("heading", { name: "Không tìm thấy sản phẩm" }),
    ).toBeVisible({ timeout: 120_000 });
  } finally {
    await storefront.close();
  }
});

test("storefront AI keeps a verified recent context and accepts an arbitrary strict budget", async ({ page }, testInfo) => {
  test.setTimeout(240_000);
  await loginUser(page, DEMO_USERS.ownerBepNha);
  await page.waitForURL("**/admin", { timeout: 120_000, waitUntil: "domcontentloaded" });
  await page.goto(`${APP}/admin/ai/settings`, { waitUntil: "domcontentloaded" });
  const storefrontToggle = page.getByRole("switch", { name: "Trợ lý AI trên storefront" });
  await expect(storefrontToggle).toBeVisible({ timeout: 120_000 });
  if ((await storefrontToggle.getAttribute("aria-checked")) !== "true") {
    await storefrontToggle.click();
    const saved = page.waitForResponse((response) =>
      response.url().includes("/admin/ai/settings") && response.request().method() === "PUT");
    await page.getByRole("button", { name: "Lưu cài đặt" }).click();
    expect((await saved).ok()).toBeTruthy();
  }

  const shop = await page.context().newPage();
  try {
    await shop.goto(STORE_BEP_NHA, { waitUntil: "domcontentloaded" });
    const open = shop.getByRole("button", { name: "Mở trợ lý sản phẩm" });
    await expect(open).toBeVisible({ timeout: 120_000 });
    await open.click();
    const dialog = shop.getByRole("dialog", { name: "Trợ lý sản phẩm" });
    const input = dialog.getByRole("textbox", { name: "Nhập câu hỏi cho trợ lý sản phẩm" });
    await dialog.getByRole("button", { name: "Nhập ngân sách khác" }).click();
    await expect(input).toHaveValue("Tìm sản phẩm dưới ");

    const isChat = (r: Response) => r.request().method() === "POST" && new URL(r.url()).pathname === "/api/ai/storefront/chat";
    await input.fill("Tìm sản phẩm dưới 350k");
    const initial = shop.waitForResponse(isChat);
    await dialog.getByRole("button", { name: "Gửi câu hỏi" }).click();
    const firstResponse = await initial;
    expect(firstResponse.ok()).toBeTruthy();
    const first = (await firstResponse.json()).data;
    expect(first.products.length).toBeGreaterThanOrEqual(2);
    expect(first.products.every((p: { price: number }) => p.price < 350000)).toBeTruthy();
    expect(typeof first.context_token).toBe("string");
    expect(firstResponse.request().postDataJSON().context_token).toBeUndefined();
    expect((await firstResponse.request().allHeaders()).authorization).toBeUndefined();
    await expect(dialog.getByRole("list", { name: "Sản phẩm liên quan" }).last()).toBeVisible();
    const firstFormatted = dialog.getByTestId("ai-message-text").last();
    await expect(firstFormatted.locator("ol li").first()).toBeVisible();
    expect(await firstFormatted.locator("ol li").count()).toBe(first.products.length);
    await expect(firstFormatted.locator("ul li").first()).toBeVisible();
    expect(await firstFormatted.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await testInfo.attach("storefront AI formatted desktop", { body: await shop.screenshot(), contentType: "image/png" });

    const compared = shop.waitForResponse(isChat);
    await dialog.getByRole("button", { name: "So sánh cái thứ nhất và thứ hai" }).click();
    const comparison = await compared;
    expect(comparison.ok()).toBeTruthy();
    const next = (await comparison.json()).data;
    expect(next.topic).toBe("product_compare");
    expect(next.products.map((p: { id: number }) => p.id)).toEqual(first.products.slice(0, 2).map((p: { id: number }) => p.id));
    expect(comparison.request().postDataJSON().context_token === first.context_token).toBeTruthy();
    await expect(dialog.getByText(/So sánh sản phẩm:/)).toBeVisible();

    const picked = shop.waitForResponse(isChat);
    await dialog.getByRole("button", { name: "Cái thứ hai", exact: true }).click();
    const selected = await picked;
    expect(selected.ok()).toBeTruthy();
    const item = (await selected.json()).data;
    expect(item.topic).toBe("product_selection");
    expect(item.products[0].id).toBe(first.products[1].id);
    await expect(dialog.getByText(/có giá niêm yết/)).toBeVisible();

    await shop.setViewportSize({ width: 390, height: 844 });
    await expect(dialog.getByRole("button", { name: "Bắt đầu cuộc trò chuyện mới" })).toBeVisible();
    const rect = await dialog.boundingBox();
    expect(rect && rect.x >= 0 && rect.x + rect.width <= 390).toBeTruthy();
    await testInfo.attach("storefront AI context mobile", { body: await shop.screenshot(), contentType: "image/png" });

    await dialog.getByRole("button", { name: "Bắt đầu cuộc trò chuyện mới" }).click();
    await expect(dialog.getByText(/có giá niêm yết/)).toHaveCount(0);
    await input.fill("Cái thứ hai");
    const cleared = shop.waitForResponse(isChat);
    await dialog.getByRole("button", { name: "Gửi câu hỏi" }).click();
    const noContext = await cleared;
    expect(noContext.ok()).toBeTruthy();
    expect(noContext.request().postDataJSON().context_token).toBeUndefined();
    expect(noContext.request().postDataJSON().conversation_id).not.toBe(firstResponse.request().postDataJSON().conversation_id);
    expect((await noContext.json()).data.products).toHaveLength(0);
    await expect(dialog.getByText(/danh sách sản phẩm gần đây còn hiệu lực/)).toBeVisible();

    await dialog.getByRole("button", { name: "Bắt đầu cuộc trò chuyện mới" }).click();
    await dialog.getByRole("button", { name: "Nhập khoảng giá" }).click();
    await expect(input).toHaveValue("Tìm sản phẩm từ ");
    await input.fill("từ 500 tới 1tr");
    const rangePromise = shop.waitForResponse(isChat);
    await dialog.getByRole("button", { name: "Gửi câu hỏi" }).click();
    const rangeResponse = await rangePromise;
    expect(rangeResponse.ok()).toBeTruthy();
    const range = (await rangeResponse.json()).data;
    expect(range.products.length).toBeGreaterThan(0);
    expect(range.products.every((p: { price: number }) => p.price >= 500000 && p.price <= 1000000)).toBeTruthy();
    expect(range.answer).toContain("nghìn đồng");
    await expect(dialog.getByText(/Tôi hiểu mức đầu là nghìn đồng/)).toBeVisible();

    await input.fill("Nồi chảo trên 200k");
    const categoryPromise = shop.waitForResponse(isChat);
    await dialog.getByRole("button", { name: "Gửi câu hỏi" }).click();
    const categoryResponse = await categoryPromise;
    expect(categoryResponse.ok()).toBeTruthy();
    const category = (await categoryResponse.json()).data;
    expect(category.products.map((p: { price: number }) => p.price)).toEqual([289000, 420000, 690000, 949000]);
    expect(category.answer).toContain("danh mục Nồi chảo");
    await expect(dialog.getByText(/danh mục Nồi chảo/)).toBeVisible();

    await input.fill("không quá 500k");
    const refinePromise = shop.waitForResponse(isChat);
    await dialog.getByRole("button", { name: "Gửi câu hỏi" }).click();
    const refinedResponse = await refinePromise;
    expect(refinedResponse.ok()).toBeTruthy();
    const refined = (await refinedResponse.json()).data;
    expect(refined.products.map((p: { price: number }) => p.price)).toEqual([289000, 420000]);
    expect(refined.products.map((p: { id: number }) => p.id)).toEqual(category.products.slice(0, 2).map((p: { id: number }) => p.id));
    expect(refinedResponse.request().postDataJSON().context_token === category.context_token).toBeTruthy();
    await expect(dialog.getByText(/không quá 500.000/)).toBeVisible();
    const mobileFormatted = dialog.getByTestId("ai-message-text").last();
    await expect(mobileFormatted.locator("ol li").first()).toBeVisible();
    expect(await mobileFormatted.locator("ol li").count()).toBe(refined.products.length);
    await expect(mobileFormatted.locator("ul li").first()).toBeVisible();
    expect(await mobileFormatted.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    const finalRect = await dialog.boundingBox();
    expect(finalRect && finalRect.x >= 0 && finalRect.x + finalRect.width <= 390).toBeTruthy();
    await testInfo.attach("storefront AI real range and category mobile", { body: await shop.screenshot(), contentType: "image/png" });
  } finally {
    await shop.close();
  }
});

test("storefront stock controls prefer sellable variants and rollback stale cart quantity", async ({ page, request }, testInfo) => {
  test.setTimeout(300_000);
  // The runner provisions private synthetic SQLite; never send fixture writes to VPS.
  expect(new URL(API).hostname).toBe("localhost");
  expect(Boolean(process.env.E2E_RUN_ROOT)).toBe(true);
  await loginUser(page, DEMO_USERS.ownerBepNha);
  await page.waitForURL("**/admin", { timeout: 120_000, waitUntil: "domcontentloaded" });
  const token = await page.evaluate(() => localStorage.getItem("access_token"));
  expect(Boolean(token)).toBe(true);
  const headers = { Accept: "application/json", Authorization: `Bearer ${token}`, "X-Tenant-Id": "bep-nha" };
  const stamp = Date.now().toString(36);
  const slug = `stock-ux-${stamp}`;
  const soldSku = `OUT-${stamp}`;
  const activeSku = `IN-${stamp}`;
  const created = await request.post(`${API}/admin/products`, {
    headers, data: {
      name: "Stock UX fixture", slug, base_price: 120000, is_active: true,
      variants: [{ sku: soldSku, price: 90000, stock_quantity: 0 }, { sku: activeSku, price: 120000, stock_quantity: 0 }],
    },
  });
  expect(created.status()).toBe(201);
  const product = (await created.json()).data;
  const active = product.variants.find((v: { sku: string }) => v.sku === activeSku);
  expect(Boolean(active?.id)).toBe(true);
  const locations = await request.get(`${API}/admin/locations`, { headers });
  expect(locations.ok()).toBe(true);
  const location = (await locations.json()).data.find((l: { is_active: boolean; is_fulfillment: boolean }) => l.is_active && l.is_fulfillment);
  expect(Boolean(location?.id)).toBe(true);
  const adjust = (qty: number) => request.post(`${API}/admin/inventory/adjust`, {
    headers, data: { location_id: location.id, variant_id: active.id, qty, type: "on_hand", reason: "e2e_stock_fixture" },
  });
  expect((await adjust(2)).ok()).toBe(true);

  const shop = await page.context().newPage();
  try {
    await shop.goto(`${STORE_BEP_NHA}/products/${slug}`, { waitUntil: "domcontentloaded" });
    await expect(shop.getByRole("heading", { name: "Stock UX fixture" })).toBeVisible({ timeout: 120_000 });
    await expect(shop.getByRole("button", { name: soldSku, exact: true })).toBeDisabled();
    await expect(shop.getByRole("button", { name: soldSku, exact: true })).toHaveAttribute("title", "Hết hàng");
    await expect(shop.getByRole("button", { name: soldSku, exact: true })).toHaveText(soldSku);
    await expect(shop.getByRole("button", { name: soldSku, exact: true }).locator(".line-through")).toHaveText(soldSku);
    await expect(shop.getByRole("button", { name: activeSku, exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(shop.getByRole("button", { name: "Mua ngay" })).toBeEnabled();
    await shop.setViewportSize({ width: 390, height: 844 });
    await testInfo.attach("stock SKU mobile", { body: await shop.screenshot(), contentType: "image/png" });
    await shop.getByRole("button", { name: "Thêm vào giỏ", exact: true }).click();
    await expect(shop.getByRole("heading", { name: "Giỏ hàng của bạn" })).toBeVisible({ timeout: 30_000 });
    await shop.goto(`${STORE_BEP_NHA}/cart`, { waitUntil: "domcontentloaded" });
    const plus = shop.getByRole("button", { name: "Tăng số lượng", exact: true });
    const minus = shop.getByRole("button", { name: "Giảm số lượng", exact: true });
    await expect(plus).toBeEnabled({ timeout: 60_000 });
    await plus.click();
    await expect(shop.getByRole("heading", { name: "Giỏ hàng của bạn (2 sản phẩm)" })).toBeVisible();
    await expect(plus).toBeDisabled();
    await minus.click();
    await expect(shop.getByRole("heading", { name: "Giỏ hàng của bạn (1 sản phẩm)" })).toBeVisible();
    await expect(plus).toBeEnabled();

    // Quantity shown on the cart is intentionally stale: decrease the stock
    // through the local test fixture, then request an increment that must fail.
    expect((await adjust(-1)).ok()).toBe(true);
    const rejected = shop.waitForResponse(response => response.request().method() === "PUT" && /\/api\/cart\/items\/\d+$/.test(new URL(response.url()).pathname));
    await plus.click();
    expect((await rejected).status()).toBe(422);
    await expect(shop.getByRole("heading", { name: "Giỏ hàng của bạn (1 sản phẩm)" })).toBeVisible();
    await shop.reload({ waitUntil: "domcontentloaded" });
    await expect(plus).toBeDisabled({ timeout: 60_000 });
    await testInfo.attach("stock cart limit mobile", { body: await shop.screenshot(), contentType: "image/png" });
  } finally {
    await shop.close();
  }
});
