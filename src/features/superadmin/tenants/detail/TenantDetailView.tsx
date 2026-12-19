"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRightLeft,
  CreditCard,
  Globe2,
  History,
  LifeBuoy,
  Package,
  RefreshCw,
  ShieldAlert,
  Store,
  Users,
} from "lucide-react";
import {
  describeMutationError,
  isApiUnavailable,
  isNotFound,
  useSuperAdminList,
} from "@/lib/superadmin/api";
import { PERMISSIONS, superadminEndpoint } from "@/lib/superadmin/contract";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import StorefrontLink from "@/components/superadmin/StorefrontLink";
import {
  AccessDeniedBlock,
  EmptyBlock,
  LoadingBlock,
  Notice,
  PageHeader,
  Panel,
  RetryButton,
  SA_BTN,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_LINK,
  SA_MUTED,
  SA_TD,
  SA_TH,
  StatusBadge,
  TableShell,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import {
  asArray,
  fetchTenantDetail,
  formatTenantCount as formatCount,
  formatTenantDate as formatDate,
  type TenantMeta,
} from "./types";
import TenantDetailStatusDialog from "./TenantDetailStatusDialog";
import TenantAssignDialog from "./TenantAssignDialog";
import TransferOwnerDialog from "./TransferOwnerDialog";

export default function TenantDetailView({ params }: { params: Promise<{ tenantId: string }> }) {
  const { tenantId } = use(params);
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.tenantsView);
  const canManage = access.can(PERMISSIONS.tenantsManage);
  const canTransfer = access.can(PERMISSIONS.tenantsTransfer);
  const canSupport = access.can(PERMISSIONS.supportAccessManage);

  const query = useQuery({
    queryKey: ["superadmin", "tenants", "detail", tenantId],
    queryFn: () => fetchTenantDetail(tenantId),
    enabled: canView && Boolean(tenantId),
  });

  const plansQuery = useSuperAdminList<{ id: number; name: string; price: number }>("plans", undefined, canView);
  const plans = plansQuery.rows;

  const [statusOpen, setStatusOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader title="Chi tiết cửa hàng" />
        <AccessDeniedBlock message="Bạn không có quyền xem chi tiết cửa hàng (tenants.view)." />
      </div>
    );
  }

  const tenant = query.data?.tenant ?? null;
  const stats = query.data?.stats ?? null;
  const meta: TenantMeta = query.data?.meta ?? {};
  const metaDomains = asArray(meta.domains);
  const domains = metaDomains.length > 0 ? metaDomains : asArray(tenant?.domains);
  const owners = asArray(tenant?.users).filter((user) => (user.pivot?.role ?? "owner") === "owner");
  const metaSubscriptions = asArray(meta.subscriptions_history);
  const subscriptions = metaSubscriptions.length > 0 ? metaSubscriptions : asArray(tenant?.subscriptions);
  const activeSubscription =
    subscriptions.find((item) => (item.status ?? "").toLowerCase() === "active") ??
    subscriptions.find((item) => (item.status ?? "").toLowerCase() === "trialing") ??
    null;
  const statusHistory = asArray(meta.status_history);
  const transfers = asArray(tenant?.ownership_transfers);
  const history = meta.history ?? [];
  const statusReasonText = tenant?.locked_reason?.trim() || tenant?.status_reason?.trim() || null;
  const displayName = tenant
    ? tenant.store_name?.trim() ||
      tenant.data?.store_name?.trim() ||
      domains.find((domain) => domain.domain?.trim())?.domain?.trim() ||
      String(tenant.id ?? "—")
    : null;

  const refresh = () => {
    void query.refetch();
    void plansQuery.refetch();
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 sm:space-y-6">
      <Link
        href="/superadmin/tenants"
        className={cn("inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-[var(--sa-muted)] transition hover:text-[var(--sa-text)]", SA_FOCUS)}
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Danh sách cửa hàng
      </Link>

      <PageHeader
        eyebrow="Chi tiết cửa hàng"
        title={displayName ?? (query.isLoading ? "Đang tải cửa hàng…" : "Chi tiết cửa hàng")}
        description={tenant ? `Mã định danh: ${String(tenant.id)}` : undefined}
        actions={
          <>
            <button type="button" onClick={refresh} disabled={query.isFetching} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
              <RefreshCw className={cn("h-4 w-4", query.isFetching && "motion-safe:animate-spin")} aria-hidden="true" />
              Làm mới
            </button>
            {tenant && canManage ? (
              <button
                type="button"
                onClick={() => setStatusOpen(true)}
                className={cn(SA_BTN, SA_FOCUS)}
              >
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                {tenant.status === "active" ? "Tạm khóa cửa hàng" : "Khôi phục cửa hàng"}
              </button>
            ) : null}
          </>
        }
      />

      {query.isLoading ? (
        <LoadingBlock label="Đang tải thông tin cửa hàng…" />
      ) : query.isError ? (
        isNotFound(query.error) ? (
          <Notice tone="warning" title="Không tìm thấy cửa hàng" role="alert">
            Cửa hàng không tồn tại hoặc đã bị xóa.
          </Notice>
        ) : (
          <div className="space-y-3">
            {isApiUnavailable(query.error) ? (
              <Notice tone="warning" title="API chưa sẵn sàng" role="status">
                Không gọi được {superadminEndpoint("tenants", tenantId)}.
              </Notice>
            ) : (
              <Notice tone="danger" title="Không tải được thông tin cửa hàng" role="alert">
                {describeMutationError(query.error, "Đã xảy ra lỗi khi tải dữ liệu.")}
              </Notice>
            )}
            <RetryButton onClick={() => void query.refetch()} busy={query.isFetching} />
          </div>
        )
      ) : !tenant ? (
        <EmptyBlock>Không có dữ liệu cửa hàng.</EmptyBlock>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Panel
            title="Trạng thái cửa hàng"
            description="Tách biệt với trạng thái đăng ký gói."
            className="sm:col-span-2"
            actions={
              canSupport ? (
                <Link
                  href={`/superadmin/support-access?tenant_id=${encodeURIComponent(String(tenant.id))}`}
                  className={cn(SA_BTN_SECONDARY, SA_FOCUS)}
                >
                  <LifeBuoy className="h-4 w-4" aria-hidden="true" />
                  Truy cập hỗ trợ
                </Link>
              ) : null
            }
          >
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={tenant.status} />
              {statusReasonText ? (
                <span className={cn("text-sm", SA_MUTED)}>Lý do: {statusReasonText}</span>
              ) : null}
            </div>
            <details className="mt-3 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-3 py-2">
              <summary className={cn("flex min-h-10 cursor-pointer items-center text-xs font-medium text-[var(--sa-muted)]", SA_FOCUS)}>
                Thông tin kỹ thuật
              </summary>
              <dl className="mt-2 grid gap-2 text-xs">
                <div>
                  <dt className={SA_MUTED}>Tenant ID</dt>
                  <dd className="break-all font-mono">{String(tenant.id)}</dd>
                </div>
                <div>
                  <dt className={SA_MUTED}>Ghi đè tính năng</dt>
                  <dd className="break-all font-mono">
                    {tenant.features_override ? JSON.stringify(tenant.features_override) : "Không có"}
                  </dd>
                </div>
              </dl>
            </details>
          </Panel>

          <Panel title="Tên miền & chủ sở hữu" id="tenant-domains" actions={<Globe2 className="h-4 w-4 text-[var(--sa-accent)]" aria-hidden="true" />}>
            <div className="space-y-3">
              <div>
                <h3 className={cn("mb-2 text-xs font-semibold uppercase tracking-wide", SA_MUTED)}>Tên miền</h3>
                {domains.length === 0 ? (
                  <EmptyBlock>Chưa có tên miền nào.</EmptyBlock>
                ) : (
                  <ul className="space-y-2">
                    {domains.map((domain) => (
                      <li key={String(domain.id)} className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
                        <StorefrontLink domain={domain.domain?.trim() || "Không có dữ liệu tên miền"} />
                        <div className={cn("mt-1 flex flex-wrap gap-2 text-xs", SA_MUTED)}>
                          {domain.kind ? <span>Loại: {domain.kind}</span> : null}
                          {domain.status ? (
                            <span>
                              DNS:{" "}
                              <StatusBadge
                                status={domain.status === "verified" ? "verified" : domain.status === "failed" ? "failed" : "pending"}
                                label={domain.status === "verified" ? "Đã xác minh" : domain.status === "failed" ? "Thất bại" : "Chờ xác minh"}
                              />
                            </span>
                          ) : null}
                          {domain.verified_at ? <span>Xác minh: {formatDate(domain.verified_at)}</span> : null}
                          {domain.ssl_status ? <span>SSL: {domain.ssl_status}</span> : null}
                          {domain.ssl_error ? <span className="text-[var(--sa-danger)]">Lỗi SSL: {domain.ssl_error}</span> : null}
                          <span>Tạo: {formatDate(domain.created_at)}</span>
                        </div>
                        {domain.verification_token && domain.status !== "verified" ? (
                          <p className={cn("mt-1 break-all font-mono text-[11px]", SA_MUTED)}>
                            TXT _tenantify-verify.{domain.domain}: {domain.verification_token}
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <h3 className={cn("mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide", SA_MUTED)}>
                  <Users className="h-3.5 w-3.5" aria-hidden="true" /> Chủ sở hữu
                </h3>
                {owners.length === 0 ? (
                  <EmptyBlock>Chưa có chủ sở hữu được gán.</EmptyBlock>
                ) : (
                  <ul className="space-y-2">
                    {owners.map((owner) => (
                      <li key={String(owner.id)} className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
                        <p className="break-words text-sm font-medium">{owner.name?.trim() || owner.email?.trim() || "Không có thông tin"}</p>
                        {owner.name && owner.email ? (
                          <p className={cn("mt-0.5 break-all text-xs", SA_MUTED)}>{owner.email}</p>
                        ) : null}
                        <p className={cn("mt-0.5 text-xs", SA_MUTED)}>Vai trò: {owner.pivot?.role ?? "owner"}</p>
                      </li>
                    ))}
                  </ul>
                )}
                {canTransfer && owners.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setTransferOpen(true)}
                    className={cn(SA_BTN_SECONDARY, "mt-3", SA_FOCUS)}
                  >
                    <ArrowRightLeft className="h-4 w-4" aria-hidden="true" />
                    Chuyển chủ sở hữu
                  </button>
                ) : null}
              </div>
            </div>
          </Panel>

          <Panel
            title="Gói dịch vụ hiện tại"
            id="tenant-subscription"
            actions={
              canManage ? (
                <button type="button" onClick={() => setAssignOpen(true)} className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}>
                  <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                  Gán / đổi gói
                </button>
              ) : null
            }
          >
            {activeSubscription ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="break-words text-base font-semibold">
                    {activeSubscription.plan?.name?.trim() || "Chưa rõ tên gói"}
                  </p>
                  <StatusBadge status={activeSubscription.status} />
                </div>
                <dl className="grid grid-cols-2 gap-2 text-sm">
                  <div className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
                    <dt className={cn("text-xs", SA_MUTED)}>Bắt đầu</dt>
                    <dd className="mt-0.5">{formatDate(activeSubscription.starts_at)}</dd>
                  </div>
                  <div className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
                    <dt className={cn("text-xs", SA_MUTED)}>Hết hạn</dt>
                    <dd className="mt-0.5">{formatDate(activeSubscription.ends_at)}</dd>
                  </div>
                </dl>
                {activeSubscription.plan?.price !== undefined && activeSubscription.plan?.price !== null ? (
                  <p className={cn("text-xs", SA_MUTED)}>
                    Giá: {Number(activeSubscription.plan.price).toLocaleString("vi-VN")} đ
                  </p>
                ) : null}
              </div>
            ) : (
              <EmptyBlock>Chưa có gói đang hoạt động.</EmptyBlock>
            )}
            <p className={cn("mt-3 text-xs", SA_MUTED)}>
              Mỗi cửa hàng có một gói hiệu lực. Thay đổi gói A không ảnh hưởng cửa hàng B cùng chủ.
            </p>
          </Panel>

          <Panel title="Số liệu vận hành" id="tenant-metrics" actions={<Package className="h-4 w-4 text-[var(--sa-accent)]" aria-hidden="true" />}>
            <dl className="grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-3">
                <dt className={cn("text-xs", SA_MUTED)}>Sản phẩm</dt>
                <dd className="mt-1 text-xl font-semibold tabular-nums">{formatCount(stats?.products_count)}</dd>
              </div>
              <div className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-3">
                <dt className={cn("text-xs", SA_MUTED)}>Đơn hàng</dt>
                <dd className="mt-1 text-xl font-semibold tabular-nums">{formatCount(stats?.orders_count)}</dd>
              </div>
            </dl>
            <div className="mt-3">
              <Link
                href={`/superadmin/audit-logs?target_id=${encodeURIComponent(String(tenant.id))}`}
                className={cn(SA_LINK, SA_FOCUS)}
              >
                Xem nhật ký thao tác của cửa hàng
              </Link>
            </div>
          </Panel>

          <Panel title="Lịch sử đăng ký gói" className="sm:col-span-2" actions={<History className="h-4 w-4 text-[var(--sa-accent)]" aria-hidden="true" />}>
            {subscriptions.length === 0 ? (
              <EmptyBlock>Chưa có lịch sử đăng ký gói.</EmptyBlock>
            ) : (
              <TableShell label="Lịch sử đăng ký gói">
                <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                  <thead className="bg-[var(--sa-panel-raised)]">
                    <tr>
                      <th scope="col" className={SA_TH}>Gói</th>
                      <th scope="col" className={SA_TH}>Trạng thái</th>
                      <th scope="col" className={SA_TH}>Bắt đầu</th>
                      <th scope="col" className={SA_TH}>Hết hạn</th>
                    </tr>
                  </thead>
                  <tbody>
                    {subscriptions.map((subscription) => (
                      <tr key={String(subscription.id)} className="border-b border-[var(--sa-border)] last:border-0">
                        <td className={SA_TD}>{subscription.plan?.name?.trim() || "Không rõ gói"}</td>
                        <td className={SA_TD}><StatusBadge status={subscription.status} /></td>
                        <td className={cn(SA_TD, SA_MUTED)}>{formatDate(subscription.starts_at)}</td>
                        <td className={cn(SA_TD, SA_MUTED)}>{formatDate(subscription.ends_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableShell>
            )}
          </Panel>

          <Panel title="Lịch sử thay đổi trạng thái" className="sm:col-span-2" actions={<History className="h-4 w-4 text-[var(--sa-accent)]" aria-hidden="true" />}>
            {statusHistory.length === 0 ? (
              <Notice tone="muted">Chưa có lịch sử thay đổi trạng thái cửa hàng.</Notice>
            ) : (
              <ul className="space-y-2">
                {statusHistory.map((entry, index) => (
                  <li key={entry.id ?? index} className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={entry.from_status} />
                      <span aria-hidden="true">→</span>
                      <StatusBadge status={entry.to_status} />
                      <span className={cn("text-xs", SA_MUTED)}>{formatDate(entry.created_at)}</span>
                    </div>
                    {entry.reason ? <p className={cn("mt-1 text-xs", SA_MUTED)}>Lý do: {entry.reason}</p> : null}
                    {entry.actor ? (
                      <p className={cn("mt-0.5 text-xs", SA_MUTED)}>
                        Người thực hiện:{" "}
                        {typeof entry.actor === "string"
                          ? entry.actor
                          : entry.actor.name?.trim() || entry.actor.email?.trim() || "—"}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Lịch sử chuyển chủ sở hữu" className="sm:col-span-2" actions={<Store className="h-4 w-4 text-[var(--sa-accent)]" aria-hidden="true" />}>
            {transfers.length > 0 ? (
              <ul className="space-y-2">
                {transfers.map((item, index) => (
                  <li key={item.id ?? index} className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">
                        {item.from_user?.email || "?"} → {item.to_user?.email || "?"}
                      </span>
                      <StatusBadge status={item.status} />
                      <span className={cn("text-xs", SA_MUTED)}>{formatDate(item.created_at)}</span>
                    </div>
                    {item.reason ? <p className={cn("mt-1 text-xs", SA_MUTED)}>Lý do: {item.reason}</p> : null}
                  </li>
                ))}
              </ul>
            ) : history.length > 0 ? (
              <ul className="space-y-1 text-xs">
                {history.map((entry, index) => (
                  <li key={index} className="break-all rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
                    {JSON.stringify(entry)}
                  </li>
                ))}
              </ul>
            ) : (
              <Notice tone="muted">
                Chưa có nguồn lịch sử chuyển chủ sở hữu từ API. Nhật ký kiểm toán tổng hợp xem tại mục Nhật ký kiểm toán.
              </Notice>
            )}
          </Panel>
        </div>
      )}

      {tenant && statusOpen ? (
        <TenantDetailStatusDialog
          key={`status-${tenant.id}-${tenant.status ?? ""}`}
          tenantId={tenant.id}
          tenantStatus={tenant.status}
          displayName={displayName}
          onClose={() => setStatusOpen(false)}
          onDone={() => {
            setStatusOpen(false);
            void query.refetch();
          }}
        />
      ) : null}

      {tenant && assignOpen ? (
        <TenantAssignDialog
          key={`assign-${tenant.id}`}
          tenantId={tenant.id}
          displayName={displayName}
          plans={plans}
          activeSubscription={activeSubscription}
          onClose={() => setAssignOpen(false)}
          onDone={() => {
            setAssignOpen(false);
            void query.refetch();
          }}
        />
      ) : null}

      {tenant && transferOpen ? (
        <TransferOwnerDialog
          key={`transfer-${tenant.id}`}
          tenantId={tenant.id}
          displayName={displayName}
          onClose={() => setTransferOpen(false)}
          onDone={() => {
            setTransferOpen(false);
            void query.refetch();
          }}
        />
      ) : null}
    </div>
  );
}
