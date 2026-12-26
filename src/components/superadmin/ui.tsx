"use client";

import { useEffect, useRef, type FormEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Loader2,
  RefreshCw,
  ServerCrash,
  ShieldAlert,
  X,
} from "lucide-react";
import { ModalOverlay } from "@/components/ui/ModalOverlay";
import { MobileResourceCards, useCompactResource, type MobileResourceLayout } from "./MobileResourceCards";
import { cn } from "@/lib/utils";
import { describeMutationError, isApiUnavailable, isForbidden } from "@/lib/superadmin/api";

export const SA_FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sa-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--sa-bg)]";
export const SA_PANEL = "rounded-xl border border-[var(--sa-border)] bg-[var(--sa-panel)]";
export const SA_BTN =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[var(--sa-accent)] px-4 text-sm font-semibold text-[var(--sa-on-accent)] transition-colors hover:bg-[var(--sa-accent-strong)] disabled:cursor-not-allowed disabled:opacity-60";
export const SA_BTN_SECONDARY =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel)] px-3 text-sm font-medium text-[var(--sa-text)] transition-colors hover:bg-[var(--sa-panel-raised)] disabled:cursor-not-allowed disabled:opacity-60";
export const SA_BTN_DANGER =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[var(--sa-danger)] bg-transparent px-3 text-sm font-semibold text-[var(--sa-danger)] transition-colors hover:bg-[var(--sa-panel-raised)] disabled:cursor-not-allowed disabled:opacity-60";
export const SA_LINK =
  "inline-flex min-h-10 items-center gap-1 rounded px-1.5 text-sm font-medium text-[var(--sa-accent)] transition-colors hover:text-[var(--sa-accent-strong)] underline-offset-4 hover:underline";
export const SA_INPUT =
  "min-h-11 w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-3 text-sm text-[var(--sa-text)] placeholder:text-[var(--sa-muted)] disabled:cursor-not-allowed disabled:opacity-60";
export const SA_SELECT =
  "min-h-11 w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-3 text-sm text-[var(--sa-text)] disabled:cursor-not-allowed disabled:opacity-60";
export const SA_LABEL = "block text-xs font-semibold uppercase tracking-wide text-[var(--sa-muted)]";
export const SA_TH = "px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[var(--sa-muted)]";
export const SA_TD = "px-4 py-3 align-middle text-sm";
export const SA_MUTED = "text-[var(--sa-muted)]";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 space-y-1">
        {eyebrow ? (
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--sa-accent)]">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--sa-text)]">{title}</h1>
        {description ? <p className={cn("max-w-3xl text-sm", SA_MUTED)}>{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2 sm:justify-end">{actions}</div> : null}
    </header>
  );
}

