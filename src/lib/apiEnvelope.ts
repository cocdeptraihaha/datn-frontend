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

/** Phần meta của một list/paginated response. */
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

/** Envelope đầy đủ. `meta` chỉ có khi backend thật sự gửi. */
export type ApiEnvelope<T> = {
  data: T;
  meta?: ApiMeta;
  message?: string;
  code?: string;
};

/**
 * Lấy `data` của một envelope.
 *
 * Chỉ đọc đúng một tầng `data`; KHÔNG fallback sang payload gốc, để lỗi
 * shape lộ ra ngay thay vì bị che bằng giá trị "đoán được".
 */
export const unwrapData = <T>(payload: unknown): T => {
  const envelope = payload as ApiEnvelope<T> | undefined;
  return envelope?.data as T;
};

/** Lấy `meta`; trả `{}` khi endpoint không gửi meta. */
export const unwrapMeta = (payload: unknown): ApiMeta => {
  const envelope = payload as ApiEnvelope<unknown> | undefined;
  const meta = envelope?.meta;
  return meta && typeof meta === "object" ? meta : {};
};

/**
 * Lấy một list từ envelope, luôn trả array.
 *
 * Dùng cho các endpoint `{ data: [...] }` (dạng A) ở mọi màn admin.
 */
export const unwrapList = <T>(payload: unknown): T[] => {
  const data = unwrapData<unknown>(payload);
  return Array.isArray(data) ? (data as T[]) : [];
};

/**
 * Lấy một entity (dạng B/C), trả `undefined` khi chưa có dữ liệu.
 */
export const unwrapEntity = <T>(payload: unknown): T | undefined => {
  const data = unwrapData<T | null | undefined>(payload);
  return data === null ? undefined : data;
};

/** Message của envelope (dùng cho toast khi mutation trả `{message, data}`). */
export const unwrapMessage = (payload: unknown): string | undefined => {
  const envelope = payload as ApiEnvelope<unknown> | undefined;
  return typeof envelope?.message === "string" ? envelope.message : undefined;
};
