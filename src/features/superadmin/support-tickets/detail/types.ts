export type TicketMessage = {
  id?: string | number;
  author_type?: string | null;
  author_id?: string | number | null;
  body?: string | null;
  is_internal?: boolean | null;
  created_at?: string | null;
};

export type TicketDetail = {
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
  messages?: TicketMessage[] | null;
  tenant?: { id?: string; name?: string | null; status?: string | null } | null;
};

export const TICKET_DETAIL_PRIORITY_LABEL: Record<string, string> = {
  low: "Thấp",
  normal: "Bình thường",
  high: "Cao",
  urgent: "Khẩn cấp",
};

export const ticketDateTime = (value?: string | null): string => {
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

export const ticketAuthorLabel = (message: TicketMessage): string => {
  const type = message.author_type === "platform" ? "Nền tảng" : message.author_type === "tenant" ? "Merchant" : message.author_type || "Không rõ";
  return message.author_id !== null && message.author_id !== undefined ? `${type} #${message.author_id}` : type;
};
