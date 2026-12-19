export type TicketRow = {
  id: string | number;
  tenant_id?: string | null;
  created_by?: string | number | null;
  subject?: string | null;
  category?: string | null;
  priority?: string | null;
  status?: string | null;
  assigned_to?: string | number | null;
  last_reply_at?: string | null;
  resolved_at?: string | null;
  created_at?: string | null;
  messages?: Array<{ id?: string | number; body?: string | null }> | null;
};

export const TICKET_PRIORITY_LABEL: Record<string, string> = {
  low: "Thấp",
  normal: "Bình thường",
  high: "Cao",
  urgent: "Khẩn cấp",
};

export const supportTicketDateTime = (value?: string | null): string => {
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
