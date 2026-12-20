import { unwrapMeta } from "@/lib/apiEnvelope";

export const ACCESS_TOKEN_KEY = "access_token";
export const TENANT_ID_KEY = "tenant_id";

const LOGIN_PATH = "/auth/login";

export const readAccessToken = (): string | null => {
  if (typeof window === "undefined") return null;

  try {
    return window.localStorage.getItem(ACCESS_TOKEN_KEY);
  } catch {
    return null;
  }
};

export const readSessionExpiry = (payload: unknown): number | null => {
  const meta = unwrapMeta(payload) as Record<string, unknown>;
  const raw = meta.expires_at;

  if (typeof raw !== "string" || raw.trim().length === 0) return null;

  const expiresAt = Date.parse(raw);
  return Number.isFinite(expiresAt) ? expiresAt : null;
};

export const readBearerToken = (config: unknown): string | null => {
  const headers = (config as { headers?: unknown } | null | undefined)?.headers;
  if (!headers || typeof headers !== "object") return null;

  const headersWithGet = headers as { get?: (name: string) => unknown };
  let value =
    typeof headersWithGet.get === "function"
      ? headersWithGet.get("Authorization")
      : undefined;

  if (value === undefined || value === null) {
    const record = headers as Record<string, unknown>;
    value = record.Authorization ?? record.authorization;
  }

  if (typeof value !== "string") return null;

  const match = /^Bearer\s+(.+)$/i.exec(value.trim());
  return match?.[1] ?? null;
};

export const expireAdminSession = (expectedToken?: string | null): boolean => {
  if (typeof window === "undefined") return false;

  const currentToken = readAccessToken();
  if (expectedToken !== undefined && currentToken !== expectedToken) return false;

  try {
    window.localStorage.removeItem(ACCESS_TOKEN_KEY);
    window.localStorage.removeItem(TENANT_ID_KEY);
  } catch {
  }

  if (window.location.pathname === LOGIN_PATH) return true;
  window.location.replace(LOGIN_PATH);
  return true;
};
