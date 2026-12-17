/** Tạo khóa idempotency ổn định cho một lần gửi form; dùng lại khi thử lại. */
export const newIdempotencyKey = (prefix = "sa"): string => {
  const random =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  return `${prefix}-${random}`;
};
