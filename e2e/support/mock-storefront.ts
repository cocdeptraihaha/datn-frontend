import { expect, type Page } from "@playwright/test";
import { MOCK_PROVINCES_ROUTE, mockApiRoute } from "./mock-env";

export const MOCK_PRODUCT_NAME = "E2E Product";
export const MOCK_PRODUCT_SLUG = "e2e-product";
export const MOCK_PRODUCT_SKU = "E2E-SKU";
export const MOCK_PRODUCT_PRICE = 125000;
export const MOCK_CART_ITEM_ID = 10;
export const MOCK_VARIANT_ID = 20;

type PaymentMethod = {
  code: string;
  label: string;
  available: boolean;
  requires_positive_total: boolean;
};

type CartResponseOptions = {
  quantity: number;
  itemId?: number;
  variantId?: number;
  price?: number | string;
  sku?: string;
  stock?: number;
  productName?: string;
  productSlug?: string;
};

type QuoteRequestRecord = {
  payload: Record<string, unknown> | null;
  sessionHeader: string | undefined;
};

type QuoteRouteOptions = {
  getQuantity: () => number;
  onRequest?: (payload: Record<string, unknown>, sessionHeader: string | undefined) => void;
  productName?: string;
  sku?: string;
  price?: number;
  variantId?: number;
  paymentMethods?: PaymentMethod[];
};

export async function installProvincesMock(page: Page) {
  await page.context().route(MOCK_PROVINCES_ROUTE, (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/p/1")) {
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

export function buildCartResponse({
  quantity,
  itemId = MOCK_CART_ITEM_ID,
  variantId = MOCK_VARIANT_ID,
  price = MOCK_PRODUCT_PRICE,
  sku = MOCK_PRODUCT_SKU,
  stock = 4,
  productName = MOCK_PRODUCT_NAME,
  productSlug = MOCK_PRODUCT_SLUG,
}: CartResponseOptions) {
  return {
    data: {
      items:
        quantity > 0
          ? [
              {
                id: itemId,
                variant_id: variantId,
                quantity,
                variant: {
                  id: variantId,
                  sku,
                  price,
                  stock_quantity: stock,
                  options_summary: null,
                  product: {
                    id: 30,
                    name: productName,
                    slug: productSlug,
                    thumbnail: { media: { url: "/favicon.ico" } },
                  },
                },
              },
            ]
          : [],
    },
  };
}

export function buildQuoteResponse({
  quantity,
  productName = MOCK_PRODUCT_NAME,
  sku = MOCK_PRODUCT_SKU,
  price = MOCK_PRODUCT_PRICE,
  variantId = MOCK_VARIANT_ID,
  paymentMethods = [
    { code: "cod", label: "COD", available: true, requires_positive_total: true },
  ],
}: Omit<QuoteRouteOptions, "getQuantity" | "onRequest"> & { quantity: number }) {
  const total = price * quantity;
  return {
    data: {
      token: "e2e-quote-token",
      status: "active",
      currency: "VND",
      expires_at: null,
      lines: [
        {
          variant_id: variantId,
          product_name: productName,
          sku,
          unit_price: String(price),
          unit_price_dong: price,
          quantity,
          line_total_dong: total,
          discount_dong: 0,
          line_net_dong: total,
          rounding_adjustment_dong: 0,
          legacy_fraction_present: false,
          options_snapshot: null,
        },
      ],
      subtotal: String(total),
      discount_total: "0",
      shipping_total: "0",
      tax_total: "0",
      grand_total: String(total),
      subtotal_dong: total,
      discount_dong: 0,
      shipping_total_dong: 0,
      shipping_dong: 0,
      tax_dong: 0,
      grand_total_dong: total,
      discount: null,
      shipping_policy: { code: "free", label: "Miễn phí", amount_dong: 0 },
      tax_profile: { status: "unconfigured", determined: false, note: "E2E" },
      seller: { name: "Demo Shop", tenant_id: "demo-shop", domain: "demo-shop.localhost" },
      payment_methods: paymentMethods,
    },
  };
}

export async function installQuoteRoute(page: Page, options: QuoteRouteOptions) {
  await page.route(mockApiRoute("/checkout/quote"), (route) => {
    const payload = route.request().postDataJSON() as Record<string, unknown>;
    const sessionHeader = route.request().headers()["x-cart-session"];
    options.onRequest?.(payload, sessionHeader);
    return route.fulfill({
      json: buildQuoteResponse({
        quantity: options.getQuantity(),
        productName: options.productName,
        sku: options.sku,
        price: options.price,
        variantId: options.variantId,
        paymentMethods: options.paymentMethods,
      }),
    });
  });
}

export async function increaseCartQuantityFromOne(page: Page, itemId = MOCK_CART_ITEM_ID) {
  const quantityUpdateResponse = page.waitForResponse(
    (response) =>
      response.request().method() === "PUT" &&
      response.url().includes(`/api/cart/items/${itemId}`),
  );
  await page.getByRole("button", { name: "Tăng số lượng" }).click();
  expect((await quantityUpdateResponse).status()).toBe(200);
  await expect(
    page.getByRole("heading", { name: /Giỏ hàng của bạn \(2 sản phẩm\)/ }),
  ).toBeVisible();
  const quantityControl = page.getByRole("button", { name: "Tăng số lượng" }).locator("..");
  await expect(quantityControl.getByText("2", { exact: true })).toBeVisible();
  await expect(page.getByText(/250\.000/).first()).toBeVisible();
}

export function expectQuoteRequest(
  recorded: QuoteRequestRecord,
  sessionId: string,
) {
  expect(recorded.payload).toEqual({
    session_id: sessionId,
    coupon_code: null,
  });
  expect(recorded.sessionHeader).toBe(sessionId);
}
