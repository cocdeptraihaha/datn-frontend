import { expect, test } from "@playwright/test";

const APP_PORT = Number(process.env.E2E_JOURNEY_APP_PORT ?? 18461);
const STORE = `http://bep-nha.localhost:${APP_PORT}`;
const PRODUCT_SLUG = "demo-bep-nha-bo-noi-gang-trang-men-3-mon";
const PRODUCT_NAME = "Bộ nồi gang tráng men 3 món";

test("guest completes a COD checkout on the isolated storefront", async ({ page }) => {
  test.setTimeout(600_000);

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

  await page.goto(`${STORE}/products/${PRODUCT_SLUG}`);
  await expect(page.getByRole("heading", { name: PRODUCT_NAME })).toBeVisible({
    timeout: 120_000,
  });
  await expect(page.getByText(/Còn hàng/).first()).toBeVisible({ timeout: 60_000 });

  await page.getByRole("button", { name: "Mua ngay" }).click();
  await page.waitForURL(/\/checkout(?:\?.*)?$/, { timeout: 60_000 });
  await expect(
    page.getByRole("heading", { name: /Thông tin giao hàng/ }),
  ).toBeVisible({ timeout: 60_000 });

  const customerName = "E2E Guest Customer";
  const phone = `09${Math.floor(Date.now() / 1000).toString().slice(-8)}`;
  await page.getByPlaceholder("Nguyễn Văn A").fill(customerName);
  await page.getByPlaceholder("0912345678").fill(phone);
  await page.getByPlaceholder("Số nhà, tên đường...").fill("1 Đường Test");
  await page.locator("#address-province").selectOption("1");
  const ward = page.locator("#address-ward");
  await expect(ward).toBeEnabled({ timeout: 15_000 });
  await ward.click();
  await page.locator("#address-ward-option-10").getByRole("button").click();

  const submit = page.getByRole("button", { name: /Hoàn tất đặt hàng/ });
  await expect(submit).toBeEnabled({ timeout: 30_000 });
  await submit.click();
  await page.waitForURL(/\/checkout\/success\?order_number=/, { timeout: 120_000 });

  await expect(page.getByRole("heading", { name: "Đặt hàng thành công!" })).toBeVisible({
    timeout: 60_000,
  });
  const orderNumber = new URL(page.url()).searchParams.get("order_number");
  expect(orderNumber).toMatch(/^ORD-[A-Z0-9]{4}-\d{14}$/);

  const bodyText = await page.locator("body").innerText();
  expect(bodyText).toContain(orderNumber!);
  expect(bodyText).toContain(customerName);
  expect(bodyText).toContain(phone);
  expect(bodyText.toLowerCase()).toContain("thanh toán tiền mặt");
});
