import { expect, test, type FrameLocator, type Locator, type Page } from "@playwright/test";

test.describe.configure({ mode: "default" });
test.use({ viewport: { width: 1440, height: 1000 } });

const APP_PORT = 18451;
const APP = `http://localhost:${APP_PORT}`;
const STORE_A = `http://bep-nha.localhost:${APP_PORT}`;
const STORE_B = `http://goc-so.localhost:${APP_PORT}`;
const PASSWORD = process.env.E2E_DEMO_PASSWORD ?? "E2e-Demo-Pass-123456";
const OWNER_BEP_NHA = "owner.bep-nha@demo.example.invalid";

const PRODUCT_A_SLUG = "demo-bep-nha-bo-noi-gang-trang-men-3-mon";
const PRODUCT_A_NAME = "Bộ nồi gang tráng men 3 món";
const PRODUCT_A_VARIANT = "Bộ 3 món";
const PRODUCT_A_DESCRIPTION = "Ba cỡ nồi gang tráng men giữ nhiệt lâu";
const PRODUCT_B_SLUG = "demo-goc-so-gia-do-dien-thoai-nhom-de-ban";
const PRODUCT_B_NAME = "Giá đỡ điện thoại nhôm để bàn";

const CUSTOM_SLUG = "uu-dai-puck";
const CUSTOM_TITLE = "Ưu đãi Puck";
const DRAFT_EYEBROW = "Nhãn sản phẩm từ Puck";

type ThemeCase = {
  id: string;
  name: string;
  primary: string;
  background: string;
  heroTitle: string;
  specsMode: "grouped" | "tabs" | "accordion" | "highlights";
};

const THEMES: ThemeCase[] = [
  {
    id: "electronics",
    name: "Điện tử & công nghệ",
    primary: "#155e75",
    background: "#eef2f6",
    heroTitle: "Công nghệ tốt cho nhịp sống hiện đại",
    specsMode: "tabs",
  },
  {
    id: "fashion",
    name: "Thời trang",
    primary: "#9f1239",
    background: "#faf7f2",
    heroTitle: "Phong cách được kể qua từng đường nét",
    specsMode: "accordion",
  },
  {
    id: "beauty",
    name: "Làm đẹp",
    primary: "#9d174d",
    background: "#fdf4f7",
    heroTitle: "Vẻ đẹp tự nhiên, trọn vẹn cảm xúc",
    specsMode: "highlights",
  },
  {
    id: "interior",
    name: "Nội thất",
    primary: "#3f6212",
    background: "#f5f2ea",
    heroTitle: "Nội thất ấm áp cho tổ ấm của bạn",
    specsMode: "grouped",
  },
  {
    id: "food",
    name: "Thực phẩm",
    primary: "#b91c1c",
    background: "#fff7ed",
    heroTitle: "Thực phẩm tươi ngon cho bữa ăn trọn vẹn",
    specsMode: "grouped",
  },
];

type ProductSpecsMode = ThemeCase["specsMode"];

type ProductPresetCase = {
  name: string;
  specsMode: ProductSpecsMode;
};

const PRODUCT_PRESETS: ProductPresetCase[] = [
  { name: "Cơ bản", specsMode: "grouped" },
  { name: "Thời trang", specsMode: "accordion" },
  { name: "Điện tử", specsMode: "highlights" },
  { name: "Mỹ phẩm", specsMode: "grouped" },
  { name: "Cao cấp", specsMode: "grouped" },
  { name: "Landing page", specsMode: "tabs" },
  { name: "Tối giản", specsMode: "accordion" },
];

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const saveStatus = (page: Page) => page.locator('span[role="status"][aria-live="polite"]');
const previewFrame = (page: Page) => page.getByTestId("puck-preview-frame");
const previewIframe = (page: Page) => previewFrame(page).locator("iframe#preview-frame");
const previewContent = (page: Page) => previewIframe(page).contentFrame();

async function expectPreviewViewportWidth(page: Page, width: 390 | 768 | 1280) {
  await expect
    .poll(async () => await previewIframe(page).evaluate((element) => element.clientWidth), {
      timeout: 15_000,
    })
    .toBe(width);
}
const overflowTrigger = (page: Page) =>
  page.getByRole("button", { name: "Tùy chọn khác", exact: true });
const overflowMenu = (page: Page) => page.getByRole("group", { name: "Tùy chọn khác" });

