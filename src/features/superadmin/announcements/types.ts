export type AnnouncementRow = {
  id: string | number;
  title?: string | null;
  body?: string | null;
  audience_type?: string | null;
  audience_ids?: Array<string | number> | null;
  channel?: string | null;
  status?: string | null;
  scheduled_at?: string | null;
  published_at?: string | null;
  revoked_at?: string | null;
  deliveries_count?: number | null;
  created_at?: string | null;
};

export type AnnouncementForm = {
  title: string;
  body: string;
  audienceType: string;
  targetIds: string;
  channel: string;
  scheduledAt: string;
};

export type AnnouncementAction = "publish" | "revoke";

export const EMPTY_ANNOUNCEMENT_FORM: AnnouncementForm = {
  title: "",
  body: "",
  audienceType: "all",
  targetIds: "",
  channel: "in_app",
  scheduledAt: "",
};

export const announcementDateTime = (value?: string | null): string => {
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

export const audienceSummary = (row: AnnouncementRow): string => {
  const type = row.audience_type || "all";
  const ids = row.audience_ids;
  if (type === "all") return "Tất cả cửa hàng";
  if (type === "plan") return `Theo gói${ids?.length ? `: ${ids.join(", ")}` : ""}`;
  if (type === "tenants") return `Theo cửa hàng${ids?.length ? `: ${ids.join(", ")}` : ""}`;
  return type;
};

export const announcementChannelLabel = (channel?: string | null): string =>
  channel === "email_simulated" ? "Email (mô phỏng)" : "Trong ứng dụng (in_app)";
