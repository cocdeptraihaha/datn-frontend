import { expect, test } from "./support/loopback-test";
import { DEMO_PASSWORD, DEMO_USERS, PLATFORM, PLATFORM_API, loginUser } from "./support/real-e2e";

test("superadmin confirms maintenance switches and releases every active area on OFF", async ({ page }) => {
  const settingsUrl = `${PLATFORM}/superadmin/settings`;
  await loginUser(page, DEMO_USERS.superadmin, PLATFORM);
  await expect(page).toHaveURL(`${PLATFORM}/superadmin`, { timeout: 120_000 });
  await page.goto(settingsUrl);
  await expect(page).toHaveURL(settingsUrl);

  const control = page.getByRole("switch", { name: "Chế độ bảo trì" });
  const storefront = page.getByRole("checkbox", { name: "Cửa hàng trực tuyến" });
  const admin = page.getByRole("checkbox", { name: "Trang quản trị cửa hàng" });
  const scopeGroup = page.getByRole("group", { name: "Phạm vi áp dụng" });
  const dialog = page.getByRole("dialog");
  const password = dialog.getByLabel("Mật khẩu quản trị hiện tại");
  const status = (scope: "merchant_admin" | "storefront") => page.evaluate(async url => {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error("Cannot read synthetic fixture maintenance status");
    return (await res.json()).enabled;
  }, `${PLATFORM_API}/maintenance-status/${scope}`);

  // This suite only runs against a freshly seeded disposable loopback backend.
  await expect(control).toHaveAttribute("aria-checked", "false");
  await page.setViewportSize({ width: 1365, height: 850 });
  await expect.poll(async () => {
    const [a, b] = await Promise.all([control.boundingBox(), scopeGroup.boundingBox()]);
    return !!a && !!b && a.x + a.width <= b.x;
  }).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(async () => {
    const [a, b] = await Promise.all([control.boundingBox(), scopeGroup.boundingBox()]);
    return !!a && !!b && a.y + a.height <= b.y;
  }).toBe(true);

  if (await storefront.isChecked()) await scopeGroup.getByText("Cửa hàng trực tuyến", { exact: true }).click();
  if (!(await admin.isChecked())) await scopeGroup.getByText("Trang quản trị cửa hàng", { exact: true }).click();
  await page.getByLabel("Thông báo cho người dùng").fill("Đang bảo trì khu vực quản trị.");
  await control.focus();
  await page.keyboard.press("Space");
  await expect(dialog).toContainText("Phạm vi: Trang quản trị cửa hàng.");
  await expect(control).toHaveAttribute("aria-checked", "false");
  await dialog.getByRole("button", { name: "Hủy" }).click();
  await control.click();
  await password.fill("not-the-fixture-password");
  await dialog.getByRole("button", { name: "Bật bảo trì", exact: true }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Không thể xác nhận mật khẩu.");
  await expect(password).toHaveValue("");
  await expect.poll(() => status("merchant_admin")).toBe(false);

  let attemptedActivation = false;
  try {
    await password.fill(DEMO_PASSWORD);
    attemptedActivation = true;
    await dialog.getByRole("button", { name: "Bật bảo trì", exact: true }).click();
    await expect(control).toHaveAttribute("aria-checked", "true");
    await expect(admin).toBeDisabled();
    await expect(storefront).toBeDisabled();
    await expect.poll(() => status("merchant_admin")).toBe(true);
    await expect.poll(() => status("storefront")).toBe(false);
    await page.reload();
    await expect(control).toHaveAttribute("aria-checked", "true");
    await control.click();
    await expect(dialog).toContainText("Tắt bảo trì cho tất cả khu vực đang áp dụng.");
    await password.fill(DEMO_PASSWORD);
    await dialog.getByRole("button", { name: "Tắt bảo trì", exact: true }).click();
    await expect(control).toHaveAttribute("aria-checked", "false");
    await expect.poll(() => status("merchant_admin")).toBe(false);
    await expect.poll(() => status("storefront")).toBe(false);
    attemptedActivation = false;
  } finally {
    if (attemptedActivation) {
      // No test helper can point this cleanup at a staging or production origin.
      await page.evaluate(async ({ api, fixturePassword }) => {
        if (location.hostname !== "platform.localhost" || new URL(api).hostname !== "platform.localhost") {
          throw new Error("Fixture cleanup is restricted to loopback");
        }
        await fetch(`${api}/superadmin/settings`, {
          method: "PUT",
          headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("access_token")}` },
          body: JSON.stringify({ settings: { "platform.maintenance": { enabled: false } }, current_password: fixturePassword }),
        });
      }, { api: PLATFORM_API, fixturePassword: DEMO_PASSWORD });
    }
  }
});