export function Panel({
  title,
  description,
  actions,
  children,
  className,
  id,
}: {
  title?: string;
  description?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  const headingId = id ?? (title ? `panel-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}` : undefined);
  return (
    <section aria-labelledby={title ? headingId : undefined} className={cn(SA_PANEL, "p-4 sm:p-5", className)}>
      {title || actions ? (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {title ? (
              <h2 id={headingId} className="text-base font-semibold text-[var(--sa-text)]">
                {title}
              </h2>
            ) : null}
            {description ? <p className={cn("mt-1 text-xs", SA_MUTED)}>{description}</p> : null}
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

type Tone = "info" | "success" | "warning" | "danger" | "muted";

export function Notice({
  tone = "info",
  title,
  children,
  actions,
  role,
}: {
  tone?: Tone;
  title?: string;
  children?: React.ReactNode;
  actions?: React.ReactNode;
  role?: "alert" | "status";
}) {
  const icon =
    tone === "success" ? (
      <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
    ) : tone === "warning" ? (
      <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
    ) : tone === "danger" ? (
      <ShieldAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
    ) : tone === "muted" ? (
      <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
    ) : (
      <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
    );
  const toneClass: Record<Tone, string> = {
    info: "border-[color:color-mix(in_srgb,var(--sa-accent)_35%,var(--sa-border))] text-[var(--sa-text)]",
    success: "border-[color:var(--sa-accent)] text-[var(--sa-text)]",
    warning: "border-[color:var(--sa-warning)] text-[var(--sa-text)]",
    danger: "border-[color:var(--sa-danger)] text-[var(--sa-text)]",
    muted: "border-[var(--sa-border)] text-[var(--sa-muted)]",
  };
  const iconClass: Record<Tone, string> = {
    info: "text-[var(--sa-accent)]",
    success: "text-[var(--sa-accent)]",
    warning: "text-[var(--sa-warning)]",
    danger: "text-[var(--sa-danger)]",
    muted: "text-[var(--sa-muted)]",
  };
  return (
    <div role={role} className={cn("rounded-xl border bg-[var(--sa-panel-raised)] p-3.5", toneClass[tone])}>
      <div className="flex items-start gap-2.5">
        <span className={iconClass[tone]}>{icon}</span>
        <div className="min-w-0 flex-1 space-y-1">
          {title ? <div className="text-sm font-semibold">{title}</div> : null}
          {children ? <div className="text-sm leading-6 text-[var(--sa-muted)]">{children}</div> : null}
          {actions ? <div className="flex flex-wrap gap-2 pt-1">{actions}</div> : null}
        </div>
      </div>
    </div>
  );
}

const STATUS_VI: Record<string, string> = {
  active: "Hoạt động",
  suspended: "Tạm khóa",
  inactive: "Ngừng hoạt động",
  locked: "Đã khóa",
  unlocked: "Đã mở khóa",
  trialing: "Dùng thử",
  trial: "Dùng thử",
  expired: "Hết hạn",
  cancelled: "Đã hủy",
  canceled: "Đã hủy",
  past_due: "Quá hạn thanh toán",
  pending: "Chờ thanh toán",
  paid: "Đã thanh toán",
  failed: "Thất bại",
  refunded: "Đã hoàn phí",
  open: "Đang mở",
  closed: "Đã đóng",
  resolved: "Đã xử lý",
  draft: "Bản nháp",
  published: "Đã xuất bản",
  hidden: "Đang ẩn",
  scheduled: "Đã lên lịch",
  connected: "Đã kết nối",
  disconnected: "Chưa kết nối",
  error: "Lỗi",
  success: "Thành công",
  running: "Đang chạy",
  verified: "Đã xác minh",
  unverified: "Chưa xác minh",
  verified_pending: "Chờ xác minh",
  queued: "Đang xếp hàng",
  disabled: "Đã tắt",
  archived: "Đã lưu trữ",
};

const STATUS_TONE: Record<string, Tone> = {
  active: "success",
  success: "success",
  paid: "success",
  connected: "success",
  verified: "success",
  published: "success",
  resolved: "success",
  unlocked: "success",
  trialing: "info",
  trial: "info",
  scheduled: "info",
  running: "info",
  queued: "info",
  pending: "warning",
  past_due: "warning",
  draft: "warning",
  open: "warning",
  disconnecting: "warning",
  suspended: "danger",
  expired: "danger",
  cancelled: "danger",
  canceled: "danger",
  failed: "danger",
  error: "danger",
  locked: "danger",
  refunded: "danger",
};

export function StatusBadge({ status, label }: { status?: string | null; label?: string }) {
  const key = (status ?? "").trim().toLowerCase();
  const text = label ?? STATUS_VI[key] ?? (status?.trim() || "Không xác định");
  const tone = STATUS_TONE[key] ?? "muted";
  const toneClass: Record<Tone, string> = {
    info: "border-[color:var(--sa-accent)] text-[var(--sa-accent)]",
    success: "border-[color:var(--sa-accent)] text-[var(--sa-accent)]",
    warning: "border-[color:var(--sa-warning)] text-[var(--sa-warning)]",
    danger: "border-[color:var(--sa-danger)] text-[var(--sa-danger)]",
    muted: "border-[var(--sa-border)] text-[var(--sa-muted)]",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium",
        toneClass[tone],
      )}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      {text}
    </span>
  );
}

export function KpiCard({
  label,
  value,
  hint,
  href,
  icon: Icon,
  unavailable,
}: {
  label: string;
  value?: string;
  hint?: string;
  href?: string;
  icon?: React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" }>;
  unavailable?: boolean;
}) {
  const content = (
    <div
      className={cn(
        SA_PANEL,
        "h-full p-4 transition-colors",
        href && "hover:border-[color:color-mix(in_srgb,var(--sa-accent)_45%,var(--sa-border))]",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--sa-muted)]">{label}</p>
        {Icon ? <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--sa-accent)]" /> : null}
      </div>
      {unavailable ? (
        <p className={cn("mt-3 text-sm font-medium", SA_MUTED)}>Chưa có dữ liệu</p>
      ) : (
        <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight sm:text-3xl">{value}</p>
      )}
      {hint ? <p className={cn("mt-1 text-xs leading-5", SA_MUTED)}>{hint}</p> : null}
    </div>
  );
  if (!href) return content;
  return (
    <a href={href} className={cn("block rounded-xl", SA_FOCUS)}>
      {content}
    </a>
  );
}

export function LoadingBlock({ label = "Đang tải dữ liệu…" }: { label?: string }) {
  return (
    <div
      role="status"
      className={cn(SA_PANEL, "flex min-h-28 items-center justify-center gap-2 p-6 text-sm", SA_MUTED)}
    >
      <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
      {label}
    </div>
  );
}

export function EmptyBlock({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "flex min-h-28 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--sa-border)] p-6 text-center text-sm",
        SA_MUTED,
      )}
    >
      {children}
    </div>
  );
}

