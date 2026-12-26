import { expect, test, type APIRequestContext, type Page } from "./support/loopback-test";
import { previewContent, previewFrame, saveStatus } from "./support/puck";
import { API, APP, DEMO_USERS, STORE_GOC_SO, loginUser } from "./support/real-e2e";

const TITLE = "Puck kiểm tra kiểu chữ";
const HEADER = "Tiêu đề đã chỉnh kiểu chữ";

async function seedLayout(request: APIRequestContext, headers: Record<string, string>, slug: string, pageType: "product" | "collection" | "content", content: object[]) {
  const endpoint = `${API}/admin/site-pages`;
  let result = await request.get(`${endpoint}/${slug}`, { headers });
  if (result.status() === 404) {
    result = await request.post(endpoint, { headers, data: { slug, title: `E2E ${pageType}`, page_type: pageType } });
  }
  expect(result.ok()).toBe(true);
  const current = (await result.json()).data;
  expect(current).toBeTruthy();
  const saved = await request.put(`${endpoint}/${slug}/draft`, {
    headers,
    data: { expected_version: current.draft_version, data: { root: { props: { title: `E2E ${pageType}` } }, content, zones: {} } },
  });
  expect(saved.ok()).toBe(true);
  return (await saved.json()).data;
}

async function openEditor(page: Page, slug: string) {
  await page.goto(`${APP}/admin/online-store/pages/${slug}`, { waitUntil: "domcontentloaded" });
  await expect(previewFrame(page)).toBeVisible({ timeout: 120_000 });
  await expect(saveStatus(page)).toHaveText("Đã lưu", { timeout: 60_000 });
  await expect(page.getByTestId("drawer-item:RichTextSection")).toBeVisible({ timeout: 60_000 });
}

