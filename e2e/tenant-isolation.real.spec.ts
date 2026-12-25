import { expect, test, type APIRequestContext } from "./support/loopback-test";
import { API, DEMO_PASSWORD, DEMO_USERS, PRODUCT_BEP_NHA, PRODUCT_GOC_SO } from "./support/real-e2e";

async function loginToken(request: APIRequestContext, email: string) {
  const response = await request.post(`${API}/auth/login`, {
    headers: { Accept: "application/json" },
    data: { email, password: DEMO_PASSWORD },
  });
  expect(response.status()).toBe(200);
  const body = (await response.json()) as { meta?: { token?: string } };
  const token = body.meta?.token;
  expect(token).toBeTruthy();
  return token as string;
}

test("cross-tenant admin and storefront data access is blocked", async ({ request }) => {
  const token = await loginToken(request, DEMO_USERS.ownerBepNha);

  const ownProducts = await request.get(`${API}/admin/products`, {
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
      "X-Tenant-Id": "bep-nha",
    },
  });
  expect(ownProducts.status()).toBe(200);

  const crossTenantRead = await request.get(`${API}/admin/products`, {
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
      "X-Tenant-Id": "goc-so",
    },
  });
  expect(crossTenantRead.status()).toBe(403);

  const crossTenantWrite = await request.post(`${API}/admin/products`, {
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
      "X-Tenant-Id": "goc-so",
    },
    data: { name: "Cross tenant attempt", slug: "cross-tenant-attempt", base_price: 1000 },
  });
  expect(crossTenantWrite.status()).toBe(403);

  const ownStorefrontProduct = await request.get(`${API}/products/${PRODUCT_GOC_SO.slug}`, {
    headers: { Accept: "application/json", "X-Tenant-Host": "goc-so.localhost" },
  });
  expect(ownStorefrontProduct.status()).toBe(200);

  const crossHostProduct = await request.get(`${API}/products/${PRODUCT_GOC_SO.slug}`, {
    headers: { Accept: "application/json", "X-Tenant-Host": "bep-nha.localhost" },
  });
  expect(crossHostProduct.status()).toBe(404);

  const crossHostBepNha = await request.get(`${API}/products/${PRODUCT_BEP_NHA.slug}`, {
    headers: { Accept: "application/json", "X-Tenant-Host": "goc-so.localhost" },
  });
  expect(crossHostBepNha.status()).toBe(404);
});