export function ErrorBlock({
  error,
  title = "Không tải được dữ liệu",
  onRetry,
  retrying,
}: {
  error: unknown;
  title?: string;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  if (isApiUnavailable(error)) return <ApiUnavailableBlock onRetry={onRetry} retrying={retrying} />;
  if (isForbidden(error)) {
    return (
      <Notice tone="danger" title="Không có quyền truy cập" role="alert">
        Tài khoản của bạn không có quyền xem dữ liệu này.
      </Notice>
    );
  }
  const message = describeMutationError(error, "Đã xảy ra lỗi khi tải dữ liệu. Vui lòng thử lại.");
  return (
    <Notice tone="danger" title={title} role="alert" actions={onRetry ? <RetryButton onClick={onRetry} busy={retrying} /> : undefined}>
      {message}
    </Notice>
  );
}

export function ApiUnavailableBlock({
  endpoint,
  onRetry,
  retrying,
}: {
  endpoint?: string;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  return (
    <Notice
      tone="warning"
      title="API chưa sẵn sàng"
      role="status"
      actions={onRetry ? <RetryButton onClick={onRetry} busy={retrying} /> : undefined}
    >
      Backend chưa triển khai endpoint này{endpoint ? ` (${endpoint})` : ""}. Giao diện không hiển thị dữ liệu giả; vui lòng báo lại hợp đồng còn thiếu cho composer.
    </Notice>
  );
}

export function AccessDeniedBlock({ message = "Bạn không có quyền xem mục này." }: { message?: string }) {
  return (
    <Notice tone="danger" title="Không có quyền truy cập" role="alert">
      {message}
    </Notice>
  );
}

export function RetryButton({
  onClick,
  busy,
  label = "Thử lại",
}: {
  onClick: () => void;
  busy?: boolean;
  label?: string;
}) {
  return (
    <button type="button" onClick={onClick} disabled={busy} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
      <RefreshCw className={cn("h-4 w-4", busy && "motion-safe:animate-spin")} aria-hidden="true" />
      {label}
    </button>
  );
}

export function SaPagination({
  page,
  lastPage,
  total,
  perPage,
  itemLabel,
  busy,
  onPageChange,
}: {
  page: number;
  lastPage: number;
  total: number;
  perPage: number;
  itemLabel: string;
  busy?: boolean;
  onPageChange: (page: number) => void;
}) {
  if (lastPage <= 1 && total <= (perPage || total)) {
    return (
      <p className={cn("px-4 py-3 text-xs", SA_MUTED)}>
        {total === 0 ? `Không có ${itemLabel} nào` : `Tổng ${total.toLocaleString("vi-VN")} ${itemLabel}`}
      </p>
    );
  }
  const first = total === 0 ? 0 : (page - 1) * perPage + 1;
  const last = perPage > 0 ? Math.min(page * perPage, total) : total;
  return (
    <div className="flex flex-col gap-2 border-t border-[var(--sa-border)] px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
      <p className={cn("text-xs", SA_MUTED)}>
        Hiển thị {first}–{last} trong {total.toLocaleString("vi-VN")} {itemLabel}
        {busy ? <span className="ml-2">đang cập nhật…</span> : null}
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1 || busy}
          className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5", SA_FOCUS)}
        >
          Trang trước
        </button>
        <span className="text-xs tabular-nums text-[var(--sa-muted)]">
          {page} / {lastPage}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= lastPage || busy}
          className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5", SA_FOCUS)}
        >
          Trang sau
        </button>
      </div>
    </div>
  );
}

