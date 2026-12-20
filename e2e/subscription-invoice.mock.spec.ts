import { mkdir } from "node:fs/promises";
import path from "node:path";
import { expect, test, type Page, type Request } from "@playwright/test";
import {
  MOCK_MERCHANT_TOKEN,
  mockSessionMeta,
  seedMockSession,
} from "./support/mock-auth";
import { MOCK_API_ORIGIN, MOCK_APP_ORIGIN, mockApiRoute } from "./support/mock-env";

const TENANT_ID = "demo-shop";
const TENANT_NAME = "Demo Shop";
const INVOICE_ID = 42;
const INVOICE_NUMBER = "INV-E2E-202612-001";
const MERCHANT_TOKEN = MOCK_MERCHANT_TOKEN;
const APP = MOCK_APP_ORIGIN;
const apiRoute = mockApiRoute;
const EVIDENCE_DIR = process.env.E2E_BILLING_EVIDENCE_DIR?.trim() ?? "";
const SAMPLE_QR_DATA_URI = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAALQAAAC0CAYAAAA9zQYyAAAAAklEQVR4AewaftIAAAOOSURBVO3B0XHjWAADQQDF/FPGOYB7+qBF2cZOt/tFwIgIGBIBQyJgSAQMiYAhETAkAoZEwJAIGBIBQyJgSAQMiYAhETDk0jfY1oK2eoJt3dFWd9nWgra6IwKGRMCQCBgSAUMiYEgEDLn0kLb6TWzr09rqxLY+ra1+E9t6twgYEgFDImBIBAyJgCERMOTSD7CtJ7TVu9nWK211R1ud2NYrbfVutvWEtvqkCBgSAUMiYEgEDImAIREw5BJ+nbbCPREwJAKGRMCQCBgSAUMiYEgEDLmEx9jWE9oK/y8ChkTAkAgYEgFDImBIBAy59APaaoVtnbTVHbb1aW21IAKGRMCQCBgSAUMiYEgEDLn0ENv6F7TViW2dtNWn2da6CBgSAUMiYEgEDImAIREwxP0iHNnWb9NW+H8RMCQChkTAkAgYEgFDImDIpW+wrZO2OrGt36StTtrqFdu6o61ObOsu2/pN2uqTImBIBAyJgCERMCQChkTAkAgYcukb2urT2uqTbOuutvor2urEtp5gWydtdUcEDImAIREwJAKGRMCQCBhy6Rts6462OrGtJ9jWHW31BNs6aasntNW7tdUrtnXSVu8WAUMiYEgEDImAIREwJAKGXPqGtjqxrSfY1klbnbTVp9nWSVv962zrpK3uiIAhETAkAoZEwJAIGBIBQy49pK1ObOukrZ5gW3e01RNs66StXrGtk7Y6sa072uqviIAhETAkAoZEwJAIGBIBQyJgiPtFOLKtV9rqxLae0FafZFsnbfWbRMCQCBgSAUMiYEgEDImAIe4X3WRbC9rqLts6aas7bOuutrrDtk7a6i7bOmmrd4uAIREwJAKGRMCQCBgSAUMuPaStfhPbusO2XmmrE9v6K9rqxLZO2uou2zppqzsiYEgEDImAIREwJAKGRMCQSz/Atp7QVn9FW53Y1ittdWJb79ZWT2ird4uAIREwJAKGRMCQCBgSAUMu4Vts66StnmBbJ211YlsnbXViWydt9UpbfVIEDImAIREwJAKGRMCQCBhyCd/SVie2dUdbfZptLYiAIREwJAKGRMCQCBgSAUMiYMilH9BWf0VbPaGt/nW2ddJWd0TAkAgYEgFDImBIBAyJgCGXHmJbC2zrlbY6aasT2zppq39BW71bBAyJgCERMCQChkTAkAgY4n4RMCIChkTAkAgYEgFDImBIBAyJgCERMCQChkTAkAgYEgFDImDIfwNRAll5V05hAAAAAElFTkSuQmCC";