async function openOverflowMenu(page: Page) {
  const trigger = overflowTrigger(page);
  await expect(trigger).toBeVisible();
  if ((await trigger.getAttribute("aria-expanded")) !== "true") {
    await trigger.click();
  }
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  const menu = overflowMenu(page);
  await expect(menu).toBeVisible();
  return menu;
}

async function closeOverflowMenu(page: Page) {
  const trigger = overflowTrigger(page);
  if ((await trigger.getAttribute("aria-expanded")) === "true") {
    await page.keyboard.press("Escape");
  }
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(overflowMenu(page)).toHaveCount(0);
}

async function loginOwnerBepNha(page: Page) {
  await page.goto(`${APP}/auth/login?switch=1`);
  await expect(page.locator("#email")).toBeVisible({ timeout: 120_000 });
  await page.locator("#email").fill(OWNER_BEP_NHA);
  await page.locator("#password").fill(PASSWORD);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(`${APP}/admin`, { timeout: 120_000 });
}

async function openPagesList(page: Page) {
  await page.goto(`${APP}/admin/online-store/pages`);
  await expect(
    page.getByRole("heading", { name: "Trang nội dung", exact: true }),
  ).toBeVisible({ timeout: 120_000 });
}

async function openEditor(page: Page, slug: string, expectedTitle: string) {
  await page.goto(`${APP}/admin/online-store/pages/${slug}`);
  await expect(page.locator("h1").first()).toHaveText(expectedTitle, { timeout: 120_000 });
  await expect(previewFrame(page)).toBeVisible({ timeout: 60_000 });
  await expect(saveStatus(page)).toHaveText("Đã lưu", { timeout: 30_000 });
}

async function expectAutosaved(page: Page) {
  const status = saveStatus(page);
  await expect
    .poll(async () => ((await status.textContent()) ?? "").trim(), { timeout: 10_000 })
    .not.toBe("Đã lưu");
  await expect(status).toHaveText("Đã lưu", { timeout: 30_000 });
}

async function openTemplatePicker(page: Page) {
  const menu = await openOverflowMenu(page);
  await menu.getByRole("button", { name: "Mẫu bố cục", exact: true }).click();
  await expect(overflowTrigger(page)).toHaveAttribute("aria-expanded", "false");
  const panel = page.locator('section[aria-label="Chọn mẫu bố cục"]');
  await expect(panel).toBeVisible();
  return panel;
}

async function applyTemplate(page: Page, presetName: string) {
  const panel = await openTemplatePicker(page);
  await panel
    .getByRole("button", { name: new RegExp(escapeRegExp(presetName)) })
    .first()
    .click();
  await panel.getByRole("button", { name: "Dùng mẫu này" }).click();
  await panel.getByRole("button", { name: "Áp dụng mẫu" }).click();
  await expect(panel).toHaveCount(0);
  await expectAutosaved(page);
}

async function selectPreviewProduct(page: Page, productName: string) {
  const menu = await openOverflowMenu(page);
  const select = menu.getByLabel("Xem trước sản phẩm", { exact: true });
  await expect
    .poll(async () => await select.locator("option").count(), { timeout: 30_000 })
    .toBeGreaterThan(1);
  await select.selectOption({ label: productName });
  await expect
    .poll(
      async () =>
        await select.evaluate((element) => {
          const selectElement = element as HTMLSelectElement;
          return selectElement.selectedOptions[0]?.label ?? "";
        }),
      { timeout: 15_000 },
    )
    .toBe(productName);
  await closeOverflowMenu(page);
}

async function openProductDetailLayoutEditor(page: Page) {
  await openPagesList(page);
  const defaultSection = page.locator('section[aria-label="Trang mặc định"]');
  await expect(defaultSection).toBeVisible();
  const productCard = defaultSection
    .getByRole("heading", { name: "Trang chi tiết sản phẩm", exact: true })
    .locator("xpath=ancestor::div[.//a or .//button][1]");
  const editControl = productCard
    .getByRole("link", { name: "Chỉnh sửa", exact: true })
    .or(productCard.getByRole("button", { name: "Chỉnh sửa", exact: true }))
    .first();
  await expect(editControl).toBeVisible({ timeout: 30_000 });
  await editControl.click();
}

function productSpecsSection(frame: FrameLocator) {
  return frame
    .locator("section")
    .filter({ hasText: "origin" })
    .filter({ hasText: "Việt Nam" })
    .filter({ hasText: "12 tháng" })
    .last();
}

