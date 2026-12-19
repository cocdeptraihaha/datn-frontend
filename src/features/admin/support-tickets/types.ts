export const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app-canvas)]";

export type Ticket = {
  id: string | number;
  subject?: string | null;
  category?: string | null;
  priority?: string | null;
  status?: string | null;
  last_reply_at?: string | null;
  created_at?: string | null;
  messages?: Array<{ id?: string | number; body?: string | null }> | null;
};

export type TicketMessage = {
  id?: string | number;
  author_type?: string | null;
  author_id?: string | number | null;
  body?: string | null;
  created_at?: string | null;
};

export type TicketDetail = {
  id: string | number;
  subject?: string | null;
  category?: string | null;
  priority?: string | null;
  status?: string | null;
  created_at?: string | null;
  messages?: TicketMessage[] | null;
};

export const PRIORITY_LABEL: Record<string, string> = {
  low: "Thấp",
  normal: "Bình thường",
  high: "Cao",
  urgent: "Khẩn cấp",
};

export const STATUS_LABEL: Record<string, string> = {
  open: "Đang mở",
  pending: "Chờ xử lý",
  resolved: "Đã xử lý",
  closed: "Đã đóng",
};

export const dateTime = (value?: string | null): string => {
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
