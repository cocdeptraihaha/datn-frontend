import { expect, test } from "./support/loopback-test";
import { APP, DEMO_USERS, loginUser } from "./support/real-e2e";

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
