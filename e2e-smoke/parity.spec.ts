import fs from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

const PLATFORM = "http://platform.localhost:18350";
const PASSWORD = process.env.E2E_DEMO_PASSWORD ?? "E2e-Demo-Pass-123456";
const SUPER_ADMIN = "superadmin@demo.example.invalid";
const RUN_ID = Date.now().toString(36);

type JsonList<T> = { data?: T[]; meta?: unknown };
type JsonEntity<T> = { data?: T; message?: string };

type PlatformUser = {
  id: number;
  name?: string | null;
  email?: string | null;
  [key: string]: unknown;
};

type PlatformApp = {
  id: number;
  name: string;
  client_id: string;
  scopes: string | null;
  redirect_uri: string;
  is_active: boolean;
  installations_count: number;
  [key: string]: unknown;
};

type PlatformInvoice = {
  id: number;
  invoice_number: string;
  [key: string]: unknown;
};

async function loginAsSuperAdmin(page: Page) {
  await page.goto(`${PLATFORM}/auth/login?switch=1`);
  await expect(page.locator("#email")).toBeVisible({ timeout: 120_000 });
  await page.locator("#email").fill(SUPER_ADMIN);
  await page.locator("#password").fill(PASSWORD);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(`${PLATFORM}/superadmin`, { timeout: 120_000 });
  await expect(
    page.getByRole("heading", { name: "Tổng quan nền tảng", exact: true }),
  ).toBeVisible({ timeout: 120_000 });
}

async function getToken(page: Page): Promise<string> {
  const token = await page.evaluate(() => localStorage.getItem("access_token"));
  expect(token).toBeTruthy();
  return token as string;
}

type ApiResult = {
  status: number;
  contentType: string;
  contentDisposition: string;
  body: string;
  binaryPrefix: string;
  byteLength: number;
};

function platformRequest(
  page: Page,
  method: string,
  apiPath: string,
  token: string,
  payload?: unknown,
  accept = "application/json",
): Promise<ApiResult> {
  return page.evaluate(
    async ({ method, apiPath, token, payload, accept }) => {
      const headers: Record<string, string> = { Accept: accept };
      if (token) headers.Authorization = `Bearer ${token}`;
      const init: RequestInit = { method, headers };
      if (payload !== undefined) {
        headers["Content-Type"] = "application/json";
        init.body = JSON.stringify(payload);
      }
      const response = await fetch(
        `http://platform.localhost:18000/api${apiPath}`,
        init,
      );
      const contentType = response.headers.get("content-type") ?? "";
      const contentDisposition =
        response.headers.get("content-disposition") ?? "";

      if (contentType.toLowerCase().includes("application/pdf")) {
        const bytes = new Uint8Array(await response.arrayBuffer());
        let binaryPrefix = "";
        for (const byte of bytes.slice(0, 5))
          binaryPrefix += String.fromCharCode(byte);
        return {
          status: response.status,
          contentType,
          contentDisposition,
          body: "",
          binaryPrefix,
          byteLength: bytes.byteLength,
        };
      }

      const text = await response.text();
      return {
        status: response.status,
        contentType,
        contentDisposition,
        body: text,
        binaryPrefix: "",
        byteLength: text.length,
      };
    },
    { method, apiPath, token, payload, accept },
  );
}

test.describe.configure({ mode: "serial" });