async function expectSpecsMode(frame: FrameLocator, mode: ProductSpecsMode) {
  const specs = productSpecsSection(frame);
  await expect(specs).toBeVisible({ timeout: 30_000 });
  await expect(specs.getByText("origin", { exact: true }).first()).toBeVisible();
  await expect(specs.getByText("Việt Nam").first()).toBeVisible();
  await expect(specs.getByText("12 tháng").first()).toBeVisible();

  if (mode === "tabs") {
    await expect(specs.getByRole("tablist")).toBeVisible();
    await expect(specs.locator("details")).toHaveCount(0);
    return;
  }

  if (mode === "accordion") {
    await expect(specs.locator("details").first()).toBeVisible();
    await expect(specs.getByRole("tablist")).toHaveCount(0);
    return;
  }

  if (mode === "highlights") {
    await expect(specs.getByRole("tablist")).toHaveCount(0);
    await expect(specs.locator("details")).toHaveCount(0);
    return;
  }

  await expect(specs.getByRole("tablist")).toHaveCount(0);
  await expect(specs.locator("details")).toHaveCount(0);
  await expect(specs.locator("h4").filter({ hasText: "Thông số chung" })).toBeVisible();
}

async function dragToPoint(page: Page, source: Locator, target: { x: number; y: number }) {
  await source.scrollIntoViewIfNeeded();
  await expect(source).toBeVisible();
  const sourceBox = await source.boundingBox();
  if (!sourceBox) {
    throw new Error("Drag source has no bounding box");
  }
  const startX = sourceBox.x + sourceBox.width / 2;
  const startY = sourceBox.y + sourceBox.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 12, startY + 12, { steps: 6 });
  await page.mouse.move(target.x, target.y, { steps: 25 });
  await page.waitForTimeout(350);
  await page.mouse.up();
  await page.waitForTimeout(350);
}

async function dragDrawerItemIntoRoot(
  page: Page,
  componentName: string,
  position: "center" | "bottom" = "center",
) {
  const source = page.locator(`[data-testid="drawer-item:${componentName}"]`);
  const zone = previewContent(page).locator('[data-puck-dropzone="root:default-zone"]');
  await expect(zone).toBeVisible();
  const zoneBox = await zone.boundingBox();
  if (!zoneBox) {
    throw new Error("Root dropzone has no bounding box");
  }
  const target = {
    x: zoneBox.x + zoneBox.width / 2,
    y:
      position === "bottom"
        ? zoneBox.y + zoneBox.height - 8
        : zoneBox.y + Math.min(zoneBox.height / 2, 80),
  };
  await dragToPoint(page, source, target);
}

async function cssThemeVars(page: Page, selector: string) {
  return page.evaluate((targetSelector) => {
    const element = document.querySelector(targetSelector);
    if (!element) {
      return null;
    }
    const styles = getComputedStyle(element);
    return {
      primary: styles.getPropertyValue("--tenant-primary").trim().toLowerCase(),
      background: styles.getPropertyValue("--tenant-background").trim().toLowerCase(),
    };
  }, selector);
}

async function previewThemeVars(page: Page) {
  return previewContent(page)
    .locator('[data-testid="puck-iframe-content"]')
    .evaluate((element) => {
      const styles = getComputedStyle(element);
      return {
        primary: styles.getPropertyValue("--tenant-primary").trim().toLowerCase(),
        background: styles.getPropertyValue("--tenant-background").trim().toLowerCase(),
      };
    });
}

