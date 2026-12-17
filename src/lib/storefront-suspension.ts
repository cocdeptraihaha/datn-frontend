export type StorefrontSuspensionNotice = {
  code?: string | null;
  message?: string | null;
  reason?: string | null;
  support_email?: string | null;
  suspended_at?: string | null;
  suspension_until?: string | null;
};

let currentNotice: StorefrontSuspensionNotice | null = null;
const listeners = new Set<() => void>();

const emit = () => {
  for (const listener of listeners) listener();
};

const normalizeNotice = (notice: StorefrontSuspensionNotice): StorefrontSuspensionNotice => ({
  code: notice.code || "tenant_suspended",
  message: typeof notice.message === "string" ? notice.message.trim() || null : null,
  reason: typeof notice.reason === "string" ? notice.reason.trim() || null : null,
  support_email:
    typeof notice.support_email === "string" ? notice.support_email.trim() || null : null,
  suspended_at: notice.suspended_at ?? null,
  suspension_until: notice.suspension_until ?? null,
});

export const notifyStorefrontSuspended = (notice: StorefrontSuspensionNotice): void => {
  currentNotice = normalizeNotice(notice);
  emit();
};

export const clearStorefrontSuspension = (): void => {
  if (currentNotice === null) return;
  currentNotice = null;
  emit();
};

export const getStorefrontSuspensionNotice = (): StorefrontSuspensionNotice | null =>
  currentNotice;

export const subscribeStorefrontSuspension = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const extractTenantSuspendedNotice = (error: unknown): StorefrontSuspensionNotice | null => {
  const response = (error as {
    response?: { status?: number; data?: Record<string, unknown> };
  } | null)?.response;
  const data = response?.data;
  if (!data) return null;
  if (response?.status !== 423 && data.code !== "tenant_suspended") return null;
  if (data.code !== "tenant_suspended" && response?.status !== 423) return null;

  return normalizeNotice({
    code: typeof data.code === "string" ? data.code : "tenant_suspended",
    message: typeof data.message === "string" ? data.message : null,
    reason: typeof data.reason === "string" ? data.reason : null,
    support_email: typeof data.support_email === "string" ? data.support_email : null,
    suspended_at: typeof data.suspended_at === "string" ? data.suspended_at : null,
    suspension_until: typeof data.suspension_until === "string" ? data.suspension_until : null,
  });
};

export const notifyStorefrontSuspensionFromError = (error: unknown): boolean => {
  const notice = extractTenantSuspendedNotice(error);
  if (!notice) return false;
  notifyStorefrontSuspended(notice);
  return true;
};
