"use client";

import { Plus } from "lucide-react";
import { FOCUS } from "./types";

export default function SupportTicketCreateForm({
  subject,
  onSubjectChange,
  category,
  onCategoryChange,
  priority,
  onPriorityChange,
  body,
  onBodyChange,
  errors,
  submitting,
  apiError,
  onSubmit,
}: {
  subject: string;
  onSubjectChange: (value: string) => void;
  category: string;
  onCategoryChange: (value: string) => void;
  priority: string;
  onPriorityChange: (value: string) => void;
  body: string;
  onBodyChange: (value: string) => void;
  errors: { subject?: string; body?: string };
  submitting: boolean;
  apiError: string | null;
  onSubmit: () => void;
}) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      noValidate
      className="admin-card space-y-4 p-4 sm:p-5"
    >
      <h2 className="text-base font-semibold text-[var(--app-card-foreground)]">
        Tạo yêu cầu mới
      </h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor="merchant-ticket-subject"
            className="text-xs font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)]"
          >
            Tiêu đề *
          </label>
          <input
            id="merchant-ticket-subject"
            value={subject}
            onChange={(event) => onSubjectChange(event.target.value)}
            aria-invalid={errors.subject ? true : undefined}
            aria-describedby={
              errors.subject ? "merchant-ticket-subject-error" : undefined
            }
            className={`mt-1.5 min-h-11 w-full rounded-lg border border-[var(--app-border)] px-3 text-sm text-[var(--app-card-foreground)] ${FOCUS}`}
          />
          {errors.subject ? (
            <p
              id="merchant-ticket-subject-error"
              role="alert"
              className="mt-1 text-xs text-[var(--app-danger)]"
            >
              {errors.subject}
            </p>
          ) : null}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="merchant-ticket-category"
              className="text-xs font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)]"
            >
              Danh mục
            </label>
            <input
              id="merchant-ticket-category"
              value={category}
              onChange={(event) => onCategoryChange(event.target.value)}
              placeholder="Đơn hàng, thanh toán…"
              className={`mt-1.5 min-h-11 w-full rounded-lg border border-[var(--app-border)] px-3 text-sm text-[var(--app-card-foreground)] ${FOCUS}`}
            />
          </div>
          <div>
            <label
              htmlFor="merchant-ticket-priority"
              className="text-xs font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)]"
            >
              Ưu tiên
            </label>
            <select
              id="merchant-ticket-priority"
              value={priority}
              onChange={(event) => onPriorityChange(event.target.value)}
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
        <label
          htmlFor="merchant-ticket-body"
          className="text-xs font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)]"
        >
          Nội dung mô tả *
        </label>
        <textarea
          id="merchant-ticket-body"
          value={body}
          onChange={(event) => onBodyChange(event.target.value)}
          rows={4}
          aria-invalid={errors.body ? true : undefined}
          aria-describedby={
            errors.body ? "merchant-ticket-body-error" : undefined
          }
          className={`mt-1.5 min-h-11 w-full rounded-lg border border-[var(--app-border)] px-3 py-2 text-sm text-[var(--app-card-foreground)] ${FOCUS}`}
        />
        {errors.body ? (
          <p
            id="merchant-ticket-body-error"
            role="alert"
            className="mt-1 text-xs text-[var(--app-danger)]"
          >
            {errors.body}
          </p>
        ) : null}
      </div>
      {apiError ? (
        <p
          role="alert"
          className="rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] p-3 text-sm text-[var(--app-danger)]"
        >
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
  );
}
