import { expect, test } from "./support/loopback-test";
import { PLATFORM, PLATFORM_API, STORE_BEP_NHA, DEMO_USERS, loginUser } from "./support/real-e2e";

test("platform suspends a tenant, blocks storefront sales and reactivates it", async ({ page }) => {
  test.setTimeout(600_000);

  let reactivated = false;

  try {
    await loginUser(page, DEMO_USERS.superadmin, PLATFORM);
    await expect(page).toHaveURL(`${PLATFORM}/superadmin`, { timeout: 120_000 });
    await expect(
      page.getByRole("heading", { name: "Tổng quan nền tảng", exact: true }),
    ).toBeVisible({ timeout: 120_000 });

    await page.goto(`${PLATFORM}/superadmin/tenants`, { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", { name: "Cửa hàng (Tenants)" }),
    ).toBeVisible({ timeout: 60_000 });
    const shopRow = page.locator("tr", { hasText: "Bếp Nhà" });
    await expect(shopRow).toBeVisible({ timeout: 60_000 });

    await shopRow.getByRole("button", { name: /Khóa Store/ }).click();
    const suspendDialog = page.getByRole("dialog");
    await suspendDialog
      .getByLabel(/Lý do/)
      .fill("E2E tạm dừng nhận đơn để kiểm tra thông báo storefront");
    await suspendDialog.getByRole("button", { name: "Tạm khóa", exact: true }).click();
    await expect(shopRow.getByText("Tạm khóa", { exact: true })).toBeVisible({
      timeout: 60_000,
    });

    const storefront = await page.context().newPage();
    try {
      await storefront.goto(`${STORE_BEP_NHA}/`, { waitUntil: "domcontentloaded" });
      const banner = storefront.getByTestId("storefront-suspension-banner");
      await expect(banner).toBeVisible({ timeout: 120_000 });
      await expect(banner).toContainText(
        "Cửa hàng tạm dừng nhận đơn. Vui lòng quay lại sau hoặc liên hệ hỗ trợ.",
      );
      await expect(banner).toContainText(
        "Các thao tác thêm vào giỏ và thanh toán đang tạm khóa",
      );

      await shopRow.getByRole("button", { name: "Mở Khóa" }).click();
      const restoreDialog = page.getByRole("dialog");
      await restoreDialog.getByRole("button", { name: "Khôi phục", exact: true }).click();
      await expect(shopRow.getByText("Hoạt động", { exact: true })).toBeVisible({
        timeout: 60_000,
      });
      reactivated = true;

      await storefront.reload({ waitUntil: "domcontentloaded" });
      await expect(
        storefront.getByTestId("storefront-suspension-banner"),
      ).toHaveCount(0, { timeout: 60_000 });
    } finally {
      await storefront.close();
    }
  } finally {
    if (!reactivated) {
      try {
        const token = await page.evaluate(() => localStorage.getItem("access_token"));
        if (token) {
          await page.evaluate(
            async ({ token: authToken, url }) => {
              await fetch(url, {
                method: "PUT",
                headers: {
                  Accept: "application/json",
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${authToken}`,
                },
                body: JSON.stringify({ status: "active" }),
              });
            },
            { token, url: `${PLATFORM_API}/superadmin/tenants/bep-nha/status` },
          );
        }
      } catch {
        // Best-effort restore so a failed assertion cannot leave the demo tenant suspended.
      }
    }
  }
});
