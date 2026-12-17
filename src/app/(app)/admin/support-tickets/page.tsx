"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { LifeBuoy, Plus, RefreshCw } from "lucide-react";
import api from "@/lib/api";
import { unwrapList } from "@/lib/apiEnvelope";
import { toast } from "sonner";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app-canvas)]";

type Ticket = {
  id: string | number;
  subject?: string | null;
  category?: string | null;
  priority?: string | null;
  status?: string | null;
  last_reply_at?: string | null;
  created_at?: string | null;
  messages?: Array<{ id?: string | number; body?: string | null }> | null;
};

const PRIORITY_LABEL: Record<string, string> = {
  low: "Thấp",
  normal: "Bình thường",
  high: "Cao",
  urgent: "Khẩn cấp",
};

const STATUS_LABEL: Record<string, string> = {
  open: "Đang mở",
  pending: "Chờ xử lý",
  resolved: "Đã xử lý",
  closed: "Đã đóng",
};

const dateTime = (value?: string | null): string => {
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

export default function AdminSupportTicketsPage() {
  const { can, loading } = useAdminAccess();
  const allowed = loading || can("orders.view");

  const list = useQuery({
    queryKey: ["admin", "support-tickets"],
    queryFn: async () => unwrapList<Ticket>((await api.get("/admin/support-tickets")).data),
    enabled: allowed && can("orders.view"),
  });

  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState("");
  const [priority, setPriority] = useState("normal");
  const [body, setBody] = useState("");
  const [errors, setErrors] = useState<{ subject?: string; body?: string }>({});
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const submit = async () => {
    if (submitting) return;
    const nextErrors: { subject?: string; body?: string } = {};
    if (!subject.trim()) nextErrors.subject = "Vui lòng nhập tiêu đề yêu cầu.";
    if (!body.trim()) nextErrors.body = "Vui lòng mô tả nội dung cần hỗ trợ.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    setApiError(null);
    try {
      await api.post("/admin/support-tickets", {
        subject: subject.trim(),
        body: body.trim(),
        category: category.trim() || undefined,
        priority,
      });
      toast.success("Đã gửi yêu cầu hỗ trợ tới nền tảng.");
      setSubject("");
      setCategory("");
      setPriority("normal");
      setBody("");
      void list.refetch();
    } catch (error: unknown) {
      const data = (error as {
        response?: { status?: number; data?: { message?: string; errors?: Record<string, string[] | string> } };
      }).response?.data;
      const fieldErrors = data?.errors ?? {};
      setErrors({
        subject: Array.isArray(fieldErrors.subject) ? fieldErrors.subject[0] : fieldErrors.subject,
        body: Array.isArray(fieldErrors.body) ? fieldErrors.body[0] : fieldErrors.body,
      });
      const message = data?.message || "Không gửi được yêu cầu hỗ trợ.";
      setApiError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!loading && !can("orders.view")) {
    return (
      <section className="space-y-4">
        <h1 className="text-2xl font-semibold text-[var(--app-card-foreground)]">Yêu cầu hỗ trợ</h1>
        <p role="alert" className="admin-card p-4 text-sm text-[var(--app-card-foreground)]">
          Bạn không có quyền gửi/xem yêu cầu hỗ trợ (orders.view).
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-4" aria-labelledby="merchant-support-title">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 id="merchant-support-title" className="flex items-center gap-2 text-2xl font-semibold text-[var(--app-card-foreground)]">
            <LifeBuoy className="h-6 w-6 text-[var(--app-accent-foreground)]" aria-hidden="true" /> Yêu cầu hỗ trợ
          </h1>
          <p className="mt-1 text-sm text-[var(--app-muted-foreground)]">
            Gửi ticket tới đội ngũ nền tảng và theo dõi phản hồi. Yêu cầu vẫn gửi được khi cửa hàng tạm khóa.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void list.refetch()}
          disabled={list.isFetching}
          className={`inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-4 text-sm font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)] ${FOCUS}`}
        >
          <RefreshCw className={`h-4 w-4 ${list.isFetching ? "animate-spin" : ""}`} aria-hidden="true" />
          Làm mới
        </button>
      </header>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
        noValidate
        className="admin-card space-y-4 p-4 sm:p-5"
      >
        <h2 className="text-base font-semibold text-[var(--app-card-foreground)]">Tạo yêu cầu mới</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="merchant-ticket-subject" className="text-xs font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)]">
              Tiêu đề *
            </label>
            <input
              id="merchant-ticket-subject"
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              aria-invalid={errors.subject ? true : undefined}
              aria-describedby={errors.subject ? "merchant-ticket-subject-error" : undefined}
              className={`mt-1.5 min-h-11 w-full rounded-lg border border-[var(--app-border)] px-3 text-sm text-[var(--app-card-foreground)] ${FOCUS}`}
            />
            {errors.subject ? (
              <p id="merchant-ticket-subject-error" role="alert" className="mt-1 text-xs text-[var(--app-danger)]">
                {errors.subject}
              </p>
            ) : null}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="merchant-ticket-category" className="text-xs font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)]">
                Danh mục
              </label>
              <input
                id="merchant-ticket-category"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                placeholder="Đơn hàng, thanh toán…"
                className={`mt-1.5 min-h-11 w-full rounded-lg border border-[var(--app-border)] px-3 text-sm text-[var(--app-card-foreground)] ${FOCUS}`}
              />
            </div>
            <div>
              <label htmlFor="merchant-ticket-priority" className="text-xs font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)]">
                Ưu tiên
              </label>
              <select
                id="merchant-ticket-priority"
                value={priority}
                onChange={(event) => setPriority(event.target.value)}
                className={`mt-1.5 min-h-11 w-full rounded-lg border border-[var(--app-border)] px-3 text-sm text-[var(--app-card-foreground)] ${FOCUS}`}
              >
                <option value="low">Thấp</option>
                <option value="normal">Bình thường</option>
                <option value="high">Cao</option>
                <option value="urgent">Khẩn cấp</option>
              </select>
            </div>
          </div>
        </div>
        <div>
          <label htmlFor="merchant-ticket-body" className="text-xs font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)]">
            Nội dung mô tả *
          </label>
          <textarea
            id="merchant-ticket-body"
            value={body}
            onChange={(event) => setBody(event.target.value)}
            rows={4}
            aria-invalid={errors.body ? true : undefined}
            aria-describedby={errors.body ? "merchant-ticket-body-error" : undefined}
            className={`mt-1.5 min-h-11 w-full rounded-lg border border-[var(--app-border)] px-3 py-2 text-sm text-[var(--app-card-foreground)] ${FOCUS}`}
          />
          {errors.body ? (
            <p id="merchant-ticket-body-error" role="alert" className="mt-1 text-xs text-[var(--app-danger)]">
              {errors.body}
            </p>
          ) : null}
        </div>
        {apiError ? (
          <p role="alert" className="rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] p-3 text-sm text-[var(--app-danger)]">
            {apiError}
          </p>
        ) : null}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className={`inline-flex min-h-11 items-center gap-2 rounded-lg bg-[var(--app-primary)] px-4 text-sm font-semibold text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] disabled:opacity-60 ${FOCUS}`}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {submitting ? "Đang gửi…" : "Gửi yêu cầu"}
          </button>
        </div>
      </form>

      <div className="admin-card overflow-hidden">
        <div className="border-b border-[var(--app-border)] px-4 py-3">
          <h2 className="text-base font-semibold text-[var(--app-card-foreground)]">Lịch sử yêu cầu</h2>
        </div>
        {list.isPending ? (
          <p role="status" className="p-4 text-sm text-[var(--app-muted-foreground)]">Đang tải yêu cầu hỗ trợ…</p>
        ) : list.isError ? (
          <div role="alert" className="space-y-2 p-4 text-sm text-[var(--app-card-foreground)]">
            <p>Không tải được danh sách yêu cầu hỗ trợ.</p>
            <button type="button" onClick={() => void list.refetch()} className={`inline-flex min-h-11 items-center rounded-lg px-2 font-semibold text-[var(--app-accent-foreground)] ${FOCUS}`}>
              Thử lại
            </button>
          </div>
        ) : (list.data ?? []).length === 0 ? (
          <p className="p-4 text-sm text-[var(--app-muted-foreground)]">Chưa có yêu cầu hỗ trợ nào.</p>
        ) : (
          <ul className="divide-y divide-[var(--app-border)]">
            {(list.data ?? []).map((ticket) => (
              <li key={String(ticket.id)} className="px-4 py-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={`/admin/support-tickets/${encodeURIComponent(String(ticket.id))}`}
                      className={`block break-words text-sm font-semibold text-[var(--app-accent-foreground)] hover:underline ${FOCUS}`}
                    >
                      {ticket.subject?.trim() || `Ticket #${ticket.id}`}
                    </Link>
                    <p className="mt-0.5 text-xs text-[var(--app-muted-foreground)]">
                      {ticket.category ? `${ticket.category} · ` : ""}
                      {ticket.messages?.length ?? 0} tin nhắn · Cập nhật: {dateTime(ticket.last_reply_at || ticket.created_at)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="rounded-full border border-[var(--app-border)] px-2 py-0.5 font-medium text-[var(--app-muted-foreground)]">
                      {STATUS_LABEL[ticket.status || "open"] || ticket.status || "open"}
                    </span>
                    <span className="rounded-full border border-[var(--app-border)] px-2 py-0.5 font-medium text-[var(--app-muted-foreground)]">
                      {PRIORITY_LABEL[ticket.priority || "normal"] || ticket.priority || "normal"}
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
