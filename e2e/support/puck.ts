import { expect, type Frame, type FrameLocator, type Page } from "@playwright/test";

export const saveStatus = (page: Page) => page.locator('span[role="status"][aria-live="polite"]');
export const previewFrame = (page: Page) => page.getByTestId("puck-preview-frame");
export const previewIframe = (page: Page) => previewFrame(page).locator("iframe#preview-frame");
export const previewContent = (page: Page): FrameLocator => previewIframe(page).contentFrame();

export async function expectAutosaved(page: Page) {
  const status = saveStatus(page);
  await expect
    .poll(async () => ((await status.textContent()) ?? "").trim(), { timeout: 10_000 })
    .not.toBe("Đã lưu");
  await expect(status).toHaveText("Đã lưu", { timeout: 30_000 });
}

const overflowTrigger = (page: Page) =>
  page.getByRole("button", { name: "Tùy chọn khác", exact: true });
const overflowMenu = (page: Page) => page.getByRole("group", { name: "Tùy chọn khác" });

export async function openOverflowMenu(page: Page) {
  const trigger = overflowTrigger(page);
  await expect(trigger).toBeVisible();
  if ((await trigger.getAttribute("aria-expanded")) !== "true") {
    await trigger.click();
  }
  const menu = overflowMenu(page);
  await expect(menu).toBeVisible();
  return menu;
}

export async function applyTemplate(page: Page, presetName: string) {
  const panel = page.locator('section[aria-label="Chọn mẫu bố cục"]');
  await page.bringToFront();
  const waitForEditor = async () => {
    await page.waitForLoadState("domcontentloaded");
    await expect(previewFrame(page)).toBeVisible({ timeout: 120_000 });
    await expect(saveStatus(page)).toHaveText("Đã lưu", { timeout: 60_000 });
  };
  const openAndSelect = async () => {
    if (!(await panel.isVisible())) {
      const menu = await openOverflowMenu(page);
      await menu.getByRole("button", { name: "Mẫu bố cục", exact: true }).click();
      await expect(overflowTrigger(page)).toHaveAttribute("aria-expanded", "false");
    }
    await expect(panel).toBeVisible();
    await panel.getByRole("button", { name: new RegExp(presetName) }).first().click();
  };

  await waitForEditor();
  let mainDocumentNavigated = false;
  const onNavigation = (frame: Frame) => {
    if (frame === page.mainFrame()) mainDocumentNavigated = true;
  };
  page.on("framenavigated", onNavigation);
  try {
    try {
      await openAndSelect();
    } catch (error) {
      // Next dev can reload the editor document as a second page first compiles.
      // Re-open only the non-mutating picker when actual navigation was observed;
      // ordinary locator/UI failures still fail. Never replay apply or publish.
      if (!mainDocumentNavigated) throw error;
      await waitForEditor();
      await openAndSelect();
    }
  } finally {
    page.off("framenavigated", onNavigation);
  }
  await panel.getByRole("button", { name: "Dùng mẫu này" }).click();
  await panel.getByRole("button", { name: "Áp dụng mẫu" }).click();
  await expect(panel).toHaveCount(0);
  await expectAutosaved(page);
}

export async function cssThemeVars(page: Page, selector: string) {
  return page.evaluate((targetSelector) => {
    const element = document.querySelector(targetSelector);
    if (!element) return null;
    const styles = getComputedStyle(element);
    return {
      primary: styles.getPropertyValue("--tenant-primary").trim().toLowerCase(),
      background: styles.getPropertyValue("--tenant-background").trim().toLowerCase(),
    };
  }, selector);
}