test("merchant edits product layout with real catalog data, previews devices, publishes and storefront isolates tenants", async ({
  page,
}) => {
  await loginOwnerBepNha(page);
  await openProductDetailLayoutEditor(page);

  await expect(page).toHaveURL(`${APP}/admin/online-store/pages/product-layout`, {
    timeout: 120_000,
  });
  await expect(page.locator("h1").first()).toHaveText("Trang chi tiết sản phẩm", {
    timeout: 120_000,
  });
  await expect(previewFrame(page)).toBeVisible({ timeout: 60_000 });
  await expect(saveStatus(page)).toHaveText("Đã lưu", { timeout: 30_000 });

  const frame = previewContent(page);
  await selectPreviewProduct(page, PRODUCT_A_NAME);

  for (const preset of PRODUCT_PRESETS) {
    await applyTemplate(page, preset.name);
    await expect(frame.getByRole("heading", { level: 1, name: PRODUCT_A_NAME })).toBeVisible({
      timeout: 30_000,
    });
    await expectSpecsMode(frame, preset.specsMode);
  }

  await applyTemplate(page, "Cơ bản");
  await expectSpecsMode(frame, "grouped");

  const specsSection = productSpecsSection(frame);
  await expect(specsSection).toBeVisible();
  await specsSection.locator("h3").first().click();
  const moveMaterialUp = page.getByRole("button", {
    name: "Di chuyển material lên",
    exact: true,
  });
  await expect(moveMaterialUp).toBeVisible({ timeout: 15_000 });
  await expect(moveMaterialUp).toBeEnabled();
  await moveMaterialUp.click();
  await expectAutosaved(page);
  const specsRows = productSpecsSection(frame).locator(".divide-y > div span.font-medium");
  await expect
    .poll(async () => await specsRows.allTextContents(), { timeout: 15_000 })
    .toEqual(["material", "origin", "warranty", "category"]);

  const heading = frame.getByRole("heading", { level: 1, name: PRODUCT_A_NAME });
  await expect(heading).toBeVisible();
  await heading.click();
  const headingEyebrowInput = page
    .locator('input[title="Nhãn nhỏ phía trên"]')
    .filter({ visible: true })
    .first();
  await expect(headingEyebrowInput).toBeVisible({ timeout: 15_000 });
  await headingEyebrowInput.fill(DRAFT_EYEBROW);
  await expectAutosaved(page);
  await expect(frame.getByText(DRAFT_EYEBROW, { exact: true })).toBeVisible();

  await page.reload();
  await expect(page.locator("h1").first()).toHaveText("Trang chi tiết sản phẩm", {
    timeout: 120_000,
  });
  await expect(saveStatus(page)).toHaveText("Đã lưu", { timeout: 30_000 });
  await expect(frame.locator("h1").first()).toBeVisible({ timeout: 30_000 });
  await expect(frame.getByText(DRAFT_EYEBROW, { exact: true })).toBeVisible({
    timeout: 30_000,
  });

  await page.getByRole("button", { name: "Máy tính bảng", exact: true }).click();
  await expect(previewFrame(page)).toHaveAttribute("data-preview-device", "tablet");
  await expectPreviewViewportWidth(page, 768);
  await page.getByRole("button", { name: "Điện thoại", exact: true }).click();
  await expect(previewFrame(page)).toHaveAttribute("data-preview-device", "mobile");
  await expectPreviewViewportWidth(page, 390);
  await page.getByRole("button", { name: "Máy tính", exact: true }).click();
  await expect(previewFrame(page)).toHaveAttribute("data-preview-device", "desktop");
  await expectPreviewViewportWidth(page, 1280);

  const storefront = await page.context().newPage();
  await storefront.goto(`${STORE_A}/products/${PRODUCT_A_SLUG}`);
  await expect(storefront.getByRole("heading", { level: 1 })).toContainText(PRODUCT_A_NAME, {
    timeout: 120_000,
  });
  await expect(storefront.getByText(DRAFT_EYEBROW)).toHaveCount(0);
  await expect(storefront.locator('section:has(h3:text-is("Thông số kỹ thuật"))')).toHaveCount(0);

  await page.getByRole("button", { name: "Xuất bản", exact: true }).click();
  await expect(page.getByText("Đã xuất bản trang.")).toBeVisible({ timeout: 30_000 });

  await storefront.goto(`${STORE_A}/products/${PRODUCT_A_SLUG}`);
  await expect(storefront.getByRole("heading", { level: 1, name: PRODUCT_A_NAME })).toBeVisible({
    timeout: 120_000,
  });
  await expect(storefront.getByText(DRAFT_EYEBROW, { exact: true })).toBeVisible({
    timeout: 30_000,
  });
  await expect(storefront.getByText(PRODUCT_A_DESCRIPTION)).toBeVisible({ timeout: 30_000 });
  await expect(storefront.getByRole("button", { name: PRODUCT_A_VARIANT }).first()).toBeVisible();
  const storefrontSpecs = storefront
    .locator("section")
    .filter({ hasText: "origin" })
    .filter({ hasText: "Việt Nam" })
    .filter({ hasText: "12 tháng" })
    .last();
  await expect(storefrontSpecs).toBeVisible();
  await expect(storefrontSpecs.getByRole("tablist")).toHaveCount(0);
  await expect(storefrontSpecs.locator("details")).toHaveCount(0);
  await expect(storefrontSpecs.locator("h4").filter({ hasText: "Thông số chung" })).toBeVisible();
  await expect(storefrontSpecs.getByText("origin", { exact: true })).toBeVisible();
  await expect(storefrontSpecs.getByText("Việt Nam")).toBeVisible();
  await expect(storefrontSpecs.getByText("12 tháng")).toBeVisible();
  const publishedRows = storefrontSpecs.locator(".divide-y > div span.font-medium");
  await expect.poll(async () => await publishedRows.allTextContents()).toEqual([
    "material",
    "origin",
    "warranty",
    "category",
  ]);

  await storefront.setViewportSize({ width: 390, height: 844 });
  await storefront.reload();
  await expect(storefront.getByRole("heading", { level: 1, name: PRODUCT_A_NAME })).toBeVisible({
    timeout: 120_000,
  });
  await expect(storefront.getByText(DRAFT_EYEBROW, { exact: true })).toBeVisible({
    timeout: 30_000,
  });
  const mobileOverflow = await storefront.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(mobileOverflow.scrollWidth).toBeLessThanOrEqual(mobileOverflow.clientWidth + 1);

  // Shop B must keep its own product page and never leak shop A's layout.
  const storefrontB = await page.context().newPage();
  await storefrontB.goto(`${STORE_B}/products/${PRODUCT_B_SLUG}`);
  await expect(storefrontB.getByRole("heading", { level: 1 })).toContainText(PRODUCT_B_NAME, {
    timeout: 120_000,
  });
  await expect(storefrontB.getByText(DRAFT_EYEBROW)).toHaveCount(0);
  await expect(
    storefrontB.locator('section:has(h3:text-is("Thông số kỹ thuật"))'),
  ).toHaveCount(0);

  await storefrontB.close();
  await storefront.close();
});

