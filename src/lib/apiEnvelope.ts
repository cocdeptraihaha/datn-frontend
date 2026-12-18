/**
 * Đọc envelope `{data, meta}` do backend trả về.
 *
 * Backend chuẩn hoá response thành bốn dạng (xem backend/docs/refactor-conventions.md):
 *   A. list/paginated  -> { data: [...], meta: { current_page, ..., <extras> } }
 *   B. entity          -> { message?, data: {...}, meta?: {...} }
 *   C. singleton       -> { data: {...} }
 *   D. protocol        -> phẳng (webhook, vnpay callback, 409, otp/verify)
 *
 * Mọi chỗ đọc response trong app phải đi qua module này thay vì tự
 * `res.data.products` hay `res.data.data ?? res.data`.
 */

export type ApiMeta = {
  current_page?: number;
  last_page?: number;
  per_page?: number;
  total?: number;
  first_page_url?: string | null;
  last_page_url?: string | null;
  next_page_url?: string | null;
  prev_page_url?: string | null;
  path?: string;
  links?: { url: string | null; label: string; active: boolean }[];
  [extra: string]: unknown;
};

export type ApiEnvelope<T> = {
  data: T;
  meta?: ApiMeta;
  message?: string;
  code?: string;
};

export const unwrapData = <T>(payload: unknown): T => {
  const envelope = payload as ApiEnvelope<T> | undefined;
  return envelope?.data as T;
};

export const unwrapMeta = (payload: unknown): ApiMeta => {
  const envelope = payload as ApiEnvelope<unknown> | undefined;
  const meta = envelope?.meta;
  return meta && typeof meta === "object" ? meta : {};
};

export const unwrapList = <T>(payload: unknown): T[] => {
  const data = unwrapData<unknown>(payload);
  return Array.isArray(data) ? (data as T[]) : [];
};

export const unwrapEntity = <T>(payload: unknown): T | undefined => {
  const data = unwrapData<T | null | undefined>(payload);
  return data === null ? undefined : data;
};

export const unwrapMessage = (payload: unknown): string | undefined => {
  const envelope = payload as ApiEnvelope<unknown> | undefined;
  return typeof envelope?.message === "string" ? envelope.message : undefined;
};