const pendingInvoice = {
  id: INVOICE_ID,
  invoice_number: INVOICE_NUMBER,
  tenant_id: TENANT_ID,
  plan_id: 1,
  subtotal: "250000.00",
  discount_amount: "0.00",
  amount: "250000.00",
  refunded_amount: "0.00",
  currency: "VND",
  coupon_code: null,
  status: "pending",
  environment: "sandbox",
  expires_at: "2030-12-31T10:00:00Z",
  paid_at: null,
  created_at: "2026-12-20T09:00:00Z",
  billing_start: "2026-12-20",
  billing_end: "2027-01-20",
  can_simulate: true,
  can_download_pdf: false,
  plan: { id: 1, name: "Starter" },
  tenant: { id: TENANT_ID, name: TENANT_NAME },
  payment_instructions_available: true,
  payment_instructions: {
    environment: "sandbox",
    amount: "250000.00",
    currency: "VND",
    reference: INVOICE_NUMBER,
    expires_at: "2030-12-31T10:00:00Z",
    qr_url: SAMPLE_QR_DATA_URI,
    transfer_content: INVOICE_NUMBER,
    note: "Chuyển khoản đúng số tiền và nội dung.",
    bank: {
      bank_bin: "970422",
      bank_name: "Ngân hàng Demo E2E",
      account_number: "0000000001",
      account_holder: "DATN E2E",
    },
  },
  reconciliation: null,
};

const paidInvoice = {
  ...pendingInvoice,
  status: "paid",
  paid_at: "2026-12-20T10:15:00Z",
  can_simulate: false,
  can_download_pdf: true,
  payment_instructions: null,
  payment_instructions_available: null,
};

type CapturedRequest = {
  method: string;
  url: string;
  headers: Record<string, string>;
  postData: string | null;
};

type Gate = {
  promise: Promise<void>;
  release: () => void;
};

type BillingState = {
  paid: boolean;
  detailRequests: CapturedRequest[];
  simulateRequests: CapturedRequest[];
  pdfRequests: CapturedRequest[];
  simulateGate: Gate | null;
};

const createBillingState = (): BillingState => ({
  paid: false,
  detailRequests: [],
  simulateRequests: [],
  pdfRequests: [],
  simulateGate: null,
});

const createGate = (): Gate => {
  let release = () => {};
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, release };
};

const capture = (request: Request): CapturedRequest => ({
  method: request.method(),
  url: request.url(),
  headers: request.headers(),
  postData: request.postData(),
});

const seedMerchantSession = (page: Page) =>
  seedMockSession(page, { token: MERCHANT_TOKEN });

