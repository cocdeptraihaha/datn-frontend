import { expect, test, type Response } from "./support/loopback-test";
import { APP, DEMO_USERS, STORE_BEP_NHA, loginUser } from "./support/real-e2e";

const SEARCH_PLACEHOLDER = "Tìm theo tên sản phẩm, thương hiệu, mã SKU...";

async function expectResponseStatus(response: Response, expected: number, label: string) {
  const body = await response.text();
  expect(response.status(), `${label}: ${body}`).toBe(expected);
}

test("merchant creates, edits and deletes a product and storefront visibility follows", async ({
  page,
}) => {
  test.setTimeout(600_000);

  const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  const slug = `e2e-catalog-${stamp}`;
  const createdName = `E2E Catalog ${stamp}`;
  const updatedName = `E2E Catalog Updated ${stamp}`;

  await loginUser(page, DEMO_USERS.ownerBepNha);
  await page.waitForURL("**/admin", { timeout: 120_000, waitUntil: "domcontentloaded" });

  await page.goto(`${APP}/admin/products/new`, { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Thêm sản phẩm mới" })).toBeVisible({
    timeout: 120_000,
  });
  await page.locator("#product-name").fill(createdName);
  await page.locator("#product-slug").fill(slug);
  await page.locator("#product-base-price").fill("199000");
  const createResponsePromise = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      new URL(response.url()).pathname === "/api/admin/products",
  );
  await page.getByRole("button", { name: "Lưu sản phẩm" }).click();
  await expectResponseStatus(await createResponsePromise, 201, "POST /admin/products");
  await page.waitForURL(/\/admin\/products\/?$/, { timeout: 120_000, waitUntil: "domcontentloaded" });

  await page.getByPlaceholder(SEARCH_PLACEHOLDER).fill(stamp);
  const row = page.locator("tr", { hasText: slug });
  await expect(row).toBeVisible({ timeout: 60_000 });
  await expect(row).toContainText(createdName);

  const storefront = await page.context().newPage();
  try {
    await storefront.goto(`${STORE_BEP_NHA}/products/${slug}`, { waitUntil: "domcontentloaded" });
    await expect(storefront.getByRole("heading", { name: createdName })).toBeVisible({
      timeout: 120_000,
    });

    await row.getByTitle("Chỉnh sửa sản phẩm").click();
    await page.waitForURL(/\/admin\/products\/\d+$/, { timeout: 60_000, waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Chỉnh sửa sản phẩm" })).toBeVisible({
      timeout: 120_000,
    });
    await expect(page.locator("#product-name")).toHaveValue(createdName, { timeout: 120_000 });
    await page.locator("#product-name").fill(updatedName);
    const updateResponsePromise = page.waitForResponse(
      (response) =>
        response.request().method() === "PUT" &&
        /^\/api\/admin\/products\/\d+$/.test(new URL(response.url()).pathname),
    );
    await page.getByRole("button", { name: "Lưu thay đổi" }).click();
    await expectResponseStatus(await updateResponsePromise, 200, "PUT /admin/products");
    await page.waitForURL(/\/admin\/products\/?$/, { timeout: 120_000, waitUntil: "domcontentloaded" });

    await page.getByPlaceholder(SEARCH_PLACEHOLDER).fill(stamp);
    await expect(row).toContainText(updatedName, { timeout: 60_000 });

    await storefront.reload({ waitUntil: "domcontentloaded" });
    await expect(storefront.getByRole("heading", { name: updatedName })).toBeVisible({
      timeout: 120_000,
    });

    page.once("dialog", (dialog) => dialog.accept());
    const deleteResponsePromise = page.waitForResponse(
      (response) =>
        response.request().method() === "DELETE" &&
        /^\/api\/admin\/products\/\d+$/.test(new URL(response.url()).pathname),
    );
    await row.getByTitle("Xóa sản phẩm").click();
    await expectResponseStatus(await deleteResponsePromise, 200, "DELETE /admin/products");
    await expect(row).toHaveCount(0, { timeout: 60_000 });

    await storefront.goto(`${STORE_BEP_NHA}/products/${slug}`, { waitUntil: "domcontentloaded" });
    await expect(
      storefront.getByRole("heading", { name: "Không tìm thấy sản phẩm" }),
    ).toBeVisible({ timeout: 120_000 });
  } finally {
    await storefront.close();
  }
});
