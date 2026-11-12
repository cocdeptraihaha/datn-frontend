import { expect, test } from "@playwright/test";

test("login route renders the sign-in form", async ({ page }) => {
  await page.goto("/auth/login");

  await expect(page.getByRole("heading", { name: "Đăng nhập vào hệ thống" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Email" })).toBeVisible();
  await expect(page.locator('input[type="password"]')).toBeVisible();
});