const expectQrLoaded = async (page: Page) => {
  const qr = page.getByAltText("Mã VietQR sandbox cho hóa đơn");
  await expect(qr).toBeVisible();
  await expect
    .poll(() => qr.evaluate((element) => (element as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);
};

const expectPendingSandboxCopy = async (page: Page) => {
  await expect(page.getByRole("heading", { name: "Thanh toán mô phỏng" })).toBeVisible();
  await expect(
    page.getByText("Dùng nút Giả lập thanh toán hoặc mã QR thử nghiệm bên dưới.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByText("Chỉ dùng để thử nghiệm. Không chuyển tiền thật.", { exact: true }),
  ).toBeVisible();
};

const captureInvoiceEvidence = async (page: Page, fileName: string) => {
  if (!EVIDENCE_DIR) return;
  const viewport = page.viewportSize();
  try {
    if (viewport) {
      const neededHeight = await page.evaluate(() => {
        const main = document.querySelector("main");
        const header = document.querySelector("header");
        if (!main) return window.innerHeight;
        const headerHeight = header ? header.getBoundingClientRect().height : 0;
        return Math.ceil(main.scrollHeight + headerHeight + 24);
      });
      if (neededHeight > viewport.height) {
        await page.setViewportSize({ width: viewport.width, height: neededHeight });
      }
    }
    await mkdir(EVIDENCE_DIR, { recursive: true });
    await page.screenshot({ path: path.join(EVIDENCE_DIR, fileName), fullPage: true });
  } finally {
    if (viewport) {
      await page.setViewportSize(viewport);
    }
  }
};

const installBillingMocks = async (page: Page, state: BillingState) => {
  await page.route(apiRoute("/auth/me"), (route) =>
    route.fulfill({
      json: {
        data: {
          id: 1,
          name: "Demo Owner",
          email: "owner@example.test",
          is_super_admin: false,
          tenants: [
            {
              id: TENANT_ID,
              domains: [{ domain: "demo-shop.localhost" }],
              pivot: { role: "owner" },
            },
          ],
        },
        meta: mockSessionMeta(),
      },
    }),
  );

  await page.route(apiRoute("/admin/access-context"), (route) =>
    route.fulfill({
      json: {
        data: {
          tenant: TENANT_ID,
          name: TENANT_NAME,
          domain: "demo-shop.localhost",
          role: "owner",
          permissions: ["*"],
          stores: [
            {
              id: TENANT_ID,
              name: TENANT_NAME,
              domain: "demo-shop.localhost",
              role: "owner",
              groups: null,
            },
          ],
          tenant_status: "active",
          can_write: true,
        },
      },
    }),
  );

  await page.route(apiRoute("/subscription"), (route) =>
    route.fulfill({
      json: {
        data: {
          status: "active",
          plan: { id: 1, name: "Starter" },
          is_trial: false,
          trial_ends_at: null,
          ends_at: "2027-01-20T00:00:00Z",
        },
      },
    }),
  );

  await page.route(apiRoute("/admin/order-notifications"), (route) =>
    route.fulfill({
      json: {
        data: [],
        meta: { current_page: 1, last_page: 1, per_page: 5, total: 0, unread_count: 0 },
      },
    }),
  );

  await page.route(apiRoute(`/subscription/invoices/${INVOICE_ID}`), (route) => {
    state.detailRequests.push(capture(route.request()));
    return route.fulfill({ json: { data: state.paid ? paidInvoice : pendingInvoice } });
  });

  await page.route(apiRoute(`/subscription/invoices/${INVOICE_ID}/simulate`), async (route) => {
    state.simulateRequests.push(capture(route.request()));
    if (state.simulateGate) {
      await state.simulateGate.promise;
    }
    return route.fulfill({
      status: 202,
      json: {
        data: {
          invoice_id: INVOICE_ID,
          accepted: true,
          duplicate: false,
          simulation_state: "accepted",
          simulation_reference: "SIM-E2E-001",
        },
      },
    });
  });

  await page.route(apiRoute(`/subscription/invoices/${INVOICE_ID}/pdf`), (route) => {
    state.pdfRequests.push(capture(route.request()));
    return route.fulfill({
      status: 200,
      contentType: "application/pdf",
      headers: {
        "content-disposition": `attachment; filename="${INVOICE_NUMBER}.pdf"`,
      },
      body: Buffer.from("%PDF-1.4\n% E2E fake invoice\n%%EOF\n", "utf8"),
    });
  });
};

test("merchant sends simulate, stays pending until status confirms, then sees paid and downloads the PDF", async ({
  page,
}) => {
  const state = createBillingState();
  await seedMerchantSession(page);
  await installBillingMocks(page, state);

  await page.goto(`${APP}/admin/subscription/invoices/${INVOICE_ID}`);

  await expect(page.getByRole("heading", { level: 1, name: "Hóa đơn dịch vụ" })).toBeVisible();
  await expect(page.getByText(INVOICE_NUMBER).first()).toBeVisible();
  await expect(page.getByText("Chờ thanh toán", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Sandbox", { exact: true }).first()).toBeVisible();
  await expectPendingSandboxCopy(page);
  await expect(page.getByText("Ngân hàng Demo E2E (970422)")).toBeVisible();
  await expect(page.getByText("DATN E2E")).toBeVisible();
  await expectQrLoaded(page);
  await expect(page.getByText("Thanh toán thành công")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Tải PDF" })).toHaveCount(0);
  expect(state.detailRequests.length).toBeGreaterThanOrEqual(1);
  expect(state.detailRequests[0].method).toBe("GET");
  expect(state.detailRequests[0].url).toBe(
    `${MOCK_API_ORIGIN}/subscription/invoices/${INVOICE_ID}`,
  );
  expect(state.detailRequests[0].headers["x-tenant-id"]).toBe(TENANT_ID);
  expect(state.detailRequests[0].headers["authorization"]).toBe(`Bearer ${MERCHANT_TOKEN}`);

  await captureInvoiceEvidence(page, "desktop-pending.png");

  const gate = createGate();
  state.simulateGate = gate;

  await page.getByRole("button", { name: "Giả lập thanh toán" }).click();
  await expect.poll(() => state.simulateRequests.length).toBe(1);

  const simulateRequest = state.simulateRequests[0];
  expect(simulateRequest.method).toBe("POST");
  expect(simulateRequest.url).toBe(
    `${MOCK_API_ORIGIN}/subscription/invoices/${INVOICE_ID}/simulate`,
  );
  expect(simulateRequest.headers["x-tenant-id"]).toBe(TENANT_ID);
  expect(simulateRequest.headers["authorization"]).toBe(`Bearer ${MERCHANT_TOKEN}`);
  expect(simulateRequest.postData ?? "").toBe("");

  await expect(page.getByRole("button", { name: "Đang gửi yêu cầu…" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Đang gửi yêu cầu…" })).toBeDisabled();
  await expect(page.getByText("Thanh toán thành công")).toHaveCount(0);
  await expect(page.getByText("Chờ thanh toán", { exact: true }).first()).toBeVisible();
  await expectPendingSandboxCopy(page);

  const detailRequestsBeforeConfirmation = state.detailRequests.length;
  const refetchAfterSimulate = page.waitForResponse(
    (response) =>
      response.request().method() === "GET" &&
      response.url() === `${MOCK_API_ORIGIN}/subscription/invoices/${INVOICE_ID}`,
  );
  gate.release();
  expect((await refetchAfterSimulate).status()).toBe(200);

  await expect.poll(() => state.detailRequests.length).toBeGreaterThan(
    detailRequestsBeforeConfirmation,
  );
  await expect(page.getByText("Thanh toán thành công")).toHaveCount(0);
  await expect(page.getByText("Chờ thanh toán", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Giả lập thanh toán" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Đang chờ xác nhận…" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Đang chờ xác nhận…" })).toBeDisabled();
  await expect(
    page.getByText("Hóa đơn chỉ chuyển sang đã thanh toán khi hệ thống xác nhận.", {
      exact: true,
    }),
  ).toBeVisible();
  expect(state.simulateRequests).toHaveLength(1);

  state.paid = true;
  const paidDetailResponse = page.waitForResponse(
    (response) =>
      response.request().method() === "GET" &&
      response.url() === `${MOCK_API_ORIGIN}/subscription/invoices/${INVOICE_ID}`,
  );
  await page.getByRole("button", { name: "Làm mới" }).click();
  expect((await paidDetailResponse).status()).toBe(200);

  await expect(page.getByText("Thanh toán thành công")).toBeVisible();
  await expect(page.getByText("Đã thanh toán", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Hóa đơn đã thanh toán" })).toBeVisible();
  await expect(
    page.getByText("Hệ thống đã xác nhận thanh toán sandbox cho hóa đơn này.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.getByText(/đã được xác nhận thanh toán\./)).toBeVisible();
  await expect(page.getByRole("button", { name: "Giả lập thanh toán" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "In hóa đơn" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Tải PDF" })).toBeVisible();

  await captureInvoiceEvidence(page, "desktop-paid.png");

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Tải PDF" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe(`${INVOICE_NUMBER}.pdf`);
  await expect.poll(() => state.pdfRequests.length).toBe(1);

  const pdfRequest = state.pdfRequests[0];
  expect(pdfRequest.method).toBe("GET");
  expect(pdfRequest.url).toBe(
    `${MOCK_API_ORIGIN}/subscription/invoices/${INVOICE_ID}/pdf`,
  );
  expect(pdfRequest.headers["x-tenant-id"]).toBe(TENANT_ID);
  expect(pdfRequest.headers["authorization"]).toBe(`Bearer ${MERCHANT_TOKEN}`);
  expect(
    state.detailRequests.every(
      (request) =>
        request.headers["x-tenant-id"] === TENANT_ID &&
        request.headers["authorization"] === `Bearer ${MERCHANT_TOKEN}`,
    ),
  ).toBe(true);
});

test("renders the pending service invoice on a mobile viewport", async ({ page }) => {
  const state = createBillingState();
  await page.setViewportSize({ width: 390, height: 844 });
  await seedMerchantSession(page);
  await installBillingMocks(page, state);

  await page.goto(`${APP}/admin/subscription/invoices/${INVOICE_ID}`);

  await expect(page.getByRole("heading", { level: 1, name: "Hóa đơn dịch vụ" })).toBeVisible();
  await expect(page.getByText(INVOICE_NUMBER).first()).toBeVisible();
  await expect(page.getByText("Chờ thanh toán", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Sandbox", { exact: true }).first()).toBeVisible();
  await expectPendingSandboxCopy(page);
  await expectQrLoaded(page);
  await expect(page.getByRole("button", { name: "Giả lập thanh toán" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Tải PDF" })).toHaveCount(0);
  await expect(page.getByText("Thanh toán thành công")).toHaveCount(0);

  await captureInvoiceEvidence(page, "mobile-pending.png");
});
