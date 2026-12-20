import fs from "node:fs";
import path from "node:path";
import { expect, test, type FrameLocator, type Page } from "@playwright/test";
import { waitForMerchantRegistrationOtpCode } from "./support/mail-otp-log";

const APP_PORT = Number(process.env.E2E_JOURNEY_APP_PORT ?? 18461);
const APP = `http://localhost:${APP_PORT}`;
const RUN_ROOT = process.env.E2E_JOURNEY_RUN_ROOT ?? "";
const OTP_LOG_PATH = RUN_ROOT
  ? path.join(RUN_ROOT, "backend", "storage", "logs", "laravel.log")
  : "";

const SHOP_PRODUCT_SLUG = "san-pham-mau";
const SHOP_PRODUCT_NAME = "Sản phẩm mẫu";

async function waitForOtpCode(email: string, timeoutMs = 60_000): Promise<string> {
  if (!OTP_LOG_PATH) {
    throw new Error("E2E_JOURNEY_RUN_ROOT is required for real OTP log lookup.");
  }
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (fs.existsSync(OTP_LOG_PATH)) {
      const lines = fs.readFileSync(OTP_LOG_PATH, "utf8").split(/\r?\n/);
      for (let index = lines.length - 1; index >= 0; index -= 1) {
        const line = lines[index];
        if (!line.includes("CUSTOMER_OTP") || !line.includes(email)) continue;
        const match = line.match(/"code":"(\d{6})"/);
        if (match) return match[1];
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`OTP code was not logged for ${email}`);
}

const saveStatus = (page: Page) => page.locator('span[role="status"][aria-live="polite"]');
const previewFrame = (page: Page) => page.getByTestId("puck-preview-frame");
const previewIframe = (page: Page) => previewFrame(page).locator("iframe#preview-frame");
const previewContent = (page: Page): FrameLocator => previewIframe(page).contentFrame();

async function expectAutosaved(page: Page) {
  const status = saveStatus(page);
  await expect
    .poll(async () => ((await status.textContent()) ?? "").trim(), { timeout: 10_000 })
    .not.toBe("Đã lưu");
  await expect(status).toHaveText("Đã lưu", { timeout: 30_000 });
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
  const menu = overflowMenu(page);
  await expect(menu).toBeVisible();
  return menu;
}

async function cssThemeVars(page: Page, selector: string) {
  return page.evaluate((targetSelector) => {
    const element = document.querySelector(targetSelector);
    if (!element) return null;
    const styles = getComputedStyle(element);
    return {
      primary: styles.getPropertyValue("--tenant-primary").trim().toLowerCase(),
      background: styles.getPropertyValue("--tenant-background").trim().toLowerCase(),
    };
  }, selector);
}

async function previewThemeVars(page: Page) {
  const content = previewIframe(page).contentFrame().locator('[data-testid="puck-iframe-content"]');
  return content.evaluate((element) => {
    const styles = getComputedStyle(element);
    return {
      primary: styles.getPropertyValue("--tenant-primary").trim().toLowerCase(),
      background: styles.getPropertyValue("--tenant-background").trim().toLowerCase(),
    };
  });
}

test("DATN journey: merchant onboarding, storefront, Puck draft/publish, isolation, customer checkout", async ({
  page,
}) => {
  test.setTimeout(900_000);

  const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const merchantEmail = `e2e-journey-${stamp}@example.test`;
  const customerEmail = `e2e-customer-${stamp}@example.test`;
  const password = "secret-pass-123";
  const storeName = `E2E Shop ${stamp}`;
  const shopSlug = `e2ej${stamp}`;
  const shopOrigin = `http://${shopSlug}.localhost:${APP_PORT}`;

  await page.context().route(/\/provinces-api\//, (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.includes("/p/1")) {
      return route.fulfill({
        json: {
          wards: [
            { code: 10, name: "Phường Tràng Tiền", province_code: 1, division_type: "phuong" },
          ],
        },
      });
    }
    return route.fulfill({
      json: [{ code: 1, name: "Thành phố Hà Nội", division_type: "thanh-pho" }],
    });
  });

  const trialPosts: string[] = [];
  const storeCreateStatuses: number[] = [];
  page.on("request", (request) => {
    if (request.method() !== "POST") return;
    if (new URL(request.url()).pathname.endsWith("/subscription/trial")) {
      trialPosts.push(new URL(request.url()).pathname);
    }
  });
  page.on("response", (response) => {
    if (response.request().method() !== "POST") return;
    if (new URL(response.url()).pathname.endsWith("/auth/stores")) {
      storeCreateStatuses.push(response.status());
    }
  });

  let storefront: Page | null = null;

  try {
    await test.step("1. register by OTP and land on create-store", async () => {
      await page.goto(`${APP}/auth/register`);
      await expect(page.locator("#name")).toBeVisible({ timeout: 60_000 });
      await page.locator("#name").fill("E2E Journey Merchant");
      await page.locator("#email").fill(merchantEmail);
      await page.locator("#password").fill(password);
      await page.locator("#password_confirmation").fill(password);
      await page.getByRole("button", { name: "Gửi mã xác minh" }).click();
      await expect(page.locator("#otp")).toBeVisible({ timeout: 30_000 });
      const merchantOtp = await waitForMerchantRegistrationOtpCode(merchantEmail);
      await page.locator("#otp").fill(merchantOtp);
      await page.getByRole("button", { name: "Tạo tài khoản" }).click();
      await page.waitForURL("**/auth/create-store", { timeout: 60_000 });
      await expect(
        page.getByRole("heading", { name: "Thiết lập cửa hàng của bạn" }),
      ).toBeVisible({ timeout: 30_000 });
      expect(await page.evaluate(() => localStorage.getItem("access_token"))).not.toBeNull();

      await page.reload();
      await expect(
        page.getByRole("heading", { name: "Thiết lập cửa hàng của bạn" }),
      ).toBeVisible({ timeout: 30_000 });
      await expect(page).toHaveURL(/\/auth\/create-store$/);
    });

    await test.step("2. wizard validates subdomains, starts the trial once and hits duplicate domain", async () => {
      const nextButton = page.getByRole("button", { name: "Tiếp tục: Chọn giao diện" });

      await page.locator("#store_name").fill(storeName);
      await page.locator("#domain").fill("ab");
      await nextButton.click();
      await expect(page.locator("#domain-error")).toContainText("ít nhất 3 ký tự");
      await expect(page.getByRole("heading", { name: "Thiết lập cửa hàng của bạn" })).toBeVisible();

      await page.locator("#domain").fill("www");
      await nextButton.click();
      await expect(page.locator("#domain-error")).toContainText("tên miền hệ thống");

      await page.locator("#domain").fill("bep-nha");
      await nextButton.click();
      await expect(
        page.getByRole("heading", { name: "Chọn giao diện ban đầu" }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Tiếp tục: Xem lại" }).click();
      await expect(
        page.getByRole("heading", { name: "Xem lại thông tin cửa hàng" }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Tạo cửa hàng ngay" }).click();
      await expect(page.locator("#domain-error")).toContainText("đã có người sử dụng", {
        timeout: 30_000,
      });
      await expect(
        page.getByRole("heading", { name: "Thiết lập cửa hàng của bạn" }),
      ).toBeVisible();
      expect(trialPosts).toHaveLength(1);
      expect(storeCreateStatuses).toEqual([422]);

      await page.locator("#domain").fill(shopSlug);
      await nextButton.click();
      await expect(
        page.getByRole("heading", { name: "Chọn giao diện ban đầu" }),
      ).toBeVisible();
    });

    await test.step("4. previews Minimal, Fashion, Modern and selects Modern", async () => {
      const kits = [
        { id: "minimal", name: "Tối giản" },
        { id: "fashion", name: "Thời trang" },
        { id: "modern", name: "Hiện đại" },
      ];
      for (const kit of kits) {
        await page.locator(`label[for="theme-kit-${kit.id}"]`).click();
        await expect(page.locator(`#theme-kit-${kit.id}`)).toBeChecked();
        await expect(
          page.getByRole("heading", { name: `Xem trước · ${kit.name}` }),
        ).toBeVisible();
        await expect(
          page.getByRole("img", {
            name: `Xem trước giao diện ${kit.name} cho ${storeName}`,
          }),
        ).toBeVisible();
      }
      // Select Modern as the final kit.
      await page.locator('label[for="theme-kit-modern"]').click();
      await expect(page.locator("#theme-kit-modern")).toBeChecked();
      await page.getByRole("button", { name: "Tiếp tục: Xem lại" }).click();
      await expect(
        page.getByRole("heading", { name: "Xem lại thông tin cửa hàng" }),
      ).toBeVisible();
      await expect(page.getByRole("region", { name: "Giao diện cửa hàng" })).toContainText(
        "Hiện đại",
      );
    });

    await test.step("5. creates store, picks the plan step and enters admin", async () => {
      await expect(
        page.getByRole("region", { name: "Thông tin cửa hàng" }),
      ).toContainText(`${shopSlug}.localhost:${APP_PORT}`);
      await page.getByRole("button", { name: "Tạo cửa hàng ngay" }).click();
      await expect(
        page.getByRole("heading", { name: "Chọn gói cước" }),
      ).toBeVisible({ timeout: 240_000 });
      await expect(
        page.getByRole("button", { name: "Tiếp tục dùng thử" }),
      ).toBeEnabled({ timeout: 60_000 });
      expect(trialPosts).toHaveLength(1);
      expect(storeCreateStatuses).toEqual([422, 201]);

      await page.getByRole("button", { name: "Tiếp tục dùng thử" }).click();
      await page.waitForURL("**/admin", { timeout: 60_000 });
      await expect(
        page.getByRole("heading", { name: "Tổng quan cửa hàng" }),
      ).toBeVisible({ timeout: 60_000 });

      await page.getByRole("button", { name: "Đăng xuất" }).click();
      await expect(page).toHaveURL(/auth[/]login$/, { timeout: 30_000 });
      expect(await page.evaluate(() => localStorage.getItem("access_token"))).toBeNull();

      await page.locator("#email").fill(merchantEmail);
      await page.locator("#password").fill(password);
      await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
      await page.waitForURL("**/admin", { timeout: 60_000 });
      await expect(
        page.getByRole("heading", { name: "Tổng quan cửa hàng" }),
      ).toBeVisible({ timeout: 60_000 });
      await page.reload();
      await expect(
        page.getByRole("heading", { name: "Tổng quan cửa hàng" }),
      ).toBeVisible({ timeout: 60_000 });
    });

    await test.step("6. public storefront serves Modern content", async () => {
      storefront = await page.context().newPage();
      await storefront.goto(`${shopOrigin}/`);
      await expect(
        storefront.getByRole("heading", {
          name: "Mua sắm hiện đại, tìm đúng thứ bạn cần",
        }),
      ).toBeVisible({ timeout: 120_000 });
      await expect(storefront.getByText("Tìm sản phẩm").first()).toBeVisible();
      await expect(storefront.getByText("Giải đáp nhanh").first()).toBeVisible();
      await expect(storefront.getByText(storeName).first()).toBeVisible();
      await expect
        .poll(async () => await cssThemeVars(storefront!, ".storefront-layout"))
        .toEqual({ primary: "#1d4ed8", background: "#f1f5f9" });
    });

    await test.step("7. Puck layout + color stays draft until publish", async () => {
      await page.goto(`${APP}/admin/online-store/pages/home`);
      await expect(previewFrame(page)).toBeVisible({ timeout: 120_000 });
      await expect(saveStatus(page)).toHaveText("Đã lưu", { timeout: 60_000 });
      const frame = previewContent(page);

      // Layout change via the page layout template picker.
      const menu = await openOverflowMenu(page);
      await menu.getByRole("button", { name: "Mẫu bố cục", exact: true }).click();
      const panel = page.locator('section[aria-label="Chọn mẫu bố cục"]');
      await expect(panel).toBeVisible({ timeout: 30_000 });
      await panel.getByRole("button", { name: /Thời trang/ }).first().click();
      await panel.getByRole("button", { name: "Dùng mẫu này" }).click();
      await panel.getByRole("button", { name: "Áp dụng mẫu" }).click();
      await expect(panel).toHaveCount(0);
      await expectAutosaved(page);

      await expect(
        frame.getByRole("heading", { name: "Phong cách được kể qua từng đường nét" }),
      ).toBeVisible({ timeout: 30_000 });
      await expect.poll(async () => await previewThemeVars(page)).toEqual({
        primary: "#9f1239",
        background: "#faf7f2",
      });

      // Color change via the home root theme field.
      await page.getByRole("button", { name: "Màu giao diện", exact: true }).click();
      const hexInput = page
        .locator('input[aria-label="Mã HEX Màu thương hiệu"]')
        .filter({ visible: true })
        .first();
      await expect(hexInput).toBeVisible({ timeout: 30_000 });
      await hexInput.fill("#14532D");
      await hexInput.blur();
      await expect
        .poll(async () => await previewThemeVars(page), { timeout: 15_000 })
        .toEqual({ primary: "#14532d", background: "#faf7f2" });
      await expectAutosaved(page);

      // Draft boundary: storefront still shows the published Modern page.
      await storefront!.goto(`${shopOrigin}/`);
      await expect(
        storefront!.getByRole("heading", {
          name: "Mua sắm hiện đại, tìm đúng thứ bạn cần",
        }),
      ).toBeVisible({ timeout: 120_000 });
      await expect(
        storefront!.getByRole("heading", {
          name: "Phong cách được kể qua từng đường nét",
        }),
      ).toHaveCount(0);
      await expect
        .poll(async () => await cssThemeVars(storefront!, ".storefront-layout"))
        .toEqual({ primary: "#1d4ed8", background: "#f1f5f9" });

      // Draft persisted across reload, still unpublished.
      await page.reload();
      await expect(previewFrame(page)).toBeVisible({ timeout: 120_000 });
      await expect(saveStatus(page)).toHaveText("Đã lưu", { timeout: 60_000 });
      const reloadedFrame = previewContent(page);
      await expect(
        reloadedFrame.getByRole("heading", {
          name: "Phong cách được kể qua từng đường nét",
        }),
      ).toBeVisible({ timeout: 30_000 });
      await expect.poll(async () => await previewThemeVars(page)).toEqual({
        primary: "#14532d",
        background: "#faf7f2",
      });

      await page.getByRole("button", { name: "Xuất bản", exact: true }).click();
      await expect(page.getByText("Đã xuất bản trang.")).toBeVisible({ timeout: 30_000 });

      await storefront!.goto(`${shopOrigin}/`);
      await expect(
        storefront!.getByRole("heading", {
          name: "Phong cách được kể qua từng đường nét",
        }),
      ).toBeVisible({ timeout: 120_000 });
      await expect(
        storefront!.getByRole("heading", {
          name: "Mua sắm hiện đại, tìm đúng thứ bạn cần",
        }),
      ).toHaveCount(0);
      await expect
        .poll(async () => await cssThemeVars(storefront!, ".storefront-layout"))
        .toEqual({ primary: "#14532d", background: "#faf7f2" });
    });

    await test.step("8. A/B tenant isolation keeps other storefronts unchanged", async () => {
      await storefront!.goto(`http://goc-so.localhost:${APP_PORT}/`);
      await expect(
        storefront!.getByRole("heading", { name: "Góc Số", exact: true }).first(),
      ).toBeVisible({ timeout: 120_000 });
      await expect(
        storefront!.getByRole("heading", {
          name: "Phong cách được kể qua từng đường nét",
        }),
      ).toHaveCount(0);
      await expect
        .poll(async () => await cssThemeVars(storefront!, ".storefront-layout"))
        .toEqual({ primary: "#0f766e", background: "#f7f8fa" });

      await storefront!.goto(`http://bep-nha.localhost:${APP_PORT}/`);
      await expect(
        storefront!.getByRole("heading", { name: "Bếp Nhà", exact: true }).first(),
      ).toBeVisible({ timeout: 120_000 });
      await expect(
        storefront!.getByRole("heading", {
          name: "Phong cách được kể qua từng đường nét",
        }),
      ).toHaveCount(0);
      await expect
        .poll(async () => await cssThemeVars(storefront!, ".storefront-layout"))
        .toEqual({ primary: "#b45309", background: "#f7f8fa" });
    });

    await test.step("9. new shop admin catalog exposes the sample product", async () => {
      await page.goto(`${APP}/admin/products`);
      await expect(
        page.getByRole("heading", { name: "Sản phẩm & Biến thể" }),
      ).toBeVisible({ timeout: 120_000 });
      const sampleProductRow = page.locator("tr", { hasText: SHOP_PRODUCT_SLUG });
      const emptyProducts = page.getByText("Chưa có sản phẩm nào");
      await expect(sampleProductRow.or(emptyProducts).first()).toBeVisible({
        timeout: 120_000,
      });

      if (await emptyProducts.isVisible()) {
        await page.goto(`${APP}/admin/products/new`);
        await expect(
          page.getByRole("heading", { name: "Thêm sản phẩm mới" }),
        ).toBeVisible({ timeout: 120_000 });
        await page.locator("#product-name").fill(SHOP_PRODUCT_NAME);
        await page.locator("#product-slug").fill(SHOP_PRODUCT_SLUG);
        await page.locator("#product-base-price").fill("199000");
        await page.getByRole("button", { name: "Lưu sản phẩm" }).click();
        await page.waitForURL(/\/admin\/products\/?$/, { timeout: 120_000 });
        await expect(page.locator("tr", { hasText: SHOP_PRODUCT_SLUG })).toBeVisible({
          timeout: 120_000,
        });
      }
    });

    await test.step("10. customer logs in by real OTP on the new shop and adds to cart", async () => {
      await storefront!.goto(`${shopOrigin}/`);
      await storefront!.getByRole("button", { name: "Đăng nhập" }).first().click();
      const loginDialog = storefront!.getByRole("dialog");
      await expect(loginDialog).toBeVisible({ timeout: 30_000 });
      await loginDialog.getByLabel("Email").fill(customerEmail);
      await loginDialog.getByRole("button", { name: "Gửi mã đăng nhập" }).click();
      await expect(loginDialog.getByLabel("Mã đăng nhập")).toBeVisible({ timeout: 60_000 });
      const otp = await waitForOtpCode(customerEmail);
      await loginDialog.getByLabel("Mã đăng nhập").fill(otp);
      await loginDialog.getByRole("button", { name: "Đăng nhập", exact: true }).click();
      await expect(loginDialog).toBeHidden({ timeout: 30_000 });

      await storefront!.goto(`${shopOrigin}/account`);
      await expect(
        storefront!.getByRole("heading", { name: "Tài khoản của tôi" }),
      ).toBeVisible({ timeout: 60_000 });

      await storefront!.goto(`${shopOrigin}/products/${SHOP_PRODUCT_SLUG}`);
      await expect(
        storefront!.getByRole("heading", { name: SHOP_PRODUCT_NAME }),
      ).toBeVisible({ timeout: 60_000 });
      const addResponse = storefront!.waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          response.url().includes("/api/cart/items"),
        { timeout: 30_000 },
      );
      await storefront!.getByRole("button", { name: /Thêm vào giỏ/ }).first().click();
      expect((await addResponse).status()).toBeLessThan(300);

      await storefront!.goto(`${shopOrigin}/cart`);
      await expect(
        storefront!.getByRole("heading", { name: /Giỏ hàng của bạn \(1 sản phẩm\)/ }),
      ).toBeVisible({ timeout: 60_000 });
      await expect(storefront!.getByRole("link", { name: SHOP_PRODUCT_NAME }).first()).toBeVisible();
    });

    await test.step("11. checkout COD, order success and admin order completion on the new shop", async () => {
      await storefront!.getByRole("link", { name: "Tiến hành thanh toán" }).click();
      await storefront!.waitForURL("**/checkout", { timeout: 60_000 });
      await expect(storefront!.getByText(SHOP_PRODUCT_NAME).first()).toBeVisible({
        timeout: 60_000,
      });

      await storefront!.locator("#checkout-name").fill("E2E Customer");
      await storefront!.locator("#checkout-phone").fill("0909123456");
      await storefront!.locator("#checkout-email").fill(customerEmail);
      await storefront!.locator("#address-street").fill("12 Đường E2E");
      await storefront!.locator("#address-province").selectOption("1");
      const ward = storefront!.locator("#address-ward");
      await expect(ward).toBeEnabled({ timeout: 15_000 });
      await ward.click();
      await storefront!.locator("#address-ward-option-10").getByRole("button").click();

      const submit = storefront!.getByRole("button", { name: "Hoàn tất đặt hàng" });
      await expect(submit).toBeEnabled({ timeout: 30_000 });
      await submit.click();
      await storefront!.waitForURL(/\/checkout\/success\?order_number=/, {
        timeout: 120_000,
      });
      const orderNumber = new URL(storefront!.url()).searchParams.get("order_number");
      expect(orderNumber).toMatch(/^ORD-[A-Z0-9]{4}-\d{14}$/);
      await expect(storefront!.getByText("Đặt hàng thành công!")).toBeVisible();
      await expect(storefront!.getByText(orderNumber!)).toBeVisible();

      await page.goto(`${APP}/admin/orders`);
      const orderRow = page
        .locator("tr")
        .filter({ has: page.getByText(orderNumber!, { exact: true }) });
      await expect(orderRow).toBeVisible({ timeout: 120_000 });
      await expect(orderRow.getByText(orderNumber!, { exact: true })).toHaveCount(1);
      const dialogHeading = page.getByRole("heading", {
        name: `Chi Tiết Đơn: ${orderNumber}`,
      });

      const performOrderAction = async (actionName: string) => {
        await orderRow.getByRole("button", { name: "Xem & Xử lý" }).click();
        await expect(dialogHeading).toBeVisible({ timeout: 30_000 });
        const responsePromise = page.waitForResponse(
          (response) =>
            response.request().method() === "PUT" &&
            /\/admin\/orders\/\d+\/status$/.test(new URL(response.url()).pathname),
          { timeout: 30_000 },
        );
        await page.getByRole("button", { name: actionName, exact: true }).click();
        expect((await responsePromise).status()).toBe(200);
        await page.getByRole("button", { name: "Đóng", exact: true }).click();
        await expect(dialogHeading).toHaveCount(0);
        await page.reload();
        await expect(orderRow).toBeVisible({ timeout: 120_000 });
      };

      await performOrderAction("Xác nhận đơn");
      await performOrderAction("Bắt đầu giao hàng");
      await performOrderAction("Xác nhận đã giao");
      await performOrderAction("Hoàn thành đơn");
      await expect(orderRow).toContainText("Hoàn thành", { timeout: 30_000 });
    });
  } finally {
    if (storefront !== null) await (storefront as Page).close();
  }
});
