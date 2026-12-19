"use client";

import { LifeBuoy, RefreshCw } from "lucide-react";
import SupportTicketCreateForm from "@/features/admin/support-tickets/SupportTicketCreateForm";
import SupportTicketHistory from "@/features/admin/support-tickets/SupportTicketHistory";
import useSupportTickets from "@/features/admin/support-tickets/useSupportTickets";
import { FOCUS } from "@/features/admin/support-tickets/types";

export default function AdminSupportTicketsPage() {
  const tickets = useSupportTickets();

  if (!tickets.loading && !tickets.canView) {
    return (
      <section className="space-y-4">
        <h1 className="text-2xl font-semibold text-[var(--app-card-foreground)]">
          Yêu cầu hỗ trợ
        </h1>
        <p role="alert" className="admin-card p-4 text-sm text-[var(--app-card-foreground)]">
          Bạn không có quyền gửi/xem yêu cầu hỗ trợ (orders.view).
        </p>
      </section>
    );
  }

  return (
    <section
      className="space-y-4"
      aria-labelledby="merchant-support-title"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1
            id="merchant-support-title"
            className="flex items-center gap-2 text-2xl font-semibold text-[var(--app-card-foreground)]"
          >
            <LifeBuoy
              className="h-6 w-6 text-[var(--app-accent-foreground)]"
              aria-hidden="true"
            />{" "}
            Yêu cầu hỗ trợ
          </h1>
          <p className="mt-1 text-sm text-[var(--app-muted-foreground)]">
            Gửi ticket tới đội ngũ nền tảng và theo dõi phản hồi. Yêu cầu vẫn
            gửi được khi cửa hàng tạm khóa.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void tickets.list.refetch()}
          disabled={tickets.list.isFetching}
          className={`inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-4 text-sm font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)] ${FOCUS}`}
        >
          <RefreshCw
            className={`h-4 w-4 ${tickets.list.isFetching ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          Làm mới
        </button>
      </header>

      <SupportTicketCreateForm
        subject={tickets.subject}
        onSubjectChange={tickets.setSubject}
        category={tickets.category}
        onCategoryChange={tickets.setCategory}
        priority={tickets.priority}
        onPriorityChange={tickets.setPriority}
        body={tickets.body}
        onBodyChange={tickets.setBody}
        errors={tickets.errors}
        submitting={tickets.submitting}
        apiError={tickets.apiError}
        onSubmit={() => void tickets.submit()}
      />

      <SupportTicketHistory
        isPending={tickets.list.isPending}
        isError={tickets.list.isError}
        onRetry={() => void tickets.list.refetch()}
        tickets={tickets.list.data ?? []}
      />
    </section>
  );
}
