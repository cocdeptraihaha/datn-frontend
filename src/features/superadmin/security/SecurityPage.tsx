"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Lock, RefreshCw, ScrollText, ShieldAlert } from "lucide-react";
import { useSuperAdminList } from "@/lib/superadmin/api";
import { PERMISSIONS } from "@/lib/superadmin/contract";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import {
  AccessDeniedBlock,
  Notice,
  PageHeader,
  Panel,
  ResourceTable,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_INPUT,
  SA_LABEL,
  SA_MUTED,
  SA_SELECT,
  StatusBadge,
  type ResourceColumn,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import { DatePicker } from "@/components/ui/date-picker";
import { DateRangePresets } from "@/components/ui/date-range-presets";
import { formatVnDateTime } from "@/lib/date-utils";
import { useDateRangeFilter } from "@/hooks/use-date-range-filter";

type LoginAttempt = {
  id: string | number;
  user_id?: number | null;
  email?: string | null;
  ip?: string | null;
  user_agent?: string | null;
  outcome?: string | null;
  failure_reason?: string | null;
  created_at?: string | null;
};

const PER_PAGE = 10;

const dateTime = (value?: string | null): string => formatVnDateTime(value);

export default function SecurityPage() {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.securityView);

  const [email, setEmail] = useState("");
  const [outcome, setOutcome] = useState("");
  const {
    from,
    to,
    setFrom: setFromFilter,
    setTo: setToFilter,
    setRange: setDateRange,
  } = useDateRangeFilter();
  const setFrom = (value: string) => {
    setFromFilter(value);
    setPage(1);
  };
  const setTo = (value: string) => {
    setToFilter(value);
    setPage(1);
  };
  const [page, setPage] = useState(1);

  const params = useMemo(() => {
    const next: Record<string, string | number> = { page, per_page: PER_PAGE };
    if (email.trim()) next.email = email.trim();
    if (outcome) next.outcome = outcome;
    if (from) next.from = from;
    if (to) next.to = to;
    return next;
  }, [page, email, outcome, from, to]);

  const attemptsList = useSuperAdminList<LoginAttempt>("security/login-attempts", params, canView);

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Quản trị hệ thống" title="Bảo mật" />
        <AccessDeniedBlock message="Bạn không có quyền xem bảo mật (users.view)." />
      </div>
    );
  }

  const columns: ResourceColumn<LoginAttempt>[] = [
    {
      key: "time",
      header: "Thời điểm",
      className: "whitespace-nowrap",
      render: (attempt) => <span className={cn("text-xs", SA_MUTED)}>{dateTime(attempt.created_at)}</span>,
    },
    {
      key: "email",
      header: "Tài khoản",
      render: (attempt) => {
        const emailValue = attempt.email || "—";
        return (
          <div>
            <Link
              href={`/superadmin/users?search=${encodeURIComponent(emailValue)}`}
              className={cn("font-medium text-[var(--sa-accent)] hover:underline", SA_FOCUS)}
            >
              {emailValue}
            </Link>
            {attempt.user_id ? (
              <div>
                <Link
                  href={`/superadmin/users/${attempt.user_id}`}
                  className={cn("text-xs text-[var(--sa-accent)] hover:underline", SA_FOCUS)}
                >
                  Chi tiết tài khoản #{attempt.user_id}
                </Link>
              </div>
            ) : null}
          </div>
        );
      },
    },
    {
      key: "ip",
      header: "Địa chỉ IP",
      render: (attempt) => <span className="font-mono text-xs">{attempt.ip || "—"}</span>,
    },
    {
      key: "outcome",
      header: "Kết quả",
      render: (attempt) => {
        const value = (attempt.outcome || "failed").toLowerCase();
        const label =
          value === "success" ? "Thành công" : value === "locked" ? "Bị khóa" : "Thất bại";
        return <StatusBadge status={value === "success" ? "success" : "failed"} label={label} />;
      },
    },
    {
      key: "reason",
      header: "Nguyên nhân",
      render: (attempt) => (
        <span className={cn("text-xs", SA_MUTED)}>{attempt.failure_reason?.trim() || "—"}</span>
      ),
    },
    {
      key: "agent",
      header: "Thiết bị",
      render: (attempt) => (
        <span className={cn("block max-w-[260px] truncate text-xs", SA_MUTED)} title={attempt.user_agent || undefined}>
          {attempt.user_agent || "—"}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        eyebrow="Quản trị hệ thống"
        title="Bảo mật"
        description="Theo dõi lần đăng nhập nền tảng (thành công/thất bại/bị khóa). Thao tác khóa/mở tài khoản, xác minh email và thu hồi phiên thực hiện tại chi tiết tài khoản."
        actions={
          <button
            type="button"
            onClick={() => void attemptsList.refetch()}
            disabled={attemptsList.isFetching}
            className={cn(SA_BTN_SECONDARY, SA_FOCUS)}
          >
            <RefreshCw className={cn("h-4 w-4", attemptsList.isFetching && "motion-safe:animate-spin")} aria-hidden="true" />
            Làm mới
          </button>
        }
      />

      <Notice tone="muted" title="Quy trình xử lý">
        Khóa tài khoản sẽ vô hiệu hóa toàn bộ token hiện có; mở khóa yêu cầu đăng nhập lại. Tài khoản bị khóa trả 403 `account_locked` khi đăng nhập và được ghi vào danh sách này.
      </Notice>

      <div className="grid gap-3 sm:grid-cols-2">
        <Link
          href="/superadmin/users?locked=true"
          className={cn("flex min-h-16 items-center gap-3 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-panel)] px-4 py-3 transition-colors hover:bg-[var(--sa-panel-raised)]", SA_FOCUS)}
        >
          <Lock className="h-5 w-5 shrink-0 text-[var(--sa-warning)]" aria-hidden="true" />
          <span>
            <span className="block text-sm font-semibold">Tài khoản đang bị khóa</span>
            <span className={cn("block text-xs", SA_MUTED)}>Mở danh sách tài khoản lọc `locked=true`</span>
          </span>
        </Link>
        <Link
          href="/superadmin/audit-logs?status=denied"
          className={cn("flex min-h-16 items-center gap-3 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-panel)] px-4 py-3 transition-colors hover:bg-[var(--sa-panel-raised)]", SA_FOCUS)}
        >
          <ScrollText className="h-5 w-5 shrink-0 text-[var(--sa-accent)]" aria-hidden="true" />
          <span>
            <span className="block text-sm font-semibold">Thao tác bị từ chối</span>
            <span className={cn("block text-xs", SA_MUTED)}>Nhật ký kiểm toán lọc `status=denied`</span>
          </span>
        </Link>
      </div>

      <Panel title="Lịch sử đăng nhập nền tảng" description="Nguồn: GET /superadmin/security/login-attempts">
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="security-email" className={SA_LABEL}>Email tài khoản</label>
            <input
              id="security-email"
              type="search"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setPage(1);
              }}
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
              placeholder="email@example.com"
            />
          </div>
          <div>
            <label htmlFor="security-outcome" className={SA_LABEL}>Kết quả</label>
            <select
              id="security-outcome"
              value={outcome}
              onChange={(event) => {
                setOutcome(event.target.value);
                setPage(1);
              }}
              className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
            >
              <option value="">Tất cả</option>
              <option value="failed">Thất bại</option>
              <option value="success">Thành công</option>
              <option value="locked">Bị khóa</option>
            </select>
          </div>
          <div>
            <label htmlFor="security-from" className={SA_LABEL}>Từ ngày</label>
            <DatePicker
              id="security-from"
              mode="date"
              tone="superadmin"
              value={from}
              onChange={setFrom}
              className="mt-1.5"
            />
          </div>
          <div>
            <label htmlFor="security-to" className={SA_LABEL}>Đến ngày</label>
            <DatePicker
              id="security-to"
              mode="date"
              tone="superadmin"
              value={to}
              onChange={setTo}
              className="mt-1.5"
            />
          </div>
        </div>
        <DateRangePresets
          tone="superadmin"
          className="mb-4"
          onSelect={(range) => {
            setDateRange(range);
            setPage(1);
          }}
        />

        <ResourceTable
          label="Danh sách lần đăng nhập nền tảng"
          rows={attemptsList.rows}
          columns={columns}
          rowKey={(attempt) => attempt.id}
          loading={attemptsList.isLoading}
          error={attemptsList.isError ? attemptsList.error : null}
          isFetching={attemptsList.isFetching}
          onRetry={() => void attemptsList.refetch()}
          pageInfo={attemptsList.pageInfo}
          onPageChange={setPage}
          itemLabel="lần đăng nhập"
          emptyMessage="Không có lần đăng nhập nào phù hợp."
          minWidth={900}
        />
      </Panel>

      <p className={cn("flex items-center gap-2 text-xs", SA_MUTED)}>
        <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
        Mỗi tài khoản có danh sách phiên riêng tại trang chi tiết; thu hồi một phiên không ảnh hưởng các phiên khác.
      </p>
    </div>
  );
}
