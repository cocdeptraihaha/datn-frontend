import { expect, test } from "./support/loopback-test";
import { applyTemplate, previewContent, previewFrame, saveStatus } from "./support/puck";
import { APP, DEMO_USERS, STORE_BEP_NHA, STORE_GOC_SO, loginUser } from "./support/real-e2e";

const FASHION_HEADING = "Phong cách được kể qua từng đường nét";
const DRAFT_BANNER = "Chiến dịch nháp chưa xuất bản";

test("merchant edits a Puck page draft and only the published version reaches the storefront", async ({
  page,
}) => {
  test.setTimeout(600_000);

  await loginUser(page, DEMO_USERS.ownerGocSo);
  await page.waitForURL("**/admin", { timeout: 120_000, waitUntil: "domcontentloaded" });

  const storefront = await page.context().newPage();
  try {
    await page.goto(`${APP}/admin/online-store/pages/home`, { waitUntil: "domcontentloaded" });
    await expect(previewFrame(page)).toBeVisible({ timeout: 120_000 });
    await expect(saveStatus(page)).toHaveText("Đã lưu", { timeout: 60_000 });
    await expect(previewContent(page).getByText(DRAFT_BANNER).first()).toBeVisible({
      timeout: 30_000,
    });

    await storefront.goto(`${STORE_GOC_SO}/`, { waitUntil: "domcontentloaded" });
    await expect(
      storefront.getByRole("heading", { name: "Góc Số", exact: true }).first(),
    ).toBeVisible({ timeout: 120_000 });
    await expect(storefront.getByText(DRAFT_BANNER)).toHaveCount(0);
    await expect(storefront.getByRole("heading", { name: FASHION_HEADING })).toHaveCount(0);

    await applyTemplate(page, "Thời trang");
    await expect(
      previewContent(page).getByRole("heading", { name: FASHION_HEADING }),
    ).toBeVisible({ timeout: 30_000 });

    await storefront.goto(`${STORE_GOC_SO}/`, { waitUntil: "domcontentloaded" });
    await expect(
      storefront.getByRole("heading", { name: "Góc Số", exact: true }).first(),
    ).toBeVisible({ timeout: 120_000 });
    await expect(storefront.getByRole("heading", { name: FASHION_HEADING })).toHaveCount(0);

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(previewFrame(page)).toBeVisible({ timeout: 120_000 });
    await expect(saveStatus(page)).toHaveText("Đã lưu", { timeout: 60_000 });
    await expect(
      previewContent(page).getByRole("heading", { name: FASHION_HEADING }),
    ).toBeVisible({ timeout: 30_000 });

    await page.getByRole("button", { name: "Xuất bản", exact: true }).click();
    await expect(page.getByText("Đã xuất bản trang.")).toBeVisible({ timeout: 30_000 });

    await storefront.goto(`${STORE_GOC_SO}/`, { waitUntil: "domcontentloaded" });
    await expect(
      storefront.getByRole("heading", { name: FASHION_HEADING }),
    ).toBeVisible({ timeout: 120_000 });

    await storefront.goto(`${STORE_BEP_NHA}/`, { waitUntil: "domcontentloaded" });
    await expect(
      storefront.getByRole("heading", { name: "Bếp Nhà", exact: true }).first(),
    ).toBeVisible({ timeout: 120_000 });
    await expect(storefront.getByRole("heading", { name: FASHION_HEADING })).toHaveCount(0);
  } finally {
    await storefront.close();
  }
});
