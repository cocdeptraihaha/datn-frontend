"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Calendar,
  Mail,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import api from "@/lib/api";
import { toast } from "sonner";
import {
  describeMutationError,
  useSuperAdminList,
} from "@/lib/superadmin/api";
import { PERMISSIONS, ROLE_OPTIONS, superadminEndpoint } from "@/lib/superadmin/contract";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import UserAccountModal from "@/components/superadmin/UserAccountModal";
import {
  AccessDeniedBlock,
  ConfirmDialog,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Panel,
  SA_BTN,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_INPUT,
  SA_LABEL,
  SA_MUTED,
  SA_PANEL,
  SA_SELECT,
  SA_TD,
  SA_TH,
  SaPagination,
  StatusBadge,
  TableShell,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";

interface UserItem {
  id: number;
  name: string;
  email: string;
  email_verified_at?: string | null;
  is_super_admin: boolean;
  platform_role?: string | { name?: string | null; slug?: string | null } | null;
  created_at: string;
  tenants?: Array<{
    id: string;
    domains?: Array<{ domain: string }>;
    pivot?: { role?: string | null } | null;
  }> | null;
}

const PER_PAGE = 15;

export default function SuperAdminUsersPage() {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.usersView);
  const canManage = access.can(PERMISSIONS.usersManage);
  const isSuperAdmin = access.role === "super_admin";
  const canManageAccounts = isSuperAdmin && canManage;

  const [accountModal, setAccountModal] = useState<
    { mode: "create" } | { mode: "edit"; user: UserItem } | null
  >(null);

  const [search, setSearch] = useState("");
  const [filterSuperAdmin, setFilterSuperAdmin] = useState("");
  const [filterRole, setFilterRole] = useState("");
  const [filterLocked, setFilterLocked] = useState("");
  const [page, setPage] = useState(1);

  const [toggleTarget, setToggleTarget] = useState<UserItem | null>(null);
  const [toggleBusy, setToggleBusy] = useState(false);
  const [toggleError, setToggleError] = useState<string | null>(null);

  const params = useMemo(() => {
    const next: Record<string, string | number> = { page, per_page: PER_PAGE };
    if (search.trim()) next.search = search.trim();
    if (filterSuperAdmin) next.is_super_admin = filterSuperAdmin;
    if (filterRole) next.platform_role = filterRole;
    if (filterLocked) next.locked = filterLocked;
    return next;
  }, [search, filterSuperAdmin, filterRole, filterLocked, page]);

  const usersQuery = useSuperAdminList<UserItem>("users", params, canView);
  const users = usersQuery.rows;
  const info = usersQuery.pageInfo;
  const loading = usersQuery.isLoading;

  useEffect(() => {
    if (!usersQuery.isError) return;
    console.error("[superadmin/users] list error", usersQuery.error);
  }, [usersQuery.isError, usersQuery.error]);

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Quản lý nền tảng" title="Tài khoản" />
        <AccessDeniedBlock message="Bạn không có quyền xem tài khoản (users.view)." />
      </div>
    );
  }

  const openToggle = (user: UserItem) => {
    setToggleTarget(user);
    setToggleError(null);
  };

  const confirmToggle = async () => {
    if (!toggleTarget || toggleBusy) return;
    const nextVal = !toggleTarget.is_super_admin;
    setToggleBusy(true);
    setToggleError(null);
    try {
      await api.put(`${superadminEndpoint("users", toggleTarget.id)}/super-admin`, {
        is_super_admin: nextVal,
      });
      toast.success(
        nextVal
          ? `Đã cấp quyền Super Admin cho ${toggleTarget.email}.`
          : `Đã thu hồi quyền Super Admin của ${toggleTarget.email}.`,
      );
      setToggleTarget(null);
      void usersQuery.refetch();
    } catch (error: unknown) {
      const message = describeMutationError(error, "Thao tác phân quyền thất bại.");
      setToggleError(message);
      toast.error(message);
    } finally {
      setToggleBusy(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        eyebrow="Quản lý nền tảng"
        title="Tài khoản"
        description="Tài khoản trung tâm trên toàn nền tảng, xác minh email, quyền nền tảng và membership theo cửa hàng. Quyền cửa hàng không cộng vào quyền nền tảng."
        actions={
          <>
            {canManageAccounts ? (
              <button
                type="button"
                onClick={() => setAccountModal({ mode: "create" })}
                className={cn(SA_BTN, SA_FOCUS)}
              >
                <Plus className="h-4 w-4" aria-hidden="true" /> Tạo tài khoản
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => void usersQuery.refetch()}
              disabled={usersQuery.isFetching}
              className={cn(SA_BTN_SECONDARY, SA_FOCUS)}
            >
              <RefreshCw className={cn("h-4 w-4", usersQuery.isFetching && "motion-safe:animate-spin")} aria-hidden="true" />
              Làm mới
            </button>
          </>
        }
      />

      <Panel title="Tìm kiếm & lọc">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setPage(1);
              void usersQuery.refetch();
            }}
            className="relative sm:col-span-2"
          >
            <label htmlFor="user-search" className="sr-only">
              Tìm tài khoản
            </label>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sa-muted)]" aria-hidden="true" />
            <input
              id="user-search"
              type="search"
              placeholder="Tìm theo tên hoặc email…"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              className={cn(SA_INPUT, "pl-9", SA_FOCUS)}
            />
          </form>
          <div>
            <label htmlFor="user-role-filter" className={SA_LABEL}>
              Quyền nền tảng
            </label>
            <select
              id="user-role-filter"
              value={filterSuperAdmin}
              onChange={(event) => {
                setFilterSuperAdmin(event.target.value);
                setPage(1);
              }}
              className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
            >
              <option value="">Tất cả quyền hạn</option>
              <option value="true">Chỉ Super Admin</option>
              <option value="false">Merchant / Người dùng thường</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="user-role-filter" className={SA_LABEL}>Vai trò nền tảng</label>
              <select
                id="user-role-filter"
                value={filterRole}
                onChange={(event) => {
                  setFilterRole(event.target.value);
                  setPage(1);
                }}
                className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
              >
                <option value="">Tất cả vai trò</option>
                {ROLE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="user-locked-filter" className={SA_LABEL}>Khóa tài khoản</label>
              <select
                id="user-locked-filter"
                value={filterLocked}
                onChange={(event) => {
                  setFilterLocked(event.target.value);
                  setPage(1);
                }}
                className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
              >
                <option value="">Tất cả</option>
                <option value="true">Đang bị khóa</option>
                <option value="false">Không bị khóa</option>
              </select>
            </div>
          </div>
        </div>
      </Panel>

      {loading ? (
        <LoadingBlock label="Đang tải danh sách người dùng…" />
      ) : usersQuery.isError ? (
        <ErrorBlock
          error={usersQuery.error}
          title="Không tải được danh sách người dùng"
          onRetry={() => void usersQuery.refetch()}
          retrying={usersQuery.isFetching}
        />
      ) : users.length === 0 ? (
        <EmptyBlock>
          <Users className="h-8 w-8" aria-hidden="true" />
          <p>Không tìm thấy người dùng.</p>
        </EmptyBlock>
      ) : (
        <div className={cn(SA_PANEL, "overflow-hidden")}>
          <TableShell label="Danh sách tài khoản">
            <table className="w-full min-w-[900px] border-collapse text-left text-sm">
              <thead className="bg-[var(--sa-panel-raised)]">
                <tr>
                  <th scope="col" className={SA_TH}>Họ tên & email</th>
                  <th scope="col" className={SA_TH}>Xác minh email</th>
                  <th scope="col" className={SA_TH}>Quyền nền tảng</th>
                  <th scope="col" className={SA_TH}>Cửa hàng (membership)</th>
                  <th scope="col" className={SA_TH}>Ngày đăng ký</th>
                  <th scope="col" className={cn(SA_TH, "text-right")}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => {
                  const roleName =
                    typeof user.platform_role === "string"
                      ? user.platform_role
                      : user.platform_role?.name || user.platform_role?.slug || null;
                  return (
                    <tr key={user.id} className="border-b border-[var(--sa-border)] last:border-0">
                      <td className={SA_TD}>
                        <Link
                          href={`/superadmin/users/${user.id}`}
                          className={cn("block font-semibold text-[var(--sa-accent)] hover:underline", SA_FOCUS)}
                        >
                          {user.name || "Chưa đặt tên"}
                        </Link>
                        <span className={cn("mt-0.5 flex items-center gap-1 text-xs", SA_MUTED)}>
                          <Mail className="h-3 w-3" aria-hidden="true" />
                          {user.email}
                        </span>
                      </td>
                      <td className={SA_TD}>
                        <StatusBadge status={user.email_verified_at ? "verified" : "unverified"} />
                      </td>
                      <td className={SA_TD}>
                        {user.is_super_admin ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[color:var(--sa-accent)] px-2.5 py-1 text-xs font-semibold text-[var(--sa-accent)]">
                            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            Super Admin
                          </span>
                        ) : (
                          <span className={cn("text-xs", SA_MUTED)}>Người dùng / Merchant</span>
                        )}
                        {roleName ? <div className={cn("mt-1 text-xs", SA_MUTED)}>Vai trò: {roleName}</div> : null}
                      </td>
                      <td className={SA_TD}>
                        {user.tenants && user.tenants.length > 0 ? (
                          <div className="flex max-w-xs flex-wrap gap-1.5">
                            {user.tenants.map((tenant) => (
                              <Link
                                key={tenant.id}
                                href={`/superadmin/tenants/${encodeURIComponent(tenant.id)}`}
                                className={cn(
                                  "inline-flex items-center gap-1 rounded-md border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-2 py-0.5 text-xs font-medium hover:underline",
                                  SA_FOCUS,
                                )}
                              >
                                <Building2 className="h-3 w-3" aria-hidden="true" />
                                {tenant.domains?.[0]?.domain || tenant.id} ({tenant.pivot?.role || "owner"})
                              </Link>
                            ))}
                          </div>
                        ) : (
                          <span className={cn("text-xs", SA_MUTED)}>Chưa có store</span>
                        )}
                      </td>
                      <td className={cn(SA_TD, "whitespace-nowrap text-xs", SA_MUTED)}>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                          {user.created_at ? new Date(user.created_at).toLocaleDateString("vi-VN") : "—"}
                        </span>
                      </td>
                      <td className={cn(SA_TD, "text-right")}>
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {canManageAccounts ? (
                            <button
                              type="button"
                              onClick={() => setAccountModal({ mode: "edit", user })}
                              className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Sửa
                            </button>
                          ) : null}
                          <Link
                            href={`/superadmin/users/${user.id}`}
                            className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
                          >
                            Chi tiết
                          </Link>
                          {canManage ? (
                            <button
                              type="button"
                              onClick={() => openToggle(user)}
                              className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
                            >
                              {user.is_super_admin ? "Hạ quyền" : "Cấp Super Admin"}
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableShell>
          {info && users.length > 0 ? (
            <SaPagination
              page={info.page}
              lastPage={info.lastPage}
              perPage={info.perPage}
              total={info.total}
              itemLabel="tài khoản"
              busy={usersQuery.isFetching}
              onPageChange={setPage}
            />
          ) : null}
        </div>
      )}

      {toggleTarget ? (
        <ConfirmDialog
          title={toggleTarget.is_super_admin ? "Thu hồi quyền Super Admin" : "Cấp quyền Super Admin"}
          description={`Tài khoản: ${toggleTarget.email}`}
          confirmLabel={toggleTarget.is_super_admin ? "Thu hồi quyền" : "Cấp quyền"}
          tone={toggleTarget.is_super_admin ? "danger" : "primary"}
          busy={toggleBusy}
          error={toggleError}
          onCancel={() => setToggleTarget(null)}
          onConfirm={() => void confirmToggle()}
        >
          <p className={cn("text-sm", SA_MUTED)}>
            Không thể tự thu hồi quyền của chính mình hoặc làm mất quản trị viên cuối cùng. Backend sẽ từ chối nếu vi phạm.
          </p>
        </ConfirmDialog>
      ) : null}

      {accountModal ? (
        <UserAccountModal
          key={accountModal.mode === "edit" ? `edit-${accountModal.user.id}` : "create"}
          mode={accountModal.mode}
          user={accountModal.mode === "edit" ? accountModal.user : null}
          onClose={() => setAccountModal(null)}
          onSaved={() => void usersQuery.refetch()}
        />
      ) : null}
    </div>
  );
}