test("superadmin creates and updates a test user through the portal", async ({
  page,
}) => {
  await loginAsSuperAdmin(page);

  await page.getByRole("link", { name: "Tài khoản", exact: true }).click();
  await expect(page).toHaveURL(`${PLATFORM}/superadmin/users`);
  await expect(
    page.getByRole("heading", { name: "Tài khoản", exact: true }),
  ).toBeVisible({
    timeout: 60_000,
  });

  const email = `parity.user.${RUN_ID}@demo.example.invalid`;
  const createName = `Parity User ${RUN_ID}`;
  const updateName = `Parity User Updated ${RUN_ID}`;
  const initialPassword = "E2e-Parity-Pass-123456";
  const updatedPassword = "E2e-Parity-Pass-654321";

  await page
    .getByRole("button", { name: "Tạo tài khoản", exact: true })
    .click();
  const createDialog = page.getByRole("dialog");
  await expect(
    createDialog.getByRole("heading", { name: "Tạo tài khoản", exact: true }),
  ).toBeVisible();
  await createDialog.locator("#user-account-name").fill(createName);
  await createDialog.locator("#user-account-email").fill(email);
  await createDialog.locator("#user-account-password").fill(initialPassword);
  await createDialog
    .locator("#user-account-password-confirmation")
    .fill(initialPassword);
  await createDialog
    .getByRole("button", { name: "Tạo tài khoản", exact: true })
    .click();
  await expect(createDialog).toBeHidden({ timeout: 30_000 });

  await page.locator("#user-search").fill(email);
  const row = page.locator("tr", { hasText: email });
  await expect(row).toBeVisible({ timeout: 60_000 });
  await expect(row).toContainText(createName);

  const token = await getToken(page);
  const listRes = await platformRequest(
    page,
    "GET",
    `/superadmin/users?search=${encodeURIComponent(email)}&per_page=10`,
    token,
  );
  expect(listRes.status).toBe(200);
  const listJson = JSON.parse(listRes.body) as JsonList<PlatformUser>;
  expect(Array.isArray(listJson.data)).toBe(true);
  const created = (listJson.data ?? []).find((item) => item.email === email);
  expect(created?.id).toBeTruthy();
  expect(created?.name).toBe(createName);
  expect(listRes.body).not.toContain(initialPassword);
  expect(created).not.toHaveProperty("password");

  await row.getByRole("button", { name: "Sửa", exact: true }).click();
  const editDialog = page.getByRole("dialog");
  await expect(
    editDialog.getByRole("heading", {
      name: "Chỉnh sửa tài khoản",
      exact: true,
    }),
  ).toBeVisible();
  await expect(editDialog.locator("#user-account-email")).toHaveValue(email);
  await editDialog.locator("#user-account-name").fill(updateName);
  await editDialog.locator("#user-account-password").fill(updatedPassword);
  await editDialog
    .locator("#user-account-password-confirmation")
    .fill(updatedPassword);
  await editDialog
    .getByRole("button", { name: "Lưu thay đổi", exact: true })
    .click();
  await expect(editDialog).toBeHidden({ timeout: 30_000 });

  await expect(row).toContainText(updateName, { timeout: 60_000 });

  const updatedRes = await platformRequest(
    page,
    "GET",
    `/superadmin/users?search=${encodeURIComponent(email)}&per_page=10`,
    token,
  );
  expect(updatedRes.status).toBe(200);
  const updatedJson = JSON.parse(updatedRes.body) as JsonList<PlatformUser>;
  const updatedUser = (updatedJson.data ?? []).find(
    (item) => item.id === created?.id,
  );
  expect(updatedUser?.name).toBe(updateName);
  expect(updatedUser?.email).toBe(email);
  expect(updatedRes.body).not.toContain(updatedPassword);
});

