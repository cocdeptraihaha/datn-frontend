import type { ListParams } from "@/lib/query-keys";

export const ORDER_TABS = [
  { id: "all", name: "Tất cả" },
  { id: "open", name: "Mới tạo" },
  { id: "confirmed", name: "Đã xác nhận" },
  { id: "completed", name: "Hoàn thành" },
  { id: "cancelled", name: "Đã hủy" },
];

export const matchesOrder = (
  order: {
    status: string;
    financial_status: string;
    fulfillment_status: string;
  },
  params: ListParams,
) =>
  (!params.status || params.status === order.status) &&
  (!params.financial_status ||
    params.financial_status === order.financial_status) &&
  (!params.fulfillment_status ||
    params.fulfillment_status === order.fulfillment_status);
