import { expect, type Page } from "@playwright/test";

export const APP_PORT = Number(process.env.E2E_APP_PORT ?? 18461);
export const API_PORT = Number(process.env.E2E_API_PORT ?? 18460);
export const APP = `http://localhost:${APP_PORT}`;
export const PLATFORM = `http://platform.localhost:${APP_PORT}`;
export const API = `http://localhost:${API_PORT}/api`;
export const PLATFORM_API = `http://platform.localhost:${API_PORT}/api`;
export const STORE_BEP_NHA = `http://bep-nha.localhost:${APP_PORT}`;
export const STORE_GOC_SO = `http://goc-so.localhost:${APP_PORT}`;
export const storeOrigin = (slug: string) => `http://${slug}.localhost:${APP_PORT}`;

export const DEMO_PASSWORD = process.env.E2E_DEMO_PASSWORD ?? "E2e-Demo-Pass-123456";

export const DEMO_USERS = {
  superadmin: "superadmin@demo.example.invalid",
  ownerBepNha: "owner.bep-nha@demo.example.invalid",
  ownerGocSo: "owner.goc-so@demo.example.invalid",
  staffCatalogBepNha: "catalog.bep-nha@demo.example.invalid",
  staffOrdersGocSo: "orders.goc-so@demo.example.invalid",
} as const;

export const PRODUCT_BEP_NHA = {
  slug: "demo-bep-nha-bo-noi-gang-trang-men-3-mon",
  name: "Bộ nồi gang tráng men 3 món",
} as const;

export const PRODUCT_GOC_SO = {
  slug: "demo-goc-so-gia-do-dien-thoai-nhom-de-ban",
  name: "Giá đỡ điện thoại nhôm để bàn",
} as const;

export async function installProvincesMock(page: Page) {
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
}

export async function loginUser(
  page: Page,
  email: string,
  origin: string = APP,
  password: string = DEMO_PASSWORD,
) {
  await page.goto(`${origin}/auth/login?switch=1`, { waitUntil: "domcontentloaded" });
  await expect(page.locator("#email")).toBeVisible({ timeout: 120_000 });
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
}

export async function fillCheckoutAddress(
  page: Page,
  options: { name: string; phone: string; email?: string; street?: string },
) {
  const { name, phone, email, street = "12 Đường E2E" } = options;
  await page.locator("#checkout-name").fill(name);
  await page.locator("#checkout-phone").fill(phone);
  if (email) await page.locator("#checkout-email").fill(email);
  await page.locator("#address-street").fill(street);
  await page.locator("#address-province").selectOption("1");
  const ward = page.locator("#address-ward");
  await expect(ward).toBeEnabled({ timeout: 15_000 });
  await ward.click();
  await page.locator("#address-ward-option-10").getByRole("button").click();
}
