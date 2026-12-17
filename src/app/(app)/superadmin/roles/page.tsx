"use client";

import Link from "next/link";
import { RefreshCw, ShieldCheck, UserCog } from "lucide-react";
import { isApiUnavailable, useSuperAdminSingleton } from "@/lib/superadmin/api";
import {
  BACKEND_PERMISSION_LABELS,
  PERMISSIONS,
  ROLE_LABELS,
  describePermission,
} from "@/lib/superadmin/contract";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import {
  AccessDeniedBlock,
  ApiUnavailableBlock,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  Notice,
  PageHeader,
  Panel,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_LINK,
  SA_MUTED,
  StatusBadge,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";

type RoleRow = { name: string; permissions: string[] };
type RolesPayload = {
  roles?: RoleRow[];
  permissions?: Record<string, string>;
};

export default function SuperAdminRolesPage() {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.rolesView);
  const payload = useSuperAdminSingleton<RolesPayload>("roles", undefined, canView);

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Quản lý nền tảng" title="Vai trò & quyền nền tảng" />
        <AccessDeniedBlock message="Bạn không có quyền xem vai trò nền tảng (platform.view)." />
      </div>
    );
  }

  const roles = payload.data?.roles ?? [];
  const catalog = payload.data?.permissions ?? {};
  const knownPermissionKeys = [
    ...new Set([
      ...Object.keys(catalog),
      ...Object.keys(BACKEND_PERMISSION_LABELS),
      ...roles.flatMap((role) => role.permissions.filter((p) => p !== "*")),
    ]),
  ];

  const grouped = new Map<string, string[]>();
  for (const key of knownPermissionKeys) {
    const group = describePermission(key).group;
    const list = grouped.get(group) ?? [];
    list.push(key);
    grouped.set(group, list);
  }

  const labelFor = (key: string) => catalog[key] || BACKEND_PERMISSION_LABELS[key] || key;

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        eyebrow="Quản lý nền tảng"
        title="Vai trò & quyền nền tảng"
        description="Vai trò nền tảng được định nghĩa trong cấu hình RBAC của backend. Cổng quản trị hiển thị danh mục quyền và phân bổ từng vai trò; gán vai trò thực hiện tại chi tiết tài khoản (yêu cầu roles.manage)."
        actions={
          <>
            <Link href="/superadmin/users" className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
              <UserCog className="h-4 w-4" aria-hidden="true" />
              Gán vai trò tại tài khoản
            </Link>
            <button
              type="button"
              onClick={() => void payload.refetch()}
              disabled={payload.isFetching}
              className={cn(SA_BTN_SECONDARY, SA_FOCUS)}
            >
              <RefreshCw className={cn("h-4 w-4", payload.isFetching && "motion-safe:animate-spin")} aria-hidden="true" />
              Làm mới
            </button>
          </>
        }
      />

      <Notice tone="muted">
        Không tự nâng quyền vượt quyền hiện có; không tự đổi vai trò của mình; không thu hồi quyền super admin cuối cùng. Mọi thay đổi được ghi nhật ký kiểm toán.
      </Notice>

      {payload.isLoading ? (
        <LoadingBlock label="Đang tải vai trò nền tảng…" />
      ) : payload.isError ? (
        isApiUnavailable(payload.error) ? (
          <ApiUnavailableBlock endpoint="GET /superadmin/roles" onRetry={() => void payload.refetch()} retrying={payload.isFetching} />
        ) : (
          <ErrorBlock error={payload.error} title="Không tải được vai trò nền tảng" onRetry={() => void payload.refetch()} retrying={payload.isFetching} />
        )
      ) : roles.length === 0 ? (
        <EmptyBlock>API chưa trả danh sách vai trò.</EmptyBlock>
      ) : (
        <>
          <section aria-label="Danh sách vai trò nền tảng" className="grid gap-4 lg:grid-cols-2">
            {roles.map((role) => {
              const wildcard = role.permissions.includes("*");
              return (
                <article key={role.name} className="rounded-xl border border-[var(--sa-border)] bg-[var(--sa-panel)] p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="flex items-center gap-2 text-base font-semibold">
                        <ShieldCheck className="h-4 w-4 text-[var(--sa-accent)]" aria-hidden="true" />
                        {ROLE_LABELS[role.name] ?? role.name}
                      </h2>
                      <p className={cn("mt-0.5 font-mono text-xs", SA_MUTED)}>{role.name}</p>
                    </div>
                    <StatusBadge
                      status={wildcard ? "active" : "published"}
                      label={wildcard ? "Toàn quyền (*)" : `${role.permissions.length} quyền`}
                    />
                  </div>
                  {wildcard ? (
                    <p className={cn("mt-3 text-sm", SA_MUTED)}>
                      Tương thích super admin hiện hữu; có toàn bộ quyền nền tảng.
                    </p>
                  ) : (
                    <ul className="mt-3 flex flex-wrap gap-1.5">
                      {role.permissions.map((permission) => (
                        <li
                          key={permission}
                          title={labelFor(permission)}
                          className="rounded-md border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-2 py-1 font-mono text-[11px] text-[var(--sa-text)]"
                        >
                          {permission}
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              );
            })}
          </section>

          <Panel title="Danh mục quyền nền tảng" description={`${knownPermissionKeys.length} quyền từ cấu hình RBAC`}>
            <div className="space-y-5">
              {[...grouped.entries()].map(([group, keys]) => (
                <section key={group} aria-label={group}>
                  <h3 className={cn("mb-2 text-xs font-semibold uppercase tracking-wide", SA_MUTED)}>{group}</h3>
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {keys.map((key) => (
                      <li key={key} className="rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-3 py-2">
                        <p className="font-mono text-xs font-semibold">{key}</p>
                        <p className={cn("mt-0.5 text-xs", SA_MUTED)}>{labelFor(key)}</p>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
            <p className={cn("mt-4 text-xs", SA_MUTED)}>
              Xem thêm chi tiết tài khoản để biết vai trò hiệu lực và{" "}
              <Link href="/superadmin/users" className={cn(SA_LINK, SA_FOCUS)}>roles_grantable</Link> hiện có của bạn.
            </p>
          </Panel>
        </>
      )}
    </div>
  );
}