test("merchant drags blocks on a custom Puck page, saves draft, publishes, restores a version and storefront serves the custom slug", async ({
  page,
}) => {
  await loginOwnerBepNha(page);
  await openPagesList(page);

  await page.getByRole("button", { name: "Tạo trang mới", exact: true }).click();
  const createForm = page.locator('section[aria-label="Tạo trang nội dung mới"]');
  await expect(createForm).toBeVisible();
  await createForm.getByPlaceholder("vi-du-gioi-thieu").fill(CUSTOM_SLUG);
  await createForm.getByPlaceholder("Giới thiệu cửa hàng").fill(CUSTOM_TITLE);
  await createForm.getByRole("button", { name: "Tạo trang", exact: true }).click();
  const openLink = createForm.getByRole("link", { name: "Mở trình chỉnh sửa" });
  await expect(openLink).toBeVisible({ timeout: 30_000 });
  await openLink.click();

  await expect(page).toHaveURL(`${APP}/admin/online-store/pages/${CUSTOM_SLUG}`, {
    timeout: 60_000,
  });
  await expect(page.locator("h1").first()).toHaveText(CUSTOM_TITLE, { timeout: 120_000 });
  await expect(previewFrame(page)).toBeVisible({ timeout: 60_000 });
  await expect(saveStatus(page)).toHaveText("Đã lưu", { timeout: 30_000 });

  const frame = previewContent(page);
  const rootBlocks = frame.locator(
    '[data-puck-dropzone="root:default-zone"] > [data-puck-component]',
  );

  await dragDrawerItemIntoRoot(page, "RichTextSection");
  await expect(rootBlocks).toHaveCount(1, { timeout: 15_000 });
  await expect(frame.getByText("Giới thiệu", { exact: true }).first()).toBeVisible();

  const firstBlock = rootBlocks.first();
  const richTextBlockId = await firstBlock.getAttribute("data-puck-component");
  expect(richTextBlockId).toBeTruthy();
  const richTextBlock = frame.locator(`[data-puck-component="${richTextBlockId}"]`);
  await firstBlock.click();
  await page
    .locator('input[title="Tiêu đề"]')
    .filter({ visible: true })
    .first()
    .fill("Ưu đãi hè 2026");
  await page
    .locator('textarea[name="content"]')
    .filter({ visible: true })
    .first()
    .fill("Nội dung ưu đãi từ trình soạn thảo Puck.");
  await expectAutosaved(page);
  await expect(
    frame.getByText("Nội dung ưu đãi từ trình soạn thảo Puck.").first(),
  ).toBeVisible();

  await dragDrawerItemIntoRoot(page, "IconCard", "bottom");
  await expect(rootBlocks).toHaveCount(2, { timeout: 15_000 });
  const idsBefore = await rootBlocks.evaluateAll((elements) =>
    elements.map((element) => element.getAttribute("data-puck-component")),
  );
  expect(idsBefore.filter(Boolean)).toHaveLength(2);

  const blocksLocator = rootBlocks;
  await blocksLocator.nth(1).scrollIntoViewIfNeeded();
  const firstBox = await blocksLocator.nth(0).boundingBox();
  const secondBox = await blocksLocator.nth(1).boundingBox();
  if (!firstBox || !secondBox) {
    throw new Error("Cannot measure custom page blocks for reorder");
  }
  const dragStart = { x: secondBox.x + secondBox.width / 2, y: secondBox.y + 16 };
  const dragEnd = { x: firstBox.x + firstBox.width / 2, y: firstBox.y + 4 };
  await page.mouse.move(dragStart.x, dragStart.y);
  await page.mouse.down();
  await page.mouse.move(dragStart.x, dragStart.y - 14, { steps: 6 });
  await page.mouse.move(dragEnd.x, dragEnd.y, { steps: 25 });
  await page.waitForTimeout(350);
  await page.mouse.up();
  await expect
    .poll(
      async () =>
        await rootBlocks.evaluateAll((elements) =>
          elements.map((element) => element.getAttribute("data-puck-component")),
        ),
      { timeout: 15_000 },
    )
    .toEqual([idsBefore[1], idsBefore[0]]);
  await expectAutosaved(page);

  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL(`${APP}/admin/online-store/pages/${CUSTOM_SLUG}`, {
    timeout: 120_000,
  });
  await expect(previewFrame(page)).toBeVisible({ timeout: 60_000 });
  await expect(saveStatus(page)).toHaveText("Đã lưu", { timeout: 30_000 });
  await expect
    .poll(async () =>
      await rootBlocks.evaluateAll((elements) =>
        elements.map((element) => element.getAttribute("data-puck-component")),
      ),
    )
    .toEqual([idsBefore[1], idsBefore[0]]);
  await expect(
    frame.getByText("Nội dung ưu đãi từ trình soạn thảo Puck.").first(),
  ).toBeVisible();

  const storefront = await page.context().newPage();
  await storefront.goto(`${STORE_A}/${CUSTOM_SLUG}`);
  await expect(storefront.getByText("Nội dung ưu đãi từ trình soạn thảo Puck.")).toHaveCount(0);

  await page.getByRole("button", { name: "Xuất bản", exact: true }).click();
  await expect(page.getByText("Đã xuất bản trang.")).toBeVisible({ timeout: 30_000 });

  await storefront.goto(`${STORE_A}/${CUSTOM_SLUG}`);
  await expect(storefront.getByText("Ưu đãi hè 2026", { exact: true })).toBeVisible({
    timeout: 120_000,
  });
  await expect(storefront.getByText("Nội dung ưu đãi từ trình soạn thảo Puck.")).toBeVisible();

  await richTextBlock.click();
  await page
    .locator('input[title="Tiêu đề"]')
    .filter({ visible: true })
    .first()
    .fill("Ưu đãi mùa đông 2026");
  await page
    .locator('textarea[name="content"]')
    .filter({ visible: true })
    .first()
    .fill("Nội dung phiên bản hai sau xuất bản.");
  await expectAutosaved(page);
  await page.getByRole("button", { name: "Xuất bản", exact: true }).click();
  await expect(page.getByText("Đã xuất bản trang.").last()).toBeVisible({ timeout: 30_000 });

  await storefront.goto(`${STORE_A}/${CUSTOM_SLUG}`);
  await expect(storefront.getByText("Ưu đãi mùa đông 2026", { exact: true })).toBeVisible({
    timeout: 120_000,
  });

  const overflow = await openOverflowMenu(page);
  await overflow.getByRole("button", { name: "Lịch sử xuất bản" }).click();
  const history = page.locator('section[aria-label="Lịch sử xuất bản"]');
  await expect(history).toBeVisible();
  await expect
    .poll(async () => await history.locator("li").count(), { timeout: 15_000 })
    .toBeGreaterThanOrEqual(2);
  const entries = history.locator("li");
  const oldestEntry = entries.nth((await entries.count()) - 1);
  const oldestText = (await oldestEntry.locator("p").first().textContent()) ?? "";
  const versionMatch = /Bản xuất bản #(\d+)/.exec(oldestText);
  expect(versionMatch?.[1]).toBeTruthy();
  const restoredVersion = versionMatch![1];
  await oldestEntry.getByRole("button", { name: "Khôi phục thành nháp" }).click();
  await expect(
    page.getByText(`Đã khôi phục bản #${restoredVersion} vào bản nháp. Xuất bản để áp dụng.`),
  ).toBeVisible({ timeout: 30_000 });

  await expect(
    frame.getByText("Nội dung ưu đãi từ trình soạn thảo Puck.").first(),
  ).toBeVisible({ timeout: 15_000 });

  await history.getByRole("button", { name: "Đóng lịch sử" }).click();
  await expect(history).toHaveCount(0);

  await storefront.goto(`${STORE_A}/${CUSTOM_SLUG}`);
  await expect(storefront.getByText("Ưu đãi mùa đông 2026", { exact: true })).toBeVisible({
    timeout: 120_000,
  });
  await expect(storefront.getByText("Nội dung ưu đãi từ trình soạn thảo Puck.")).toHaveCount(0);

  await page.getByRole("button", { name: "Xuất bản", exact: true }).click();
  await expect(page.getByText("Đã xuất bản trang.").last()).toBeVisible({ timeout: 30_000 });

  await storefront.goto(`${STORE_A}/${CUSTOM_SLUG}`);
  await expect(storefront.getByText("Ưu đãi hè 2026", { exact: true })).toBeVisible({
    timeout: 120_000,
  });
  await expect(storefront.getByText("Nội dung ưu đãi từ trình soạn thảo Puck.")).toBeVisible();

  const storefrontB = await page.context().newPage();
  await storefrontB.goto(`${STORE_B}/${CUSTOM_SLUG}`);
  await expect(storefrontB.getByText("Nội dung ưu đãi từ trình soạn thảo Puck.")).toHaveCount(0);

  await storefrontB.close();
  await storefront.close();

  await expect(page.locator("h1").first()).toHaveText(CUSTOM_TITLE, { timeout: 15_000 });
});

