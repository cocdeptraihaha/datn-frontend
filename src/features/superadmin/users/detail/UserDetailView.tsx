"use client";

import { use, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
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
  isApiUnavailable,
  isNotFound,
  useSuperAdminDetail,
  useSuperAdminList,
  useSuperAdminSingleton,
} from "@/lib/superadmin/api";
import { PERMISSIONS, superadminEndpoint } from "@/lib/superadmin/contract";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import UserAccountModal from "@/components/superadmin/UserAccountModal";
import {
  AccessDeniedBlock,
  ApiUnavailableBlock,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  Notice,
  PageHeader,
  Panel,
  RetryButton,
  SA_BTN,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_MUTED,
  StatusBadge,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import {
  detailDateTime as dateTime,
  MAX_LOGIN_ATTEMPTS,
  roleLabel,
  type LoginAttempt,
  type RolesPayload,
  type UserDetail,
  type UserSession,
} from "./types";
import UserStatusDialog from "./UserStatusDialog";
import RevokeSessionDialog from "./RevokeSessionDialog";
import PlatformRoleDialog from "./PlatformRoleDialog";

export default function UserDetailView({ params }: { params: Promise<{ userId: string }> }) {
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
    { email: user?.email ?? "", per_page: MAX_LOGIN_ATTEMPTS },
    canView && Boolean(user?.email),
  );

  const [verifyBusy, setVerifyBusy] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<{ session: UserSession | null; all: boolean } | null>(null);
  const [roleOpen, setRoleOpen] = useState(false);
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
                <button type="button" onClick={() => setStatusOpen(true)} className={cn(SA_BTN, SA_FOCUS)}>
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
                    <button type="button" onClick={() => setRoleOpen(true)} className={cn(SA_BTN_SECONDARY, "min-h-8 px-2 text-xs", SA_FOCUS)}>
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
                          onClick={() => setRevokeTarget({ session, all: false })}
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
                  onClick={() => setRevokeTarget({ session: null, all: true })}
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
        <UserStatusDialog
          key={`status-${user.id}-${locked ? "locked" : "active"}`}
          user={user}
          onClose={() => setStatusOpen(false)}
          onDone={() => {
            setStatusOpen(false);
            void detailQuery.refetch();
          }}
        />
      ) : null}

      {user && revokeTarget ? (
        <RevokeSessionDialog
          key={`revoke-${revokeTarget.session?.id ?? "all"}`}
          user={user}
          session={revokeTarget.session}
          revokeAll={revokeTarget.all}
          onClose={() => setRevokeTarget(null)}
          onDone={() => {
            setRevokeTarget(null);
            void detailQuery.refetch();
          }}
        />
      ) : null}

      {user && roleOpen ? (
        <PlatformRoleDialog
          key={`role-${user.id}`}
          user={user}
          roleOptions={roleOptions}
          loading={rolesQuery.isLoading}
          onClose={() => setRoleOpen(false)}
          onDone={() => {
            setRoleOpen(false);
            void detailQuery.refetch();
          }}
        />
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