type ModalStackEntry = {
  close: () => void;
};

const modalStack: ModalStackEntry[] = [];

const handleModalStackKeyDown = (event: KeyboardEvent) => {
  if (event.key !== "Escape" || event.defaultPrevented) return;
  const top = modalStack[modalStack.length - 1];
  if (!top) return;
  event.preventDefault();
  top.close();
};

const registerModalStackEntry = (entry: ModalStackEntry) => {
  modalStack.push(entry);
  if (modalStack.length === 1) {
    window.addEventListener("keydown", handleModalStackKeyDown);
  }
  return () => {
    const index = modalStack.lastIndexOf(entry);
    if (index >= 0) modalStack.splice(index, 1);
    if (modalStack.length === 0) {
      window.removeEventListener("keydown", handleModalStackKeyDown);
    }
  };
};

export function Modal({
  title,
  description,
  onClose,
  children,
  wide,
  busy = false,
}: {
  title: string;
  description?: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
  busy?: boolean;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  const busyRef = useRef(busy);

  useEffect(() => {
    onCloseRef.current = onClose;
    busyRef.current = busy;
  }, [onClose, busy]);

  useEffect(() => {
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const panel = panelRef.current;
    const closeButton = closeButtonRef.current;
    const focusables = panel
      ? Array.from(
          panel.querySelectorAll<HTMLElement>(
            "input:not([type='hidden']):not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), [href], [tabindex]:not([tabindex='-1'])",
          ),
        )
      : [];
    const target =
      focusables.find((element) => element.matches("input, select, textarea")) ??
      focusables.find((element) => element !== closeButton) ??
      closeButton ??
      panel;
    target?.focus();

    const unregister = registerModalStackEntry({
      close: () => {
        if (!busyRef.current) onCloseRef.current();
      },
    });

    return () => {
      unregister();
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, []);

  const requestClose = () => {
    if (!busy) onClose();
  };

  return (
    <ModalOverlay onClose={requestClose} className="bg-black/60 backdrop-blur-sm">
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sa-modal-title"
        className={cn(
          "max-h-[90vh] w-full overflow-y-auto rounded-2xl border border-[var(--sa-border)] bg-[var(--sa-panel)] p-5 shadow-2xl sm:p-6",
          wide ? "max-w-2xl" : "max-w-lg",
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id="sa-modal-title" className="text-lg font-semibold text-[var(--sa-text)]">
              {title}
            </h3>
            {description ? <p className={cn("mt-1 text-xs", SA_MUTED)}>{description}</p> : null}
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={requestClose}
            aria-label="Đóng"
            className={cn(
              "inline-flex h-10 w-10 items-center justify-center rounded-lg text-[var(--sa-muted)] hover:bg-[var(--sa-panel-raised)] hover:text-[var(--sa-text)]",
              SA_FOCUS,
            )}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </ModalOverlay>
  );
}

export function ConfirmDialog({
  title,
  description,
  confirmLabel = "Xác nhận",
  cancelLabel = "Hủy",
  tone = "primary",
  busy,
  error,
  onCancel,
  onConfirm,
  children,
}: {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "primary" | "danger";
  busy?: boolean;
  error?: string | null;
  onCancel: () => void;
  onConfirm: () => void;
  children?: React.ReactNode;
}) {
  return (
    <Modal title={title} description={description} onClose={onCancel} busy={busy}>
      <form
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          if (!busy) onConfirm();
        }}
        className="space-y-4"
      >
        {children}
        {error ? (
          <Notice tone="danger" role="alert">
            {error}
          </Notice>
        ) : null}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} disabled={busy} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
            {cancelLabel}
          </button>
          <button
            type="submit"
            disabled={busy}
            className={cn(
              tone === "danger"
                ? "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[var(--sa-danger)] px-4 text-sm font-semibold text-[var(--sa-bg)] transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                : SA_BTN,
              SA_FOCUS,
            )}
          >
            {busy ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> : null}
            {confirmLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1 text-xs font-medium text-[var(--sa-danger)]">
      {message}
    </p>
  );
}

export function SaField({
  htmlFor,
  label,
  error,
  children,
}: {
  htmlFor: string;
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className={SA_LABEL}>
        {label}
      </label>
      {children}
      <FieldError id={`${htmlFor}-error`} message={error} />
    </div>
  );
}

export function TableShell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className={cn("overflow-x-auto rounded-xl border border-[var(--sa-border)]", SA_FOCUS)}
    >
      {children}
    </div>
  );
}

export function ServerErrorIcon() {
  return <ServerCrash aria-hidden="true" className="h-5 w-5" />;
}

export type ResourceColumn<T> = {
  key: string;
  header: string;
  className?: string;
  headerClassName?: string;
  render: (row: T) => React.ReactNode;
};

export function ResourceTable<T>({
  label,
  rows,
  columns,
  rowKey,
  loading,
  error,
  isFetching,
  onRetry,
  pageInfo,
  onPageChange,
  itemLabel,
  emptyMessage,
  minWidth = 720,
  mobileLayout,
}: {
  label: string;
  rows: T[];
  columns: ResourceColumn<T>[];
  rowKey: (row: T, index: number) => string | number;
  loading: boolean;
  error: unknown;
  isFetching: boolean;
  onRetry: () => void;
  pageInfo?: { page: number; lastPage: number; perPage: number; total: number } | null;
  onPageChange?: (page: number) => void;
  itemLabel: string;
  emptyMessage: string;
  minWidth?: number;
  mobileLayout?: MobileResourceLayout;
}) {
  const compact = useCompactResource(Boolean(mobileLayout));
  if (loading) return <LoadingBlock />;
  if (error) {
    return <ErrorBlock error={error} onRetry={onRetry} retrying={isFetching} />;
  }
  if (rows.length === 0) return <EmptyBlock>{emptyMessage}</EmptyBlock>;

  const table = compact && mobileLayout ? (
    <MobileResourceCards label={label} itemLabel={itemLabel} rows={rows} columns={columns} rowKey={rowKey} layout={mobileLayout} />
  ) : (
    <TableShell label={label}>
      <table
        className="w-full border-collapse text-left text-sm"
        style={{ minWidth: `${minWidth}px` }}
      >
        <thead className="bg-[var(--sa-panel-raised)]">
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={cn(SA_TH, column.headerClassName)}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={rowKey(row, index)} className="border-b border-[var(--sa-border)] last:border-0">
              {columns.map((column) => (
                <td key={column.key} className={cn(SA_TD, column.className)}>
                  {column.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </TableShell>
  );

  if (!pageInfo || !onPageChange) return table;

  return (
    <div className={cn(SA_PANEL, "overflow-hidden")}>
      {table}
      <SaPagination
        page={pageInfo.page}
        lastPage={pageInfo.lastPage}
        perPage={pageInfo.perPage}
        total={pageInfo.total}
        itemLabel={itemLabel}
        busy={isFetching}
        onPageChange={onPageChange}
      />
    </div>
  );
}
