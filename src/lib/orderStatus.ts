export type StatusTone = "blue" | "amber" | "emerald" | "rose" | "violet" | "slate";

export interface StatusMeta {
  label: string;
  tone: StatusTone;
}

export const ORDER_STATUS: Record<string, StatusMeta> = {
  open: { label: "Mới tạo", tone: "blue" },
  confirmed: { label: "Đã xác nhận", tone: "amber" },
  completed: { label: "Hoàn thành", tone: "emerald" },
  cancelled: { label: "Đã hủy", tone: "rose" },
};

export const FINANCIAL_STATUS: Record<string, StatusMeta> = {
  pending: { label: "Chờ thanh toán", tone: "amber" },
  paid: { label: "Đã thanh toán", tone: "emerald" },
  refunded: { label: "Đã hoàn tiền", tone: "violet" },
};

export const FULFILLMENT_STATUS: Record<string, StatusMeta> = {
  unfulfilled: { label: "Chưa giao", tone: "slate" },
  fulfilled: { label: "Đang giao", tone: "blue" },
  delivered: { label: "Đã giao", tone: "emerald" },
  returned: { label: "Đã trả hàng", tone: "amber" },
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cod: "COD",
  vnpay: "VNPAY",
  banking: "VietQR",
  momo: "MoMo",
  zalopay: "ZaloPay",
};

export const statusMeta = (map: Record<string, StatusMeta>, value: string): StatusMeta =>
  map[value] ?? { label: value, tone: "slate" };