test("Puck page-scoped palette and responsive typography persist through draft and publish", async ({ page, request }, testInfo) => {
  test.setTimeout(600_000);
  // The runner starts a fresh synthetic SQLite demo on explicitly loopback ports.
  expect(new URL(API).hostname).toBe("localhost");
  await loginUser(page, DEMO_USERS.ownerGocSo);
  await page.waitForURL("**/admin", { timeout: 120_000, waitUntil: "domcontentloaded" });
  const token = await page.evaluate(() => localStorage.getItem("access_token"));
  expect(Boolean(token)).toBe(true);
  const headers = { Accept: "application/json", Authorization: `Bearer ${token}`, "X-Tenant-Id": "goc-so" };

  await seedLayout(request, headers, "collection-layout", "collection", [
    { type: "RichTextSection", props: { id: "text-e2e", title: TITLE, content: "Nội dung văn bản thử" } },
    { type: "GridSection", props: { id: "legacy-grid-e2e", preset: "halves", column1: [{ type: "ProductHeading", props: { id: "legacy-product-e2e", headingLevel: "h1" } }], column2: [], column3: [], column4: [] } },
    { type: "CollectionListing", props: { id: "list-e2e", title: "Danh mục thử", showFilters: false } },
  ]);
  await seedLayout(request, headers, "product-layout", "product", []);

  await openEditor(page, "collection-layout");
  await expect(page.getByTestId("drawer-item:CollectionListing")).toBeVisible();
  await expect(page.getByTestId("drawer-item:ProductHeading")).toHaveCount(0);
  await expect(page.getByTestId("drawer-item:ProductPurchase")).toHaveCount(0);
  await expect(previewContent(page).locator('[data-puck-component="legacy-product-e2e"]')).toBeAttached();
  await expect(previewContent(page).getByRole("heading", { name: TITLE, level: 2 })).toBeVisible();
  await testInfo.attach("collection palette", { body: await page.screenshot(), contentType: "image/png" });

  // Edit the legacy plain-text block through its actual inspector.
  const textBlock = previewContent(page).locator('[data-puck-component="text-e2e"]');
  await textBlock.click({ position: { x: 70, y: 40 } });
  const showProperties = page.getByRole("button", { name: "Hiện bảng thuộc tính", exact: true });
  if (await showProperties.isVisible()) await showProperties.click();
  const headingLevel = page.getByRole("combobox", { name: "Cấp tiêu đề (ngữ nghĩa)", exact: true });
  await expect(headingLevel).toBeVisible({ timeout: 30_000 });
  // Puck select options encode primitive values as JSON.
  await headingLevel.selectOption({ label: "H3 – Tiêu đề phụ" });
  await page.getByRole("combobox", { name: "Cỡ chữ tiêu đề (tự co theo màn hình)", exact: true }).selectOption({ label: "Rất lớn" });
  await page.getByRole("combobox", { name: "Độ đậm tiêu đề", exact: true }).selectOption({ label: "Đậm vừa" });
  await page.getByRole("combobox", { name: "Cỡ chữ nội dung", exact: true }).selectOption({ label: "Lớn" });
  await page.getByRole("combobox", { name: "Căn lề văn bản", exact: true }).selectOption({ label: "Giữa" });
  const titleField = page.getByRole("textbox", { name: "Tiêu đề", exact: true });
  await titleField.fill(HEADER);
  const edited = previewContent(page).getByRole("heading", { name: HEADER, level: 3 });
  await expect(edited).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => edited.evaluate((element) => getComputedStyle(element).fontSize)).toBe("48px");
  await expect.poll(() => edited.evaluate((element) => getComputedStyle(element).fontWeight)).toBe("600");
  await expect.poll(() => edited.evaluate((element) => getComputedStyle(element).textAlign)).toBe("center");
  await testInfo.attach("typography desktop preview", { body: await page.screenshot(), contentType: "image/png" });
  await page.getByRole("button", { name: "Điện thoại", exact: true }).click();
  await expect.poll(() => edited.evaluate((element) => getComputedStyle(element).fontSize)).toBe("30px");
  expect(await edited.evaluate((el) => el.ownerDocument.documentElement.scrollWidth <= el.ownerDocument.defaultView!.innerWidth + 1)).toBe(true);
  await testInfo.attach("typography phone preview", { body: await page.screenshot(), contentType: "image/png" });
  await expect(saveStatus(page)).toHaveText("Đã lưu", { timeout: 60_000 });

  const storefront = await page.context().newPage();
  try {
    await storefront.goto(`${STORE_GOC_SO}/collections/all`, { waitUntil: "domcontentloaded" });
    await expect(storefront.getByRole("heading", { name: HEADER })).toHaveCount(0);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(previewFrame(page)).toBeVisible({ timeout: 120_000 });
    await expect(saveStatus(page)).toHaveText("Đã lưu", { timeout: 60_000 });
    await expect(previewContent(page).getByRole("heading", { name: HEADER, level: 3 })).toBeVisible();
    await expect(previewContent(page).locator('[data-puck-component="legacy-product-e2e"]')).toBeAttached();
    const saved = await request.get(`${API}/admin/site-pages/collection-layout`, { headers });
    expect(saved.ok()).toBe(true);
    const draft = (await saved.json()).data.draft_data;
    expect(draft.content.find((block: { props: { id: string } }) => block.props.id === "text-e2e").props).toMatchObject({
      headingLevel: "h3", headingSize: "xl", headingWeight: "semibold", bodySize: "lg", textAlignment: "center",
    });
    expect(draft.content.find((block: { props: { id: string } }) => block.props.id === "legacy-grid-e2e").props.column1[0].props.id).toBe("legacy-product-e2e");
    await page.getByRole("button", { name: "Xuất bản", exact: true }).click();
    await expect(page.getByText("Đã xuất bản trang.")).toBeVisible({ timeout: 30_000 });
    await storefront.goto(`${STORE_GOC_SO}/collections/all`, { waitUntil: "domcontentloaded" });
    const published = storefront.getByRole("heading", { name: HEADER, level: 3 });
    await expect(published).toBeVisible({ timeout: 120_000 });
    await expect.poll(() => published.evaluate((element) => getComputedStyle(element).fontSize)).toBe("48px");
    await storefront.setViewportSize({ width: 390, height: 844 });
    await expect.poll(() => published.evaluate((element) => getComputedStyle(element).fontSize)).toBe("30px");
    expect(await storefront.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    await testInfo.attach("published mobile storefront", { body: await storefront.screenshot(), contentType: "image/png" });
  } finally {
    await storefront.close();
  }

  await openEditor(page, "product-layout");
  await expect(page.getByTestId("drawer-item:ProductHeading")).toBeVisible();
  await expect(page.getByTestId("drawer-item:ProductPurchase")).toBeVisible();
  await expect(page.getByTestId("drawer-item:CollectionListing")).toHaveCount(0);
  await testInfo.attach("product palette", { body: await page.screenshot(), contentType: "image/png" });
});

