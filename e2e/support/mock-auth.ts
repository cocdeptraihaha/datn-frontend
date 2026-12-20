import type { Page } from "@playwright/test";

const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

export const mockSanctumToken = (id: number, seed: string) =>
  `${id}|${seed.padEnd(40, "0").slice(0, 40)}`;

export const MOCK_MERCHANT_TOKEN = mockSanctumToken(1, "e2eMerchantSession");
export const MOCK_STAFF_TOKEN = mockSanctumToken(2, "e2eStaffSession");
export const MOCK_CUSTOMER_TOKEN = mockSanctumToken(4, "e2eCustomerSession");
export const MOCK_SUPERADMIN_TOKEN = mockSanctumToken(3, "e2eSuperAdminSession");

export const mockSessionExpiresAt = (from = Date.now()) =>
  new Date(from + SESSION_TTL_MS).toISOString();

export const mockSessionMeta = (extra: Record<string, unknown> = {}) => ({
  expires_at: mockSessionExpiresAt(),
  ...extra,
});

export async function seedMockSession(
  page: Page,
  options: { token: string; tenantId?: string | null },
) {
  const { token, tenantId = null } = options;

  await page.addInitScript(
    ({ token: storedToken, tenantId: storedTenantId }) => {
      window.localStorage.setItem("access_token", storedToken);
      if (storedTenantId) {
        window.localStorage.setItem("tenant_id", storedTenantId);
      }
    },
    { token, tenantId },
  );
}
