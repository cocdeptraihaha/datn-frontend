export type TransactionRow = {
  id: string | number;
  tenant_id?: string | null;
  platform_invoice_id?: number | null;
  subscription_id?: number | null;
  type?: string | null;
  gateway?: string | null;
  status?: string | null;
  amount?: string | number | null;
  currency?: string | null;
  external_id?: string | null;
  environment?: string | null;
  created_at?: string | null;
};

export type TransactionDetail = TransactionRow & { payload?: unknown };

export const transactionDateTime = (value?: string | null): string => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
};
