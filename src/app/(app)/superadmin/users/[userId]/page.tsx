"use client";

import { use, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  KeyRound,
  Lock,
  MailCheck,
  MonitorSmartphone,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Unlock,
  UserCog,
  Users,
} from "lucide-react";
import api from "@/lib/api";
import { toast } from "sonner";
import {
  describeMutationError,
  firstFieldError,
  getApiFieldErrors,
  isApiUnavailable,
  isNotFound,
  useSuperAdminDetail,
  useSuperAdminList,
  useSuperAdminSingleton,
} from "@/lib/superadmin/api";
import { PERMISSIONS, ROLE_LABELS, superadminEndpoint } from "@/lib/superadmin/contract";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import UserAccountModal from "@/components/superadmin/UserAccountModal";
import {
  AccessDeniedBlock,
  ApiUnavailableBlock,
  ConfirmDialog,
  EmptyBlock,
  ErrorBlock,
  FieldError,
  LoadingBlock,
  Modal,
  Notice,
  PageHeader,
  Panel,
  RetryButton,
  SA_BTN,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_INPUT,
  SA_LABEL,
  SA_MUTED,
  SA_SELECT,
  StatusBadge,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";

type UserMembership = {
  tenant_id?: string;
  tenant_name?: string | null;
  tenant_status?: string | null;
  role?: string | null;
  created_at?: string | null;
};

type UserSession = {
  id: string | number;
  name?: string | null;
  abilities?: string[] | null;
  last_used_at?: string | null;
  created_at?: string | null;
};

type UserDetail = {
  id: string | number;
  name?: string | null;
  email?: string | null;
  email_verified_at?: string | null;
  is_super_admin?: boolean;
  platform_role?: string | null;
  effective_platform_role?: string | null;
  locked_at?: string | null;
  locked_reason?: string | null;
  is_locked?: boolean | null;
  failed_login_attempts?: number | null;
  last_login_at?: string | null;
  last_login_ip?: string | null;
  created_at?: string | null;
  memberships?: UserMembership[] | null;
  sessions?: UserSession[] | null;
};

type RolesPayload = {
  roles?: Array<{ name: string; permissions: string[] }>;
  permissions?: Record<string, string>;
};

type LoginAttempt = {
  id: string | number;
  email?: string | null;
  ip?: string | null;
  outcome?: string | null;
  failure_reason?: string | null;
  user_agent?: string | null;
  created_at?: string | null;
};

const MAX_ATTEMPTS = 10;

const dateTime = (value?: string | null): string => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const roleLabel = (role?: string | null): string =>
  role ? (ROLE_LABELS[role] ?? role) : "Chưa gán";

function UserDetailContent({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = use(params);
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.usersView);
  const canManage = access.can(PERMISSIONS.usersManage);
  const canManageAccounts = access.role === "super_admin" && canManage;
  const canSessions = access.can(PERMISSIONS.usersSessionsManage);
  const canRoles = access.can(PERMISSIONS.rolesManage);

  const detailQuery = useSuperAdminDetail<UserDetail>("users", userId, canView);
  const rolesQuery = useSuperAdminSingleton<RolesPayload>(
    "roles",
    undefined,
    canView && canRoles,
  );

  const user = detailQuery.data ?? null;
  const attemptsList = useSuperAdminList<LoginAttempt>(
    "security/login-attempts",
    { email: user?.email ?? "", per_page: MAX_ATTEMPTS },
    canView && Boolean(user?.email),
  );

  const [verifyBusy, setVerifyBusy] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [statusReason, setStatusReason] = useState("");
  const [statusBusy, setStatusBusy] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<UserSession | null>(null);
  const [revokeAllOpen, setRevokeAllOpen] = useState(false);
  const [revokeBusy, setRevokeBusy] = useState(false);
  const [revokeError, setRevokeError] = useState<string | null>(null);
  const [roleOpen, setRoleOpen] = useState(false);
  const [roleName, setRoleName] = useState("");
  const [roleReason, setRoleReason] = useState("");
  const [roleBusy, setRoleBusy] = useState(false);
  const [roleError, setRoleError] = useState<string | null>(null);
  const [accountEditOpen, setAccountEditOpen] = useState(false);

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader title="Chi tiết tài khoản" />
        <AccessDeniedBlock message="Bạn không có quyền xem tài khoản (users.view)." />
      </div>
    );
  }

  const locked = Boolean(user?.is_locked || user?.locked_at);
  const memberships = Array.isArray(user?.memberships) ? user.memberships : [];
  const sessions = Array.isArray(user?.sessions) ? user.sessions : [];
  const attempts = attemptsList.rows;
  const roleOptions = (() => {
    const grantable = access.grantableRoles;
    if (grantable.length > 0) return grantable;
    return (rolesQuery.data?.roles ?? []).map((role) => role.name);
  })();

  const refresh = () => {
    void detailQuery.refetch();
    void attemptsList.refetch();
  };

  const verifyEmail = async () => {
    if (!user || verifyBusy) return;
    setVerifyBusy(true);
    try {
      await api.post(`${superadminEndpoint("users", String(user.id))}/verify-email`);
      toast.success("Đã đánh dấu email đã xác minh.");
      void detailQuery.refetch();
    } catch (error: unknown) {
      toast.error(describeMutationError(error, "Xác minh email thất bại."));
    } finally {
      setVerifyBusy(false);
    }
  };

  const openStatus = () => {
    setStatusReason("");
    setStatusError(null);
    setStatusOpen(true);
  };

  const confirmStatus = async () => {
    if (!user || statusBusy) return;
    if (!locked && !statusReason.trim()) {
      setStatusError("Vui lòng nhập lý do khóa tài khoản.");
      return;
    }
    setStatusBusy(true);
    setStatusError(null);
    try {
      if (locked) {
        await api.post(`${superadminEndpoint("users", String(user.id))}/unlock`, {
          reason: statusReason.trim() || undefined,
        });
        toast.success("Đã mở khóa tài khoản; người dùng cần đăng nhập lại.");
      } else {
        await api.put(`${superadminEndpoint("users", String(user.id))}/lock`, {
          reason: statusReason.trim(),
        });
        toast.success("Đã khóa tài khoản và vô hiệu hóa toàn bộ phiên hiện có.");
      }
      setStatusOpen(false);
      void detailQuery.refetch();
    } catch (error: unknown) {
      const fieldErrors = getApiFieldErrors(error);
      const message =
        firstFieldError(fieldErrors, "reason") ||
        firstFieldError(fieldErrors, "user") ||
        describeMutationError(error, "Cập nhật trạng thái tài khoản thất bại.");
      setStatusError(message);
      toast.error(message);
    } finally {
      setStatusBusy(false);
    }
  };

  const confirmRevoke = async () => {
    if (!user || revokeBusy) return;
    const target = revokeTarget;
    if (!target && !revokeAllOpen) return;
    setRevokeBusy(true);
    setRevokeError(null);
    try {
      if (target) {
        await api.delete(
          `${superadminEndpoint("users", String(user.id))}/sessions/${encodeURIComponent(String(target.id))}`,
        );
        toast.success("Đã thu hồi phiên đăng nhập.");
      } else {
        await api.delete(`${superadminEndpoint("users", String(user.id))}/sessions`);
        toast.success("Đã thu hồi toàn bộ phiên đăng nhập.");
      }
      setRevokeTarget(null);
      setRevokeAllOpen(false);
      void detailQuery.refetch();
    } catch (error: unknown) {
      const message = describeMutationError(error, "Không thể thu hồi phiên đăng nhập.");
      setRevokeError(message);
      toast.error(message);
    } finally {
      setRevokeBusy(false);
    }
  };

  const openRole = () => {
    setRoleName(user?.platform_role || user?.effective_platform_role || "");
    setRoleReason("");
    setRoleError(null);
    setRoleOpen(true);
  };

  const confirmRole = async () => {
    if (!user || roleBusy) return;
    if (!roleName) {
      setRoleError("Vui lòng chọn vai trò nền tảng.");
      return;
    }
    setRoleBusy(true);
    setRoleError(null);
    try {
      await api.put(`${superadminEndpoint("users", String(user.id))}/platform-role`, {
        platform_role: roleName,
        reason: roleReason.trim() || undefined,
      });
      toast.success("Đã cập nhật vai trò nền tảng.");
      setRoleOpen(false);
      void detailQuery.refetch();
    } catch (error: unknown) {
      const fieldErrors = getApiFieldErrors(error);
      const message =
        firstFieldError(fieldErrors, "platform_role") ||
        describeMutationError(error, "Cập nhật vai trò thất bại.");
      setRoleError(message);
      toast.error(message);
    } finally {
      setRoleBusy(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 sm:space-y-6">
      <Link
        href="/superadmin/users"
        className={cn(
          "inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-[var(--sa-muted)] transition hover:text-[var(--sa-text)]",
          SA_FOCUS,
        )}
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Danh sách tài khoản
      </Link>

      <PageHeader
        eyebrow="Chi tiết tài khoản"
        title={user?.name?.trim() || user?.email?.trim() || (detailQuery.isLoading ? "Đang tải tài khoản…" : "Chi tiết tài khoản")}
        description={user?.email ? `Email: ${user.email}` : undefined}
        actions={
          <>
            <button type="button" onClick={refresh} disabled={detailQuery.isFetching} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
              <RefreshCw className={cn("h-4 w-4", detailQuery.isFetching && "motion-safe:animate-spin")} aria-hidden="true" />
              Làm mới
            </button>
            {user && canManageAccounts ? (
              <button type="button" onClick={() => setAccountEditOpen(true)} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
                <Pencil className="h-4 w-4" aria-hidden="true" />
                Sửa tài khoản
              </button>
            ) : null}
            {user && canManage ? (
              <>
                {!user.email_verified_at ? (
                  <button type="button" onClick={() => void verifyEmail()} disabled={verifyBusy} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
                    <MailCheck className="h-4 w-4" aria-hidden="true" />
                    {verifyBusy ? "Đang xác minh…" : "Xác minh email"}
                  </button>
                ) : null}
                <button type="button" onClick={openStatus} className={cn(SA_BTN, SA_FOCUS)}>
                  {locked ? <Unlock className="h-4 w-4" aria-hidden="true" /> : <Lock className="h-4 w-4" aria-hidden="true" />}
                  {locked ? "Mở khóa tài khoản" : "Khóa tài khoản"}
                </button>
              </>
            ) : null}
          </>
        }
      />

      {detailQuery.isLoading ? (
        <LoadingBlock label="Đang tải thông tin tài khoản…" />
      ) : detailQuery.isError ? (
        <div className="space-y-3">
          {isApiUnavailable(detailQuery.error) || isNotFound(detailQuery.error) ? (
            <Notice tone="warning" title="Không tải được chi tiết tài khoản" role="alert">
              Không tìm thấy tài khoản hoặc API chi tiết người dùng chưa sẵn sàng ({superadminEndpoint("users", userId)}).
            </Notice>
          ) : (
            <ErrorBlock
              error={detailQuery.error}
              title="Không tải được thông tin tài khoản"
              onRetry={() => void detailQuery.refetch()}
              retrying={detailQuery.isFetching}
            />
          )}
          <RetryButton onClick={() => void detailQuery.refetch()} busy={detailQuery.isFetching} />
        </div>
      ) : !user ? (
        <EmptyBlock>Không có dữ liệu tài khoản.</EmptyBlock>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Panel title="Hồ sơ tài khoản" className="sm:col-span-2">
            <dl className="grid gap-3 sm:grid-cols-2">
              <div>
                <dt className={cn("text-xs", SA_MUTED)}>Tên</dt>
                <dd className="mt-0.5 text-sm font-medium">{user.name || "Chưa đặt tên"}</dd>
              </div>
              <div>
                <dt className={cn("text-xs", SA_MUTED)}>Email</dt>
                <dd className="mt-0.5 break-all text-sm font-medium">{user.email || "Chưa có"}</dd>
              </div>
              <div>
                <dt className={cn("text-xs", SA_MUTED)}>Xác minh email</dt>
                <dd className="mt-0.5"><StatusBadge status={user.email_verified_at ? "verified" : "unverified"} /></dd>
              </div>
              <div>
                <dt className={cn("text-xs", SA_MUTED)}>Trạng thái tài khoản</dt>
                <dd className="mt-0.5"><StatusBadge status={locked ? "locked" : "active"} /></dd>
              </div>
              <div>
                <dt className={cn("text-xs", SA_MUTED)}>Vai trò nền tảng</dt>
                <dd className="mt-0.5 flex flex-wrap items-center gap-2 text-sm">
                  {user.is_super_admin ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--sa-accent)]">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Super Admin
                    </span>
                  ) : null}
                  <span>{roleLabel(user.effective_platform_role || user.platform_role)}</span>
                  {canRoles ? (
                    <button type="button" onClick={openRole} className={cn(SA_BTN_SECONDARY, "min-h-8 px-2 text-xs", SA_FOCUS)}>
                      <UserCog className="h-3.5 w-3.5" aria-hidden="true" />
                      Gán vai trò
                    </button>
                  ) : null}
                </dd>
              </div>
              <div>
                <dt className={cn("text-xs", SA_MUTED)}>Ngày tạo</dt>
                <dd className="mt-0.5 text-sm">{dateTime(user.created_at)}</dd>
              </div>
              <div>
                <dt className={cn("text-xs", SA_MUTED)}>Đăng nhập gần nhất</dt>
                <dd className="mt-0.5 text-sm">
                  {dateTime(user.last_login_at)}
                  {user.last_login_ip ? <span className={cn("ml-1 font-mono text-xs", SA_MUTED)}>{user.last_login_ip}</span> : null}
                </dd>
              </div>
              <div>
                <dt className={cn("text-xs", SA_MUTED)}>Số lần đăng nhập lỗi</dt>
                <dd className="mt-0.5 text-sm tabular-nums">{user.failed_login_attempts ?? 0}</dd>
              </div>
              {user.locked_reason ? (
                <div className="sm:col-span-2">
                  <dt className={cn("text-xs", SA_MUTED)}>Lý do khóa</dt>
                  <dd className="mt-0.5 text-sm">{user.locked_reason}</dd>
                </div>
              ) : null}
            </dl>
            <p className={cn("mt-3 text-xs", SA_MUTED)}>
              Khóa tài khoản xóa toàn bộ token hiện có; mở khóa yêu cầu người dùng đăng nhập lại.
            </p>
          </Panel>

          <Panel title="Membership theo cửa hàng" className="sm:col-span-2" actions={<Users className="h-4 w-4 text-[var(--sa-accent)]" aria-hidden="true" />}>
            {memberships.length === 0 ? (
              <EmptyBlock>Tài khoản chưa thuộc cửa hàng nào.</EmptyBlock>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2">
                {memberships.map((membership) => (
                  <li key={membership.tenant_id ?? `${membership.tenant_name}-${membership.role}`} className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
                    {membership.tenant_id ? (
                      <Link
                        href={`/superadmin/tenants/${encodeURIComponent(membership.tenant_id)}`}
                        className={cn("inline-flex min-h-9 items-center font-medium text-[var(--sa-accent)] hover:underline", SA_FOCUS)}
                      >
                        {membership.tenant_name?.trim() || membership.tenant_id}
                      </Link>
                    ) : (
                      <p className="font-medium">{membership.tenant_name || "Không rõ cửa hàng"}</p>
                    )}
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--sa-muted)]">
                      <span>Vai trò cửa hàng: {membership.role || "owner"}</span>
                      {membership.tenant_status ? <StatusBadge status={membership.tenant_status} /> : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <p className={cn("mt-3 text-xs", SA_MUTED)}>Quyền cửa hàng không cộng vào quyền nền tảng.</p>
          </Panel>

          <Panel
            title="Phiên đăng nhập"
            actions={<MonitorSmartphone className="h-4 w-4 text-[var(--sa-accent)]" aria-hidden="true" />}
          >
            {sessions.length === 0 ? (
              <EmptyBlock>Không có phiên đăng nhập nào.</EmptyBlock>
            ) : (
              <ul className="space-y-2">
                {sessions.map((session) => (
                  <li key={String(session.id)} className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2 text-sm">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="break-words font-medium">{session.name || `Token #${session.id}`}</p>
                        <p className={cn("text-xs", SA_MUTED)}>
                          Tạo: {dateTime(session.created_at)} · Dùng gần nhất: {dateTime(session.last_used_at)}
                        </p>
                      </div>
                      {canSessions ? (
                        <button
                          type="button"
                          onClick={() => {
                            setRevokeError(null);
                            setRevokeTarget(session);
                          }}
                          className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
                        >
                          Thu hồi
                        </button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {canSessions && sessions.length > 1 ? (
              <div className="mt-3">
                <button
                  type="button"
                  onClick={() => {
                    setRevokeError(null);
                    setRevokeAllOpen(true);
                  }}
                  className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Thu hồi tất cả phiên
                </button>
              </div>
            ) : null}
            <p className={cn("mt-3 text-xs", SA_MUTED)}>Thu hồi một phiên không ảnh hưởng các phiên khác.</p>
          </Panel>

          <Panel title="Đăng nhập thất bại" actions={<AlertCircle className="h-4 w-4 text-[var(--sa-warning)]" aria-hidden="true" />}>
            {attemptsList.isLoading ? (
              <LoadingBlock label="Đang tải lịch sử đăng nhập…" />
            ) : attemptsList.isError ? (
              isApiUnavailable(attemptsList.error) ? (
                <ApiUnavailableBlock
                  endpoint="GET /superadmin/security/login-attempts"
                  onRetry={() => void attemptsList.refetch()}
                  retrying={attemptsList.isFetching}
                />
              ) : (
                <ErrorBlock error={attemptsList.error} onRetry={() => void attemptsList.refetch()} retrying={attemptsList.isFetching} />
              )
            ) : attempts.length === 0 ? (
              <EmptyBlock>Không có lần đăng nhập nào gần đây.</EmptyBlock>
            ) : (
              <ul className="space-y-2">
                {attempts.map((attempt) => (
                  <li key={String(attempt.id)} className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge
                        status={attempt.outcome === "success" ? "success" : "failed"}
                        label={attempt.outcome === "success" ? "Thành công" : attempt.outcome === "locked" ? "Bị khóa" : "Thất bại"}
                      />
                      <span className={SA_MUTED}>{dateTime(attempt.created_at)}</span>
                    </div>
                    <p className={cn("mt-1 break-all", SA_MUTED)}>
                      IP: {attempt.ip || "—"} · {attempt.failure_reason || "không có lý do"}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      )}

      {user && statusOpen ? (
        <ConfirmDialog
          title={locked ? "Mở khóa tài khoản" : "Khóa tài khoản"}
          description={`Tài khoản: ${user.email || user.name || user.id}`}
          confirmLabel={locked ? "Mở khóa" : "Khóa tài khoản"}
          tone={locked ? "primary" : "danger"}
          busy={statusBusy}
          error={statusError}
          onCancel={() => setStatusOpen(false)}
          onConfirm={() => void confirmStatus()}
        >
          <p className={cn("text-sm", SA_MUTED)}>
            {locked
              ? "Mở khóa cho phép người dùng đăng nhập lại từ đầu; phiên cũ không tự khôi phục."
              : "Khóa tài khoản sẽ xóa toàn bộ token/phiên đang mở của tài khoản này."}
          </p>
          <div>
            <label htmlFor="user-status-reason" className={SA_LABEL}>
              Lý do {locked ? "(không bắt buộc)" : "(bắt buộc)"}
            </label>
            <textarea
              id="user-status-reason"
              value={statusReason}
              onChange={(event) => setStatusReason(event.target.value)}
              rows={3}
              className={cn(SA_INPUT, "mt-1.5 h-auto py-2", SA_FOCUS)}
            />
          </div>
        </ConfirmDialog>
      ) : null}

      {(revokeTarget || revokeAllOpen) && user ? (
        <ConfirmDialog
          title={revokeTarget ? "Thu hồi phiên đăng nhập" : "Thu hồi toàn bộ phiên"}
          description={
            revokeTarget
              ? `Phiên: ${revokeTarget.name || `Token #${revokeTarget.id}`}`
              : `Tài khoản: ${user.email || user.name}`
          }
          confirmLabel="Thu hồi"
          tone="danger"
          busy={revokeBusy}
          error={revokeError}
          onCancel={() => {
            setRevokeTarget(null);
            setRevokeAllOpen(false);
          }}
          onConfirm={() => void confirmRevoke()}
        >
          <p className={cn("text-sm", SA_MUTED)}>
            {revokeTarget
              ? "Phiên này sẽ bị đăng xuất ngay lập tức; các phiên khác không đổi."
              : "Toàn bộ phiên của tài khoản sẽ bị đăng xuất; người dùng phải đăng nhập lại."}
          </p>
        </ConfirmDialog>
      ) : null}

      {user && roleOpen ? (
        <Modal
          title="Gán vai trò nền tảng"
          description={`Tài khoản: ${user.email || user.name}. Chỉ gán được vai trò trong nhóm quyền hiện có của bạn.`}
          onClose={() => setRoleOpen(false)}
        >
          <div className="space-y-4">
            {rolesQuery.isLoading ? (
              <LoadingBlock label="Đang tải vai trò…" />
            ) : (
              <div>
                <label htmlFor="user-platform-role" className={SA_LABEL}>Vai trò nền tảng</label>
                <select
                  id="user-platform-role"
                  value={roleName}
                  onChange={(event) => setRoleName(event.target.value)}
                  className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
                >
                  <option value="">-- Chọn vai trò --</option>
                  {roleOptions.map((name) => (
                    <option key={name} value={name}>
                      {ROLE_LABELS[name] ?? name} ({name})
                    </option>
                  ))}
                </select>
                {roleOptions.length === 0 ? (
                  <p className={cn("mt-1 text-xs", SA_MUTED)}>Không có vai trò nào được phép gán ngoài phạm vi quyền của bạn.</p>
                ) : null}
              </div>
            )}
            <div>
              <label htmlFor="user-role-reason" className={SA_LABEL}>Lý do (không bắt buộc)</label>
              <textarea
                id="user-role-reason"
                value={roleReason}
                onChange={(event) => setRoleReason(event.target.value)}
                rows={2}
                className={cn(SA_INPUT, "mt-1.5 h-auto py-2", SA_FOCUS)}
              />
            </div>
            {roleError ? <FieldError id="user-role-error" message={roleError} /> : null}
            <p className={cn("text-xs", SA_MUTED)}>
              Không thể tự thay đổi vai trò của mình hoặc hạ quyền super admin cuối cùng.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRoleOpen(false)} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
                Hủy
              </button>
              <button type="button" onClick={() => void confirmRole()} disabled={roleBusy} className={cn(SA_BTN, SA_FOCUS)}>
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                {roleBusy ? "Đang lưu…" : "Lưu vai trò"}
              </button>
            </div>
          </div>
        </Modal>
      ) : null}

      {user && accountEditOpen ? (
        <UserAccountModal
          key={`edit-${user.id}`}
          mode="edit"
          user={user}
          onClose={() => setAccountEditOpen(false)}
          onSaved={() => void detailQuery.refetch()}
        />
      ) : null}
    </div>
  );
}

export default function SuperAdminUserDetailPage({ params }: { params: Promise<{ userId: string }> }) {
  return <UserDetailContent params={params} />;
}