test("superadmin creates, edits, deletes an app without exposing client_secret and gets 409 when installed", async ({
  page,
}) => {
  await loginAsSuperAdmin(page);

  await page.getByRole("link", { name: "Ứng dụng", exact: true }).click();
  await expect(page).toHaveURL(`${PLATFORM}/superadmin/apps`);
  await expect(
    page.getByRole("heading", { name: "Ứng dụng", exact: true }),
  ).toBeVisible({
    timeout: 60_000,
  });

  const appName = `Parity App ${RUN_ID}`;
  const updatedName = `Parity App Updated ${RUN_ID}`;
  const clientId = `parity-client-${RUN_ID}`;
  const secret = `ParitySecret-${RUN_ID}-write-only`;
  const redirectUri = `https://parity.example.invalid/callback/${RUN_ID}`;
  const scopes = "orders.read products.read";

  await page.getByRole("button", { name: "Tạo ứng dụng", exact: true }).click();
  const createDialog = page.getByRole("dialog");
  await expect(
    createDialog.getByRole("heading", { name: "Tạo ứng dụng", exact: true }),
  ).toBeVisible();
  await createDialog.locator("#app-name").fill(appName);
  await createDialog.locator("#app-client-id").fill(clientId);
  await createDialog.locator("#app-client-secret").fill(secret);
  await createDialog.locator("#app-redirect-uri").fill(redirectUri);
  await createDialog.locator("#app-scopes").fill(scopes);
  await expect(createDialog.getByLabel(/Đang bật/)).toBeChecked();
  await createDialog
    .getByRole("button", { name: "Tạo ứng dụng", exact: true })
    .click();
  await expect(createDialog).toBeHidden({ timeout: 30_000 });

  const row = page.locator("tr", { hasText: appName });
  await expect(row).toBeVisible({ timeout: 60_000 });
  await expect(row).toContainText(clientId);
  await expect(row).not.toContainText(secret);

  const token = await getToken(page);
  const listRes = await platformRequest(
    page,
    "GET",
    `/superadmin/apps?search=${encodeURIComponent(clientId)}&page=1`,
    token,
  );
  expect(listRes.status).toBe(200);
  const listJson = JSON.parse(listRes.body) as JsonList<PlatformApp>;
  expect(Array.isArray(listJson.data)).toBe(true);
  expect(
    (listJson.meta as { current_page?: number } | undefined)?.current_page,
  ).toBe(1);
  const app = (listJson.data ?? []).find((item) => item.client_id === clientId);
  expect(app?.id).toBeTruthy();
  for (const field of [
    "id",
    "name",
    "client_id",
    "scopes",
    "redirect_uri",
    "is_active",
    "installations_count",
  ]) {
    expect(app).toHaveProperty(field);
  }
  expect(app?.name).toBe(appName);
  expect(app?.scopes).toBe(scopes);
  expect(app?.redirect_uri).toBe(redirectUri);
  expect(app?.is_active).toBe(true);
  expect(app?.installations_count).toBe(0);
  expect(app).not.toHaveProperty("client_secret");
  expect(listRes.body).not.toContain(secret);
  expect(listRes.body).not.toContain("client_secret");

  const detailRes = await platformRequest(
    page,
    "GET",
    `/superadmin/apps/${app?.id}`,
    token,
  );
  expect(detailRes.status).toBe(200);
  const detailJson = JSON.parse(detailRes.body) as JsonEntity<PlatformApp>;
  expect(detailJson.data?.id).toBe(app?.id);
  expect(detailJson.data).not.toHaveProperty("client_secret");
  expect(detailRes.body).not.toContain(secret);

  const detailResponse = page.waitForResponse(
    (response) =>
      response.request().method() === "GET" &&
      response.url().includes(`/superadmin/apps/${app?.id}`) &&
      !response.url().includes("?"),
  );
  await row.getByRole("button", { name: "Sửa", exact: true }).click();
  await detailResponse;
  const editDialog = page.getByRole("dialog");
  await expect(
    editDialog.getByRole("heading", {
      name: "Chỉnh sửa ứng dụng",
      exact: true,
    }),
  ).toBeVisible();
  await expect(editDialog.locator("#app-name")).toHaveValue(appName);
  await expect(editDialog.locator("#app-client-secret")).toHaveValue("");
  await editDialog.locator("#app-name").fill(updatedName);
  await editDialog.getByLabel(/Đang bật/).uncheck();
  await editDialog
    .getByRole("button", { name: "Lưu thay đổi", exact: true })
    .click();
  await expect(editDialog).toBeHidden({ timeout: 30_000 });

  const updatedRow = page.locator("tr", { hasText: updatedName });
  await expect(updatedRow).toBeVisible({ timeout: 60_000 });
  await expect(updatedRow).toContainText("Đang tắt");

  const afterRes = await platformRequest(
    page,
    "GET",
    `/superadmin/apps/${app?.id}`,
    token,
  );
  expect(afterRes.status).toBe(200);
  const afterJson = JSON.parse(afterRes.body) as JsonEntity<PlatformApp>;
  expect(afterJson.data?.name).toBe(updatedName);
  expect(afterJson.data?.is_active).toBe(false);
  expect(afterJson.data).not.toHaveProperty("client_secret");
  expect(afterRes.body).not.toContain(secret);

  await updatedRow.getByRole("button", { name: "Xóa", exact: true }).click();
  const deleteDialog = page.getByRole("dialog");
  await expect(
    deleteDialog.getByRole("heading", { name: "Xóa ứng dụng", exact: true }),
  ).toBeVisible();
  await deleteDialog
    .getByRole("button", { name: "Xóa ứng dụng", exact: true })
    .click();
  await expect(deleteDialog).toBeHidden({ timeout: 30_000 });
  await expect(updatedRow).toHaveCount(0, { timeout: 60_000 });

  const deletedRes = await platformRequest(
    page,
    "GET",
    `/superadmin/apps/${app?.id}`,
    token,
  );
  expect(deletedRes.status).toBe(404);

  const installedClientId = `parity-installed-${RUN_ID}`;
  const installedSecret = `ParityInstalledSecret-${RUN_ID}`;
  const installedCreate = await platformRequest(
    page,
    "POST",
    "/superadmin/apps",
    token,
    {
      name: `Parity Installed App ${RUN_ID}`,
      client_id: installedClientId,
      client_secret: installedSecret,
      scopes: "orders.read",
      redirect_uri: "https://parity.example.invalid/installed",
    },
  );
  expect(installedCreate.status).toBe(201);
  const installedJson = JSON.parse(
    installedCreate.body,
  ) as JsonEntity<PlatformApp>;
  const installedId = installedJson.data?.id;
  expect(installedId).toBeTruthy();
  expect(installedJson.data).not.toHaveProperty("client_secret");
  expect(installedCreate.body).not.toContain(installedSecret);
  expect(installedCreate.body).not.toContain("client_secret");

  const installRes = await platformRequest(page, "POST", "/apps/install", "", {
    client_id: installedClientId,
    client_secret: installedSecret,
    tenant_id: "bep-nha",
  });
  expect(installRes.status).toBe(200);

  const blockedDelete = await platformRequest(
    page,
    "DELETE",
    `/superadmin/apps/${installedId}`,
    token,
  );
  expect(blockedDelete.status).toBe(409);

  const blockedDetail = await platformRequest(
    page,
    "GET",
    `/superadmin/apps/${installedId}`,
    token,
  );
  expect(blockedDetail.status).toBe(200);
  const blockedDetailJson = JSON.parse(
    blockedDetail.body,
  ) as JsonEntity<PlatformApp>;
  expect(blockedDetailJson.data?.installations_count).toBeGreaterThanOrEqual(1);
  expect(blockedDetail.body).not.toContain(installedSecret);
  expect(blockedDetail.body).not.toContain("client_secret");
});

