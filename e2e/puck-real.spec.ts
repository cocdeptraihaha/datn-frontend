import { expect, test } from "@playwright/test";

const token = process.env.E2E_REAL_TOKEN;
const storeUrl = process.env.E2E_REAL_STORE_URL ?? "http://lshop.localhost:3000";

test.skip(!token, "Set E2E_REAL_TOKEN and a running tenant backend to run this suite.");

test("owner opens the page designer and publishes a page against the real backend", async ({ page }) => {
  await page.addInitScript((accessToken) => {
    localStorage.setItem("access_token", accessToken);
  }, token);

  await page.goto("/admin/online-store/pages");

  await expect(page.getByRole("heading", { name: "Trang nội dung" })).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByRole("link", { name: /Giới thiệu/ })).toBeVisible();
  await page.getByRole("link", { name: /Giới thiệu/ }).click();

  await expect(page.getByRole("heading", { name: "Giới thiệu" })).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByText("Đã lưu")).toBeVisible({ timeout: 30_000 });

  const publishButton = page.getByRole("button", { name: "Xuất bản" });
  await expect(publishButton).toBeEnabled();
  await publishButton.click();

  await expect(page.getByText("Đã xuất bản trang.")).toBeVisible({ timeout: 30_000 });

  await page.goto(`${storeUrl}/about`);
  await expect(page.getByRole("heading", { name: "Về cửa hàng" })).toBeVisible({
    timeout: 30_000,
  });
});
