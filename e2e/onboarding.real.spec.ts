import { expect, test, type Page } from "./support/loopback-test";
import { waitForMerchantRegistrationOtpCode } from "./support/mail-otp-log";
import { cssThemeVars } from "./support/puck";
import { APP, storeOrigin } from "./support/real-e2e";

test("merchant registers a tenant by OTP, creates a store and enters admin", async ({ page }) => {
  test.setTimeout(900_000);

  const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const merchantEmail = `e2e-onboarding-${stamp}@example.test`;
  const password = "secret-pass-123";
  const storeName = `E2E Shop ${stamp}`;
  const shopSlug = `e2eo${stamp}`;
  const shopOrigin = storeOrigin(shopSlug);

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
    await test.step("register by OTP and land on create-store", async () => {
      await page.goto(`${APP}/auth/register`, { waitUntil: "domcontentloaded" });
      await expect(page.locator("#name")).toBeVisible({ timeout: 60_000 });
      await page.locator("#name").fill("E2E Onboarding Merchant");
      await page.locator("#email").fill(merchantEmail);
      await page.locator("#password").fill(password);
      await page.locator("#password_confirmation").fill(password);
      await page.getByRole("button", { name: "Gửi mã xác minh" }).click();
      await expect(page.locator("#otp")).toBeVisible({ timeout: 30_000 });
      const otp = await waitForMerchantRegistrationOtpCode(merchantEmail);
      await page.locator("#otp").fill(otp);
      await page.getByRole("button", { name: "Tạo tài khoản" }).click();
      await page.waitForURL("**/auth/create-store", { timeout: 60_000, waitUntil: "domcontentloaded" });
      await expect(
        page.getByRole("heading", { name: "Thiết lập cửa hàng của bạn" }),
      ).toBeVisible({ timeout: 30_000 });
      expect(await page.evaluate(() => localStorage.getItem("access_token"))).not.toBeNull();
      expect(trialPosts).toHaveLength(0);

      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(
        page.getByRole("heading", { name: "Thiết lập cửa hàng của bạn" }),
      ).toBeVisible({ timeout: 30_000 });
      await expect(page).toHaveURL(/\/auth\/create-store$/);
      expect(trialPosts).toHaveLength(0);
    });

    await test.step("wizard validates subdomains, starts the trial once and creates the store", async () => {
      const nextButton = page.getByRole("button", { name: "Tiếp tục: Chọn giao diện" });

      await page.locator("#store_name").fill(storeName);
      await page.locator("#domain").fill("ab");
      await nextButton.click();
      await expect(page.locator("#domain-error")).toContainText("ít nhất 3 ký tự");

      await page.locator("#domain").fill("www");
      await nextButton.click();
      await expect(page.locator("#domain-error")).toContainText("tên miền hệ thống");

      await page.locator("#domain").fill("bep-nha");
      await nextButton.click();
      await expect(page.getByRole("heading", { name: "Chọn giao diện ban đầu" })).toBeVisible();
      await page.getByRole("button", { name: "Tiếp tục: Xem lại" }).click();
      await expect(page.getByRole("heading", { name: "Xem lại thông tin cửa hàng" })).toBeVisible();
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
      await expect(page.getByRole("heading", { name: "Chọn giao diện ban đầu" })).toBeVisible();
      await page.locator('label[for="theme-kit-modern"]').click();
      await expect(page.locator("#theme-kit-modern")).toBeChecked();
      await page.getByRole("button", { name: "Tiếp tục: Xem lại" }).click();
      await expect(page.getByRole("heading", { name: "Xem lại thông tin cửa hàng" })).toBeVisible();
      await expect(page.getByRole("region", { name: "Giao diện cửa hàng" })).toContainText(
        "Hiện đại",
      );
      await page.getByRole("button", { name: "Tạo cửa hàng ngay" }).click();

      await expect(page.getByRole("heading", { name: "Chọn gói cước" })).toBeVisible({
        timeout: 240_000,
      });
      await expect(page.getByRole("button", { name: "Tiếp tục dùng thử" })).toBeEnabled({
        timeout: 60_000,
      });
      expect(trialPosts).toHaveLength(1);
      expect(storeCreateStatuses).toEqual([422, 201]);
    });

    await test.step("trial enters admin, logout and re-login with password", async () => {
      await page.getByRole("button", { name: "Tiếp tục dùng thử" }).click();
      await page.waitForURL("**/admin", { timeout: 60_000, waitUntil: "domcontentloaded" });
      await expect(page.getByRole("heading", { name: "Tổng quan cửa hàng" })).toBeVisible({
        timeout: 60_000,
      });

      await page.getByRole("button", { name: "Đăng xuất" }).click();
      await expect(page).toHaveURL(/auth[/]login$/, { timeout: 30_000 });
      expect(await page.evaluate(() => localStorage.getItem("access_token"))).toBeNull();

      await page.locator("#email").fill(merchantEmail);
      await page.locator("#password").fill(password);
      await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
      await page.waitForURL("**/admin", { timeout: 60_000, waitUntil: "domcontentloaded" });
      await expect(page.getByRole("heading", { name: "Tổng quan cửa hàng" })).toBeVisible({
        timeout: 60_000,
      });
      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(page.getByRole("heading", { name: "Tổng quan cửa hàng" })).toBeVisible({
        timeout: 60_000,
      });
    });

    await test.step("public storefront serves the newly registered tenant", async () => {
      const sf = await page.context().newPage();
      storefront = sf;
      await sf.goto(`${shopOrigin}/`, { waitUntil: "domcontentloaded" });
      await expect(
        sf.getByRole("heading", {
          name: "Mua sắm hiện đại, tìm đúng thứ bạn cần",
        }),
      ).toBeVisible({ timeout: 120_000 });
      await expect(sf.getByText(storeName).first()).toBeVisible();
      await expect
        .poll(async () => await cssThemeVars(sf, ".storefront-layout"))
        .toEqual({ primary: "#1d4ed8", background: "#f1f5f9" });
    });
  } finally {
    if (storefront !== null) await (storefront as Page).close();
  }
});