test("superadmin downloads invoice PDF through the portal with a real PDF signature", async ({
  page,
}) => {
  await loginAsSuperAdmin(page);

  await page
    .getByRole("link", { name: "Hóa đơn nền tảng", exact: true })
    .click();
  await expect(page).toHaveURL(`${PLATFORM}/superadmin/invoices`);
  await expect(
    page.getByRole("heading", { name: "Hóa đơn nền tảng", exact: true }),
  ).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText("DEMO-INV-BEP-0001").first()).toBeVisible({
    timeout: 60_000,
  });

  const token = await getToken(page);
  const listRes = await platformRequest(
    page,
    "GET",
    "/superadmin/invoices?per_page=50",
    token,
  );
  expect(listRes.status).toBe(200);
  const listJson = JSON.parse(listRes.body) as JsonList<PlatformInvoice>;
  expect(Array.isArray(listJson.data)).toBe(true);
  const invoice = (listJson.data ?? []).find(
    (item) => item.invoice_number === "DEMO-INV-BEP-0001",
  );
  expect(invoice?.id).toBeTruthy();

  const pdfButton = page.getByRole("button", {
    name: "Tải PDF hóa đơn DEMO-INV-BEP-0001",
    exact: true,
  });
  await expect(pdfButton).toBeVisible({ timeout: 60_000 });
  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 60_000 }),
    pdfButton.click(),
  ]);
  expect(download.suggestedFilename()).toBe("DEMO-INV-BEP-0001.pdf");
  const filePath = await download.path();
  expect(filePath).toBeTruthy();
  const downloaded = await fs.readFile(filePath as string);
  expect(downloaded.length).toBeGreaterThan(100);
  expect(downloaded.subarray(0, 5).toString("latin1")).toBe("%PDF-");

  const binaryRes = await platformRequest(
    page,
    "GET",
    `/superadmin/invoices/${invoice?.id}/pdf`,
    token,
    undefined,
    "application/pdf",
  );
  expect(binaryRes.status).toBe(200);
  expect(binaryRes.contentType).toContain("application/pdf");
  expect(binaryRes.binaryPrefix).toBe("%PDF-");
  expect(binaryRes.byteLength).toBeGreaterThan(100);

  const anonymousRes = await platformRequest(
    page,
    "GET",
    `/superadmin/invoices/${invoice?.id}/pdf`,
    "",
  );
  expect(anonymousRes.status).toBe(401);
});