test("Puck AI mock full-tree reorder requires Apply thử and supports undo and saved reopen", async ({ page, request }, testInfo) => {
  test.setTimeout(240_000);
  await loginUser(page, DEMO_USERS.ownerGocSo);
  await page.waitForURL("**/admin", { timeout: 120_000, waitUntil: "domcontentloaded" });
  const token = await page.evaluate(() => localStorage.getItem("access_token"));
  expect(Boolean(token)).toBe(true);
  const headers = { Accept: "application/json", Authorization: `Bearer ${token}`, "X-Tenant-Id": "goc-so" };
  await seedLayout(request, headers, "collection-layout", "collection", [
    { type: "RichTextSection", props: { id: "ai-first", title: "AI mục đầu", content: "Bảo toàn nội dung đầu" } },
    { type: "GridSection", props: { id: "ai-grid", preset: "one", column1: [
      { type: "RichTextSection", props: { id: "ai-child1", title: "AI con một", content: "Bản gốc một", headingLevel: "h3", headingSize: "lg" } },
      { type: "RichTextSection", props: { id: "ai-child2", title: "AI con hai", content: "Bản gốc hai" } },
    ], column2: [], column3: [], column4: [] } },
    { type: "RichTextSection", props: { id: "ai-last", title: "AI mục cuối", content: "Bảo toàn nội dung cuối" } },
  ]);
  const cors = { "access-control-allow-origin": APP, "access-control-allow-credentials": "true" };
  await page.route("**/api/admin/ai/settings", async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    await route.fulfill({ headers: cors, json: { data: {
      owner: true, configured: true, capabilities: ["layout_reorder"],
      settings: { storefront: false, merchant: true, products: false, inventory: false, orders: false, revenue: false, promotions: false, descriptions: false, promotion_ideas: false, layout_create: false, layout_reorder: true, layout_colors: false, layout_copy: false },
    } } });
  });
  const original = ["ai-first", "ai-grid", "ai-child1", "ai-child2", "ai-last"];
  const rearranged = ["ai-last", "ai-grid", "ai-child2", "ai-child1", "ai-first"];
  let requestCount = 0;
  await page.route("**/api/admin/ai/layout", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    requestCount++;
    const payload = route.request().postDataJSON();
    expect(payload.action).toBe("auto");
    expect(payload.page).toBe("collection");
    const nodes = payload.context.nodes as Array<{ id: string; type: string; parent: number | null; slot?: string; headingSize?: string }>;
    expect(nodes.map((node) => node.id)).toEqual(original);
    expect(nodes[2]).toMatchObject({ parent: 1, slot: "column1", headingSize: "lg" });
    const sections = rearranged.map((id) => ({ id, type: nodes.find((node) => node.id === id)!.type, title: null, subtitle: null, cta: null, media_id: null }));
    await route.fulfill({ headers: cors, json: { data: { action: "reorder", sections, colors: null } } });
  });

  await openEditor(page, "collection-layout");
  const readOrder = async () => previewContent(page).locator("[data-puck-component]").evaluateAll((nodes, ids) =>
    nodes.map((node) => node.getAttribute("data-puck-component")).filter((id) => id && ids.includes(id)),
    original,
  );
  await expect.poll(readOrder).toEqual(original);
  await page.locator("nav").getByText("AI", { exact: true }).click();
  const prompt = page.getByRole("textbox", { name: "Mô tả mong muốn" });
  await expect(prompt).toBeEnabled({ timeout: 30_000 });
  await prompt.fill("Đưa mục cuối lên đầu và đảo thứ tự hai khối con trong cột 1");
  await page.getByRole("button", { name: "Gửi yêu cầu" }).click();
  await expect(page.getByRole("button", { name: "Áp dụng thử", exact: true })).toBeVisible({ timeout: 30_000 });
  const formatted = page.getByTestId("ai-message-text").filter({ hasText: "Sắp xếp lại 5 khối." }).last();
  await expect(formatted.locator("p")).toHaveCount(2);
  await expect(formatted.locator("p").nth(1)).toHaveText("Giữ nguyên cột, liên kết và nội dung.");
  expect(await formatted.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await testInfo.attach("Puck AI formatted desktop panel", { body: await page.screenshot(), contentType: "image/png" });
  // The editor is designed around its canvas; verify response wrapping in a narrow browser too.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(formatted).toBeVisible();
  expect(await formatted.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await testInfo.attach("Puck AI formatted narrow panel", { body: await page.screenshot(), contentType: "image/png" });
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect.poll(readOrder).toEqual(original); // proposal cannot mutate the draft
  await page.getByRole("button", { name: "Áp dụng thử", exact: true }).click();
  await expect.poll(readOrder).toEqual(rearranged);
  await testInfo.attach("mock AI applied full tree", { body: await page.screenshot(), contentType: "image/png" });
  // The toolbar also has a global undo; choose the AI panel's textual button.
  await page.getByRole("button", { name: "Hoàn tác", exact: true }).filter({ hasText: "Hoàn tác" }).click();
  await expect.poll(readOrder).toEqual(original);
  await expect(page.getByRole("button", { name: "Áp dụng thử", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Áp dụng thử", exact: true }).click();
  await expect.poll(readOrder).toEqual(rearranged);
  expect(requestCount).toBe(1);
  await page.getByRole("button", { name: "Lưu nháp", exact: true }).click();
  await expect(saveStatus(page)).toHaveText("Đã lưu", { timeout: 60_000 });
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(previewFrame(page)).toBeVisible({ timeout: 120_000 });
  await expect.poll(readOrder).toEqual(rearranged);
  const result = await request.get(`${API}/admin/site-pages/collection-layout`, { headers });
  expect(result.ok()).toBe(true);
  const draft = (await result.json()).data.draft_data;
  expect(draft.content.map((block: { props: { id: string } }) => block.props.id)).toEqual(["ai-last", "ai-grid", "ai-first"]);
  expect(draft.content[1].props.column1.map((block: { props: { id: string } }) => block.props.id)).toEqual(["ai-child2", "ai-child1"]);
  expect(draft.content[1].props.column1[1].props).toMatchObject({ content: "Bản gốc một", headingLevel: "h3", headingSize: "lg" });
});

test("Puck pointer drag inserts a supported text block", async ({ page, request }, testInfo) => {
  test.setTimeout(180_000);
  await loginUser(page, DEMO_USERS.ownerGocSo);
  await page.waitForURL("**/admin", { timeout: 120_000, waitUntil: "domcontentloaded" });
  const token = await page.evaluate(() => localStorage.getItem("access_token"));
  expect(Boolean(token)).toBe(true);
  const headers = { Accept: "application/json", Authorization: `Bearer ${token}`, "X-Tenant-Id": "goc-so" };
  await seedLayout(request, headers, "product-layout", "product", []);
  await openEditor(page, "product-layout");
  const source = page.getByTestId("drawer-item:RichTextSection");
  const dropzone = previewContent(page).locator('[data-puck-dropzone$="default-zone"]').first();
  await expect(dropzone).toBeVisible();
  await source.scrollIntoViewIfNeeded();
  const start = await source.boundingBox();
  const end = await dropzone.boundingBox();
  expect(start).toBeTruthy();
  expect(end).toBeTruthy();
  const x = start!.x + start!.width - 20;
  const y = start!.y + start!.height / 2;
  const tx = end!.x + end!.width / 2;
  const ty = end!.y + end!.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 12, y, { steps: 5 });
  await page.mouse.move(tx, ty, { steps: 24 });
  await page.mouse.move(tx + 4, ty + 4, { steps: 3 });
  await page.mouse.up();
  await expect(previewContent(page).getByRole("heading", { name: "Giới thiệu", exact: true })).toBeVisible({ timeout: 15_000 });
  await testInfo.attach("product palette real pointer insert", { body: await page.screenshot(), contentType: "image/png" });
});


test("Puck home and custom page palettes expose only universal blocks", async ({ page, request }, testInfo) => {
  test.setTimeout(240_000);
  await loginUser(page, DEMO_USERS.ownerGocSo);
  await page.waitForURL("**/admin", { timeout: 120_000, waitUntil: "domcontentloaded" });
  const token = await page.evaluate(() => localStorage.getItem("access_token"));
  expect(Boolean(token)).toBe(true);
  const headers = { Accept: "application/json", Authorization: `Bearer ${token}`, "X-Tenant-Id": "goc-so" };
  await seedLayout(request, headers, "e2e-puck-custom", "content", [
    { type: "RichTextSection", props: { id: "custom-content-e2e", title: "Trang nội dung tùy chỉnh", content: "Dữ liệu thử" } },
  ]);
  for (const slug of ["home", "e2e-puck-custom"]) {
    await openEditor(page, slug);
    await expect(page.getByTestId("drawer-item:HeroSection")).toBeVisible();
    await expect(page.getByTestId("drawer-item:GridSection")).toBeVisible();
    await expect(page.getByTestId("drawer-item:CategoryGrid")).toBeVisible();
    await expect(page.getByTestId("drawer-item:ProductGrid")).toBeVisible();
    await expect(page.getByTestId("drawer-item:ProductHeading")).toHaveCount(0);
    await expect(page.getByTestId("drawer-item:ProductPurchase")).toHaveCount(0);
    await expect(page.getByTestId("drawer-item:CollectionListing")).toHaveCount(0);
    if (slug !== "home") await expect(previewContent(page).getByRole("heading", { name: "Trang nội dung tùy chỉnh" })).toBeVisible();
    await testInfo.attach(`palette ${slug}`, { body: await page.screenshot(), contentType: "image/png" });
  }
});


test("Puck global color toolbar edits Home draft and keeps other page drafts separate", async ({ page, request }, testInfo) => {
  test.setTimeout(240_000);
  await loginUser(page, DEMO_USERS.ownerGocSo);
  await page.waitForURL("**/admin", { timeout: 120_000, waitUntil: "domcontentloaded" });
  const token = await page.evaluate(() => localStorage.getItem("access_token"));
  expect(Boolean(token)).toBe(true);
  const headers = { Accept: "application/json", Authorization: `Bearer ${token}`, "X-Tenant-Id": "goc-so" };
  await openEditor(page, "home");
  const toolbar = page.getByRole("toolbar", { name: "Thanh công cụ chỉnh sửa trang" });
  const colorButton = toolbar.getByRole("button", { name: "Màu sắc", exact: true });
  await expect(colorButton).toBeVisible();
  await colorButton.click();
  const palette = page.getByRole("group", { name: "Bảng màu cửa hàng" });
  await expect(palette).toBeVisible({ timeout: 30_000 });
  const primary = palette.getByRole("textbox", { name: "Mã HEX Màu thương hiệu" });
  const background = palette.getByRole("textbox", { name: "Mã HEX Nền trang" });
  const foreground = palette.getByRole("textbox", { name: "Mã HEX Màu chữ" });
  const beforeBackground = await background.inputValue();
  const beforeForeground = await foreground.inputValue();
  const readPrimary = () => previewContent(page).getByTestId("puck-iframe-content").evaluate(
    (element) => getComputedStyle(element).getPropertyValue("--tenant-primary").trim().toLowerCase(),
  );
  await primary.fill("#225544");
  await expect.poll(readPrimary).toBe("#225544");
  // A temporary low-contrast pair must warn without changing the intended final theme.
  await background.fill("#FFFFFF");
  await foreground.fill("#FFFFFF");
  await expect(palette.getByText("Cặp màu thiếu tương phản", { exact: true })).toBeVisible();
  if (beforeBackground) await background.fill(beforeBackground);
  else await palette.getByRole("button", { name: "Đặt lại Nền trang", exact: true }).click();
  if (beforeForeground) await foreground.fill(beforeForeground);
  else await palette.getByRole("button", { name: "Đặt lại Màu chữ", exact: true }).click();
  await testInfo.attach("global color controls and preview", { body: await page.screenshot(), contentType: "image/png" });
  const save = toolbar.getByRole("button", { name: "Lưu nháp", exact: true });
  if (await save.isEnabled()) await save.click();
  await expect(saveStatus(page)).toHaveText("Đã lưu", { timeout: 60_000 });
  const result = await request.get(`${API}/admin/site-pages/home`, { headers });
  expect(result.ok()).toBe(true);
  expect((await result.json()).data.draft_data.root.props.theme.primary.toLowerCase()).toBe("#225544");
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(previewFrame(page)).toBeVisible({ timeout: 120_000 });
  await expect(saveStatus(page)).toHaveText("Đã lưu", { timeout: 60_000 });
  await colorButton.click();
  await expect(primary).toHaveValue("#225544");
  await expect.poll(readPrimary).toBe("#225544");

  await toolbar.getByRole("button", { name: "Điện thoại", exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(colorButton).toBeVisible();
  expect(await toolbar.evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
  await testInfo.attach("global color toolbar phone", { body: await page.screenshot(), contentType: "image/png" });
  await page.setViewportSize({ width: 1280, height: 720 });

  await seedLayout(request, headers, "e2e-theme-custom", "content", [
    { type: "RichTextSection", props: { id: "theme-other-e2e", title: "Trang kiểm tra màu chung", content: "Không thay đổi nháp này" } },
  ]);
  await openEditor(page, "e2e-theme-custom");
  const currentUrl = page.url();
  await colorButton.click();
  const dialog = page.getByRole("dialog", { name: "Màu sắc cửa hàng" });
  await expect(dialog).toBeVisible();
  const openHome = dialog.getByRole("link", { name: "Mở bảng màu tại trang chủ" });
  await expect(openHome).toHaveAttribute("target", "_blank");
  const popupPromise = page.waitForEvent("popup");
  await openHome.click();
  const popup = await popupPromise;
  try {
    await popup.waitForURL("**/admin/online-store/pages/home?panel=theme");
    expect(page.url()).toBe(currentUrl);
    await expect(previewContent(page).getByRole("heading", { name: "Trang kiểm tra màu chung" })).toBeVisible();
    await expect(saveStatus(page)).toHaveText("Đã lưu");
  } finally {
    await popup.close();
  }
  await testInfo.attach("global color link keeps current editor", { body: await page.screenshot(), contentType: "image/png" });
});

test("Puck AI creates heading and body text and rewrites nested text only after apply", async ({ page, request }, testInfo) => {
  test.setTimeout(240_000);
  expect(new URL(API).hostname).toBe("localhost");
  await loginUser(page, DEMO_USERS.ownerGocSo);
  await page.waitForURL("**/admin", { timeout: 120_000, waitUntil: "domcontentloaded" });
  const token = await page.evaluate(() => localStorage.getItem("access_token"));
  expect(Boolean(token)).toBe(true);
  const headers = { Accept: "application/json", Authorization: `Bearer ${token}`, "X-Tenant-Id": "goc-so" };
  const slug = "collection-layout";
  await seedLayout(request, headers, slug, "collection", [
    { type: "GridSection", props: { id: "rich-grid", preset: "halves", column1: [
      { type: "RichTextSection", props: { id: "rich-nested", title: "Văn bản cũ", content: "Nội dung ban đầu", headingLevel: "h3", headingSize: "lg" } },
    ], column2: [
      { type: "RichTextSection", props: { id: "rich-untouched", title: "Khối giữ nguyên", content: "Không thay đổi" } },
    ], column3: [], column4: [] } },
    { type: "RichTextSection", props: { id: "rich-last", title: "Khối cuối", content: "Giữ nguyên cuối trang" } },
  ]);
  const endpoint = `${API}/admin/site-pages/${slug}`;
  const before = (await (await request.get(endpoint, { headers })).json()).data;
  const cors = { "access-control-allow-origin": APP, "access-control-allow-credentials": "true" };
  await page.route("**/api/admin/ai/settings", async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    await route.fulfill({ headers: cors, json: { data: {
      owner: true, configured: true, capabilities: ["layout_create", "layout_copy"],
      settings: { storefront: false, merchant: true, products: false, inventory: false, orders: false, revenue: false, promotions: false, descriptions: false, promotion_ideas: false, layout_create: true, layout_reorder: false, layout_colors: false, layout_copy: true },
    } } });
  });
  const heading = "Chào mừng bạn";
  const longVietnamese = (prefix: string, limit: number) =>
    prefix + "Khám phá sản phẩm phù hợp với nhu cầu của bạn. ".repeat(limit).slice(0, limit - prefix.length - 1) + "ế";
  const fullPrompt = longVietnamese("Dùng block văn bản viết nội dung có heading.\n\n", 2000);
  const rewritePrompt = longVietnamese("Viết lại nội dung văn bản cũ trong cột thứ nhất.\n\n", 1500);
  const body = longVietnamese("Khám phá sản phẩm của cửa hàng.\n\n", 3000);
  const nestedBody = longVietnamese("Nội dung mới cho văn bản trong cột.\n\n", 3000);
  let calls = 0;
  await page.route("**/api/admin/ai/layout", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    calls++;
    const payload = route.request().postDataJSON();
    const nodes = payload.context.nodes as Array<{ id: string; type: string; slot?: string; parent: number | null; headingLevel?: string; description?: string }>;
    expect(payload.action).toBe("auto");
    expect(payload.page).toBe("collection");
    expect(nodes.find((node) => node.id === "rich-nested")).toMatchObject({ parent: 0, slot: "column1", headingLevel: "h3" });
    const reference = (id: string, type: string) => ({ id, type, title: null, subtitle: null, cta: null, media_id: null });
    if (calls === 1) {
      expect(payload.prompt).toBe(fullPrompt);
      await route.fulfill({ headers: cors, json: { data: {
        action: "create", colors: null, sections: [
          reference("rich-grid", "GridSection"),
          { id: null, type: "RichTextSection", title: heading, subtitle: body, cta: null, media_id: null },
          reference("rich-last", "RichTextSection"),
        ],
      } } });
    } else {
      expect(payload.prompt).toBe(rewritePrompt);
      expect(nodes.find((node) => node.type === "RichTextSection" && node.id.startsWith("ai-text-"))?.description).toBe(body);
      await route.fulfill({ headers: cors, json: { data: {
        action: "copy", colors: null, sections: [
          { id: "rich-nested", type: "RichTextSection", title: null, subtitle: nestedBody, cta: null, media_id: null },
        ],
      } } });
    }
  });

  await openEditor(page, slug);
  await page.locator("nav").getByText("AI", { exact: true }).click();
  const prompt = page.getByRole("textbox", { name: "Mô tả mong muốn" });
  const apply = page.getByRole("button", { name: "Áp dụng thử", exact: true });
  const preview = previewContent(page);
  const newHeading = preview.getByRole("heading", { name: heading, level: 2 });
  const nested = preview.locator('[data-puck-component="rich-nested"]');
  const panel = page.getByTestId("ai-layout-panel");
  const send = panel.getByRole("button", { name: "Gửi yêu cầu" });
  const counter = panel.getByTestId("ai-layout-prompt-count");
  const height = async () => prompt.evaluate((element) => element.getBoundingClientRect().height);
  const metrics = async () => prompt.evaluate((element) => ({
    height: element.getBoundingClientRect().height,
    available: element.clientHeight,
    content: element.scrollHeight,
    scrollWidth: element.scrollWidth,
    width: element.clientWidth,
    overflowY: getComputedStyle(element).overflowY,
  }));
  const verifyAutoGrow = async (maxHeight: number) => {
    await prompt.fill("");
    await expect(counter).toHaveText("0/2.000 ký tự");
    const initial = await height();
    const frameBefore = await previewFrame(page).boundingBox();
    await prompt.fill("Dòng một\nDòng hai\nDòng ba");
    await expect.poll(height).toBeGreaterThan(initial + 8);
    const expanded = await height();
    await prompt.fill(fullPrompt);
    await expect.poll(async () => (await metrics()).overflowY).toBe("auto");
    const capped = await metrics();
    expect(capped.height).toBeGreaterThan(expanded);
    expect(capped.height).toBeLessThanOrEqual(maxHeight + 2);
    expect(capped.content).toBeGreaterThan(capped.available);
    expect(capped.scrollWidth).toBeLessThanOrEqual(capped.width + 1);
    await expect(counter).toHaveText("2.000/2.000 ký tự");
    await expect(send).toBeVisible();
    await expect(counter).toBeVisible();
    for (const locator of [send, counter]) {
      const bounds = await locator.boundingBox();
      const panelBounds = await panel.boundingBox();
      expect(bounds && panelBounds && bounds.x >= panelBounds.x - 1 &&
        bounds.x + bounds.width <= panelBounds.x + panelBounds.width + 1 &&
        bounds.y + bounds.height <= panelBounds.y + panelBounds.height + 1).toBeTruthy();
    }
    const frameAfter = await previewFrame(page).boundingBox();
    expect(Math.abs(frameAfter!.width - frameBefore!.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(frameAfter!.height - frameBefore!.height)).toBeLessThanOrEqual(1);
    await prompt.fill("");
    await expect.poll(height).toBeLessThanOrEqual(initial + 1);
    await expect(counter).toHaveText("0/2.000 ký tự");
    return initial;
  };

  await expect(prompt).toHaveAttribute("maxlength", "2000");
  const desktopInitial = await verifyAutoGrow(144);
  // Shift+Enter inserts a newline instead of submitting.
  await prompt.fill("Dòng đầu");
  await prompt.press("End");
  await prompt.press("Shift+Enter");
  await expect(prompt).toHaveValue("Dòng đầu\n");
  expect(calls).toBe(0);
  await prompt.fill("");
  await page.setViewportSize({ width: 390, height: 844 });
  const mobileInitial = await verifyAutoGrow(176);
  await prompt.fill(fullPrompt + "ế");
  await expect(prompt).toHaveValue(fullPrompt);
  await expect(counter).toHaveText("2.000/2.000 ký tự");
  await testInfo.attach("autosized Puck prompt mobile", { body: await page.screenshot(), contentType: "image/png" });
  await prompt.press("Enter");
  await expect(prompt).toHaveValue("");
  await expect.poll(height).toBeLessThanOrEqual(mobileInitial + 1);
  await expect(counter).toHaveText("0/2.000 ký tự");
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect.poll(height).toBeLessThanOrEqual(desktopInitial + 1);
  await expect(apply).toBeVisible({ timeout: 30_000 });
  await expect(newHeading).toHaveCount(0);
  await apply.click();
  await expect(newHeading).toBeVisible();
  expect(await newHeading.locator("..").locator("p").textContent()).toBe(body);
  await expect(nested.getByRole("heading", { name: "Văn bản cũ", level: 3 })).toBeVisible();
  await expect(preview.getByRole("heading", { name: "Khối giữ nguyên" })).toBeVisible();
  await testInfo.attach("created text heading and body", { body: await page.screenshot(), contentType: "image/png" });
  const undo = page.getByRole("button", { name: "Hoàn tác", exact: true }).filter({ hasText: "Hoàn tác" });
  await undo.click();
  await expect(newHeading).toHaveCount(0);
  await apply.click();
  await expect(newHeading).toBeVisible();
  await prompt.fill(rewritePrompt);
  await expect.poll(height).toBeGreaterThan(desktopInitial + 8);
  await testInfo.attach("autosized Puck prompt desktop", { body: await page.screenshot(), contentType: "image/png" });
  await send.click();
  await expect(prompt).toHaveValue("");
  await expect.poll(height).toBeLessThanOrEqual(desktopInitial + 1);
  await expect(counter).toHaveText("0/2.000 ký tự");
  await expect(apply).toBeVisible({ timeout: 30_000 });
  await expect(nested.locator("p")).toHaveText("Nội dung ban đầu");
  await apply.click();
  await expect(nested.locator("p")).toHaveText(/Nội dung mới cho văn bản trong cột/);
  await expect(nested.getByRole("heading", { name: "Văn bản cũ", level: 3 })).toBeVisible();
  await undo.click();
  await expect(nested.locator("p")).toHaveText("Nội dung ban đầu");
  await apply.click();
  await expect(nested.locator("p")).toHaveText(/Nội dung mới cho văn bản trong cột/);
  expect(calls).toBe(2);
  await page.getByRole("button", { name: "Lưu nháp", exact: true }).click();
  await expect(saveStatus(page)).toHaveText("Đã lưu", { timeout: 60_000 });
  const saved = (await (await request.get(endpoint, { headers })).json()).data;
  expect(saved.published_version).toBe(before.published_version);
  expect(saved.draft_data.content[0].props.column1[0].props).toMatchObject({
    id: "rich-nested", title: "Văn bản cũ", content: nestedBody, headingLevel: "h3", headingSize: "lg",
  });
  expect(saved.draft_data.content[0].props.column2[0].props).toMatchObject({ id: "rich-untouched", content: "Không thay đổi" });
  expect(saved.draft_data.content[1]).toMatchObject({ type: "RichTextSection", props: { title: heading, content: body } });
  expect(saved.draft_data.content[2].props.id).toBe("rich-last");
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(previewFrame(page)).toBeVisible({ timeout: 120_000 });
  await expect(previewContent(page).getByRole("heading", { name: heading, level: 2 })).toBeVisible();
  await expect(previewContent(page).locator('[data-puck-component="rich-nested"]').locator("p")).toHaveText(/Nội dung mới cho văn bản trong cột/);
  await page.locator("nav").getByText("AI", { exact: true }).click();
  await expect(prompt).toHaveValue("");
  await expect.poll(height).toBeLessThanOrEqual(desktopInitial + 1);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(height).toBeLessThanOrEqual(mobileInitial + 1);
  await prompt.fill("Dòng một\nDòng hai\nDòng ba");
  await expect.poll(height).toBeGreaterThan(mobileInitial + 8);
  await prompt.fill("");
  await expect.poll(height).toBeLessThanOrEqual(mobileInitial + 1);
});