test("merchant publishes the seeded about page and storefront renders it", async ({ page }) => {
  await loginOwnerBepNha(page);
  await openPagesList(page);

  await expect(page.getByRole("link", { name: /Giới thiệu/ })).toBeVisible({
    timeout: 30_000,
  });
  await page.getByRole("link", { name: /Giới thiệu/ }).click();
  await expect(page.getByRole("heading", { name: "Giới thiệu" })).toBeVisible({
    timeout: 30_000,
  });
  await expect(saveStatus(page)).toHaveText("Đã lưu", { timeout: 30_000 });

  const publishButton = page.getByRole("button", { name: "Xuất bản", exact: true });
  await expect(publishButton).toBeEnabled({ timeout: 30_000 });
  await publishButton.click();
  await expect(page.getByText("Đã xuất bản trang.")).toBeVisible({ timeout: 30_000 });

  const storefront = await page.context().newPage();
  await storefront.goto(`${STORE_A}/about`);
  await expect(storefront.getByRole("heading", { name: "Về cửa hàng" })).toBeVisible({
    timeout: 120_000,
  });
  await storefront.close();
});

test("five home templates apply distinct themes in editor preview and publish the active palette to the storefront", async ({
  page,
}) => {
  await loginOwnerBepNha(page);
  await openEditor(page, "home", "Bếp Nhà");
  const frame = previewContent(page);

  for (const theme of THEMES) {
    await applyTemplate(page, theme.name);
    await expect(frame.getByRole("heading", { name: theme.heroTitle })).toBeVisible({
      timeout: 30_000,
    });
    await expect
      .poll(async () => await previewThemeVars(page), { timeout: 15_000 })
      .toEqual({ primary: theme.primary, background: theme.background });
  }

  const food = THEMES[THEMES.length - 1];
  await page.getByRole("button", { name: "Xuất bản", exact: true }).click();
  await expect(page.getByText("Đã xuất bản trang.")).toBeVisible({ timeout: 30_000 });

  await page.goto(`${STORE_A}/`);
  await expect(page.getByRole("heading", { name: food.heroTitle })).toBeVisible({
    timeout: 120_000,
  });
  await expect.poll(async () => await cssThemeVars(page, ".storefront-layout")).toEqual({
    primary: food.primary,
    background: food.background,
  });
});
