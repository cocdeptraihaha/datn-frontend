"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import {
  ArrowLeft,
  ArrowRightLeft,
  CreditCard,
  Globe2,
  History,
  LifeBuoy,
  Loader2,
  Package,
  RefreshCw,
  ShieldAlert,
  Store,
  Users,
} from "lucide-react";
import api from "@/lib/api";
import { unwrapData, unwrapMeta } from "@/lib/apiEnvelope";
import { toast } from "sonner";
import FormFieldError from "@/components/admin/FormFieldError";
import {
  buildSubscriptionAssignPayload,
  subscriptionAssignSchema,
  type SubscriptionAssignFormValues,
} from "@/lib/subscription-form-schema";
import {
  describeMutationError,
  firstFieldError,
  getApiFieldErrors,
  isApiUnavailable,
  isNotFound,
  useSuperAdminList,
} from "@/lib/superadmin/api";
import { PERMISSIONS, superadminEndpoint } from "@/lib/superadmin/contract";
import { newIdempotencyKey } from "@/lib/superadmin/idempotency";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import StorefrontLink from "@/components/superadmin/StorefrontLink";
import {
  AccessDeniedBlock,
  ConfirmDialog,
  EmptyBlock,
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
  SA_LINK,
  SA_MUTED,
  SA_SELECT,
  SA_TD,
  SA_TH,
  StatusBadge,
  TableShell,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";

type TenantUser = {
  id: string | number;
  name?: string | null;
  email?: string | null;
  email_verified_at?: string | null;
  pivot?: { role?: string | null } | null;
};
type TenantDomain = {
  id: string | number;
  domain?: string | null;
  kind?: string | null;
  status?: string | null;
  verification_token?: string | null;
  ssl_status?: string | null;
  ssl_error?: string | null;
  verified_at?: string | null;
  created_at?: string | null;
};
type TenantStatusHistory = {
  id?: string | number;
  from_status?: string | null;
  to_status?: string | null;
  reason?: string | null;
  actor?: { name?: string | null; email?: string | null } | string | null;
  created_at?: string | null;
};
type TenantSubscription = {
  id: string | number;
  status?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
  trial_ends_at?: string | null;
  plan?: { name?: string | null; price?: number | null } | null;
};
type OwnershipTransfer = {
  id?: string | number;
  from_user?: { name?: string | null; email?: string | null } | null;
  to_user?: { name?: string | null; email?: string | null } | null;
  reason?: string | null;
  created_at?: string | null;
  status?: string | null;
};
type TenantDetail = {
  id: string | number;
  status?: string | null;
  store_name?: string | null;
  data?: { store_name?: string | null } | null;
  features_override?: unknown;
  domains?: TenantDomain[] | null;
  users?: TenantUser[] | null;
  subscriptions?: TenantSubscription[] | null;
  ownership_transfers?: OwnershipTransfer[] | null;
  locked_reason?: string | null;
  status_reason?: string | null;
};
type TenantStats = { products_count?: number | null; orders_count?: number | null } | null;

type TransferPreview = {
  tenant?: { id?: string; name?: string | null } | null;
  new_owner?: {
    id?: string | number;
    name?: string | null;
    email?: string | null;
    role_before?: string | null;
    role_after?: string | null;
  } | null;
  current_owner?: {
    id?: string | number;
    name?: string | null;
    email?: string | null;
    role_after?: string | null;
  } | null;
  impact?: {
    memberships?: Array<{ user_id?: string | number; change?: string }>;
    subscriptions_moved?: Array<string | number> | number;
    existing_sessions?: string;
    other_shops_unchanged?: string[];
  } | null;
  confirmation?: { target_email?: string | null; requires?: string[] } | null;
  warnings?: string[] | null;
};

type TenantMeta = {
  stats?: TenantStats;
  usage?: { usage?: Record<string, number>; limits?: Record<string, number | null>; exceeded?: string[] } | null;
  domains?: TenantDomain[] | null;
  status_history?: TenantStatusHistory[] | null;
  subscriptions_history?: TenantSubscription[] | null;
  feature_flags?: Record<string, boolean> | null;
  history?: Array<Record<string, unknown>> | null;
};

type TenantDetailPayload = {
  tenant: TenantDetail | null;
  stats: TenantStats;
  meta: TenantMeta;
};

const dateFormatter = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "Asia/Ho_Chi_Minh",
});
const countFormatter = new Intl.NumberFormat("vi-VN");

const formatDate = (value?: string | null): string => {
  if (!value) return "Chưa có";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Không hợp lệ" : dateFormatter.format(date);
};

const formatCount = (value?: number | null): string =>
  typeof value === "number" && Number.isFinite(value) ? countFormatter.format(value) : "—";

const asArray = <T,>(value?: T[] | null): T[] => (Array.isArray(value) ? value : []);

async function fetchTenantDetail(tenantId: string): Promise<TenantDetailPayload> {
  const response = await api.get(superadminEndpoint("tenants", tenantId));
  const tenant = unwrapData<TenantDetail | null>(response.data) ?? null;
  const meta = unwrapMeta(response.data) as TenantMeta;
  const stats = meta.stats ?? null;
  return { tenant, stats, meta };
}

const describeImpact = (preview: TransferPreview): string[] => {
  const lines: string[] = [];
  const impact = preview.impact;
  if (!impact) return lines;
  if (impact.memberships?.length) {
    for (const item of impact.memberships) {
      lines.push(`Thành viên #${item.user_id ?? "?"}: ${item.change || "thay đổi vai trò"}`);
    }
  }
  if (Array.isArray(impact.subscriptions_moved) && impact.subscriptions_moved.length > 0) {
    lines.push(`Đăng ký chuyển chủ: ${impact.subscriptions_moved.join(", ")}`);
  } else if (typeof impact.subscriptions_moved === "number") {
    lines.push(`Số đăng ký chuyển chủ: ${impact.subscriptions_moved}`);
  }
  if (impact.existing_sessions) lines.push(impact.existing_sessions);
  if (impact.other_shops_unchanged?.length) {
    lines.push(`Cửa hàng khác không đổi: ${impact.other_shops_unchanged.join(", ")}`);
  }
  return lines;
};

function TenantDetailContent({ params }: { params: Promise<{ tenantId: string }> }) {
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
  const [statusReason, setStatusReason] = useState("");
  const [statusBusy, setStatusBusy] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [assignOpen, setAssignOpen] = useState(false);
  const [assignBusy, setAssignBusy] = useState(false);
  const [assignStatus, setAssignStatus] = useState<"active" | "trialing">("active");
  const [assignKey, setAssignKey] = useState("");

  const [transferOpen, setTransferOpen] = useState(false);
  const [transferUserId, setTransferUserId] = useState("");
  const [transferEmail, setTransferEmail] = useState("");
  const [transferReason, setTransferReason] = useState("");
  const [transferPreview, setTransferPreview] = useState<TransferPreview | null>(null);
  const [transferPreviewBusy, setTransferPreviewBusy] = useState(false);
  const [transferPreviewError, setTransferPreviewError] = useState<string | null>(null);
  const [transferPreviewUnavailable, setTransferPreviewUnavailable] = useState(false);
  const [transferBusy, setTransferBusy] = useState(false);
  const [transferError, setTransferError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError: setAssignError,
    formState: { errors: assignErrors },
  } = useForm<SubscriptionAssignFormValues>({
    resolver: zodResolver(subscriptionAssignSchema),
    defaultValues: { planId: "" },
    mode: "onTouched",
  });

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

  const handleStatus = async () => {
    if (!tenant || statusBusy) return;
    const nextStatus = tenant.status === "active" ? "suspended" : "active";
    if (nextStatus === "suspended" && !statusReason.trim()) {
      setStatusError("Vui lòng nhập lý do tạm khóa.");
      return;
    }
    setStatusBusy(true);
    setStatusError(null);
    try {
      await api.put(superadminEndpoint("tenants", String(tenant.id)) + "/status", {
        status: nextStatus,
        reason: statusReason.trim() || undefined,
      });
      toast.success(nextStatus === "suspended" ? "Đã tạm khóa cửa hàng." : "Đã khôi phục cửa hàng.");
      setStatusOpen(false);
      setStatusReason("");
      void query.refetch();
    } catch (error: unknown) {
      const message = describeMutationError(error, "Cập nhật trạng thái thất bại.");
      setStatusError(message);
      toast.error(message);
    } finally {
      setStatusBusy(false);
    }
  };

  const openAssign = () => {
    const currentPlanId = activeSubscription?.plan?.name
      ? plans.find((plan) => plan.name === activeSubscription.plan?.name)?.id
      : plans[0]?.id;
    reset({ planId: currentPlanId ? String(currentPlanId) : "" });
    setAssignStatus((activeSubscription?.status ?? "").toLowerCase() === "trialing" ? "trialing" : "active");
    setAssignKey(newIdempotencyKey("sub"));
    setAssignOpen(true);
  };

  const handleAssign = async (values: SubscriptionAssignFormValues) => {
    if (!tenant || assignBusy) return;
    setAssignBusy(true);
    try {
      await api.post(superadminEndpoint("tenants", String(tenant.id)) + "/subscription", {
        ...buildSubscriptionAssignPayload(values),
        status: assignStatus,
        idempotency_key: assignKey || undefined,
      });
      toast.success("Đã cập nhật gói dịch vụ.");
      setAssignOpen(false);
      setAssignKey("");
      void query.refetch();
    } catch (error: unknown) {
      const fieldErrors = getApiFieldErrors(error);
      const planMessage = firstFieldError(fieldErrors, "plan_id");
      if (planMessage) setAssignError("planId", { type: "server", message: planMessage });
      toast.error(describeMutationError(error, "Cập nhật gói thất bại."));
    } finally {
      setAssignBusy(false);
    }
  };

  const resetTransfer = () => {
    setTransferUserId("");
    setTransferEmail("");
    setTransferReason("");
    setTransferPreview(null);
    setTransferPreviewError(null);
    setTransferPreviewUnavailable(false);
    setTransferError(null);
  };

  const loadTransferPreview = async () => {
    const targetId = transferUserId.trim();
    if (!/^[1-9]\d*$/.test(targetId)) {
      setTransferPreviewError("Vui lòng nhập ID tài khoản chủ sở hữu mới (số nguyên dương).");
      setTransferPreview(null);
      return;
    }
    setTransferPreviewBusy(true);
    setTransferPreviewError(null);
    setTransferPreviewUnavailable(false);
    setTransferPreview(null);
    try {
      const response = await api.get(
        superadminEndpoint("tenants", String(tenant?.id)) + "/transfer-owner/preview",
        { params: { target_user_id: Number(targetId) } },
      );
      const preview = unwrapData<TransferPreview | null>(response.data) ?? null;
      if (!preview) {
        setTransferPreviewError("API không trả dữ liệu tác động.");
        return;
      }
      setTransferPreview(preview);
      const expectedEmail = preview.confirmation?.target_email || preview.new_owner?.email || "";
      if (expectedEmail) setTransferEmail(expectedEmail);
    } catch (error: unknown) {
      if (isApiUnavailable(error)) {
        setTransferPreviewUnavailable(true);
        setTransferPreviewError("API xem trước tác động chuyển chủ sở hữu chưa sẵn sàng.");
      } else {
        const fieldErrors = getApiFieldErrors(error);
        const targetError = firstFieldError(fieldErrors, "target_user_id");
        setTransferPreviewError(
          targetError || describeMutationError(error, "Không lấy được tác động chuyển chủ sở hữu."),
        );
      }
    } finally {
      setTransferPreviewBusy(false);
    }
  };

  const confirmTransfer = async () => {
    if (!tenant || transferBusy) return;
    if (!transferPreview) {
      setTransferError("Cần xem trước tác động trước khi chuyển chủ sở hữu.");
      return;
    }
    if (!transferReason.trim()) {
      setTransferError("Vui lòng nhập lý do chuyển chủ sở hữu.");
      return;
    }
    if (!transferEmail.trim()) {
      setTransferError("Vui lòng nhập email xác nhận chủ sở hữu mới.");
      return;
    }
    setTransferBusy(true);
    setTransferError(null);
    try {
      await api.post(superadminEndpoint("tenants", String(tenant.id)) + "/transfer-owner", {
        target_user_id: Number(transferUserId.trim()),
        target_email: transferEmail.trim().toLowerCase(),
        reason: transferReason.trim(),
        confirm: true,
      });
      toast.success("Đã chuyển chủ sở hữu cửa hàng.");
      setTransferOpen(false);
      resetTransfer();
      void query.refetch();
    } catch (error: unknown) {
      const fieldErrors = getApiFieldErrors(error);
      const message =
        firstFieldError(fieldErrors, "target_email") ||
        firstFieldError(fieldErrors, "target_user_id") ||
        firstFieldError(fieldErrors, "reason") ||
        describeMutationError(error, "Chuyển chủ sở hữu thất bại.");
      setTransferError(message);
      toast.error(message);
    } finally {
      setTransferBusy(false);
    }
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
                onClick={() => {
                  setStatusReason("");
                  setStatusError(null);
                  setStatusOpen(true);
                }}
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
                    onClick={() => {
                      resetTransfer();
                      setTransferOpen(true);
                    }}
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
                <button type="button" onClick={openAssign} className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}>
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
        <ConfirmDialog
          title={tenant.status === "active" ? "Tạm khóa cửa hàng" : "Khôi phục cửa hàng"}
          description={`Cửa hàng: ${displayName} (${tenant.id})`}
          confirmLabel={tenant.status === "active" ? "Tạm khóa" : "Khôi phục"}
          tone={tenant.status === "active" ? "danger" : "primary"}
          busy={statusBusy}
          error={statusError}
          onCancel={() => setStatusOpen(false)}
          onConfirm={() => void handleStatus()}
        >
          <div>
            <label htmlFor="detail-status-reason" className={SA_LABEL}>
              Lý do {tenant.status === "active" ? "(bắt buộc)" : "(không bắt buộc)"}
            </label>
            <textarea
              id="detail-status-reason"
              value={statusReason}
              onChange={(event) => setStatusReason(event.target.value)}
              rows={3}
              className={cn(SA_INPUT, "mt-1.5 h-auto py-2", SA_FOCUS)}
            />
          </div>
        </ConfirmDialog>
      ) : null}

      {tenant && assignOpen ? (
        <Modal title="Gán / đổi gói dịch vụ" description={`Cửa hàng: ${displayName}`} onClose={() => setAssignOpen(false)}>
          <form onSubmit={handleSubmit(handleAssign)} noValidate className="space-y-4">
            <div>
              <label htmlFor="detail-assign-plan" className={SA_LABEL}>
                Chọn gói dịch vụ
              </label>
              <select
                id="detail-assign-plan"
                {...register("planId")}
                aria-invalid={assignErrors.planId ? true : undefined}
                className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
              >
                <option value="">-- Chọn gói --</option>
                {plans.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.name} ({Number(plan.price).toLocaleString("vi-VN")} đ)
                  </option>
                ))}
              </select>
              <FormFieldError id="detail-assign-plan-error" message={assignErrors.planId?.message} />
            </div>
            <div>
              <label htmlFor="detail-assign-status" className={SA_LABEL}>Trạng thái đăng ký</label>
              <select
                id="detail-assign-status"
                value={assignStatus}
                onChange={(event) => setAssignStatus(event.target.value as "active" | "trialing")}
                className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
              >
                <option value="active">Đang hiệu lực</option>
                <option value="trialing">Dùng thử</option>
              </select>
            </div>
            <p className={cn("text-xs", SA_MUTED)}>
              Gói active hiện tại sẽ được thay bằng bản mới. Lịch sử gói cũ vẫn được giữ. Gửi lại cùng yêu cầu không tạo hai gói hiệu lực.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAssignOpen(false)} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
                Hủy
              </button>
              <button type="submit" disabled={assignBusy} className={cn(SA_BTN, SA_FOCUS)}>
                {assignBusy ? "Đang lưu…" : "Xác nhận gán gói"}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {tenant && transferOpen ? (
        <Modal
          title="Chuyển chủ sở hữu cửa hàng"
          description={`Cửa hàng: ${displayName}. Xem trước tác động đến quyền và gói trước khi xác nhận.`}
          onClose={() => setTransferOpen(false)}
          wide
        >
          <div className="space-y-4">
            <div>
              <label htmlFor="transfer-user-id" className={SA_LABEL}>ID tài khoản chủ sở hữu mới *</label>
              <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                <input
                  id="transfer-user-id"
                  type="text"
                  inputMode="numeric"
                  value={transferUserId}
                  onChange={(event) => {
                    setTransferUserId(event.target.value);
                    setTransferPreview(null);
                    setTransferPreviewError(null);
                  }}
                  placeholder="Ví dụ: 25"
                  className={cn(SA_INPUT, SA_FOCUS)}
                />
                <button
                  type="button"
                  onClick={() => void loadTransferPreview()}
                  disabled={transferPreviewBusy}
                  className={cn(SA_BTN_SECONDARY, "shrink-0", SA_FOCUS)}
                >
                  {transferPreviewBusy ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> : null}
                  Xem trước tác động
                </button>
              </div>
              {transferPreviewError ? (
                <div className="mt-2">
                  <FieldError id="transfer-preview-error" message={transferPreviewError} />
                </div>
              ) : null}
            </div>

            {transferPreviewUnavailable ? (
              <Notice tone="warning" title="API xem trước chưa sẵn sàng">
                Không thể xác nhận chuyển chủ sở hữu khi chưa xem được tác động. Endpoint dự kiến:{" "}
                <code className="break-all">{superadminEndpoint("tenants", String(tenant.id))}/transfer-owner/preview</code>
              </Notice>
            ) : null}

            {transferPreview ? (
              <Panel title="Tác động dự kiến" className="bg-[var(--sa-panel-raised)]">
                <dl className="grid gap-2 text-sm">
                  <div className="flex flex-wrap justify-between gap-2">
                    <dt className={SA_MUTED}>Chủ hiện tại</dt>
                    <dd>
                      {transferPreview.current_owner?.email || transferPreview.current_owner?.name || "—"}
                      {transferPreview.current_owner?.role_after
                        ? ` → ${transferPreview.current_owner.role_after}`
                        : ""}
                    </dd>
                  </div>
                  <div className="flex flex-wrap justify-between gap-2">
                    <dt className={SA_MUTED}>Chủ mới</dt>
                    <dd>
                      {transferPreview.new_owner?.email || transferPreview.new_owner?.name || transferEmail}
                      {transferPreview.new_owner?.role_after
                        ? ` (${transferPreview.new_owner.role_before || "none"} → ${transferPreview.new_owner.role_after})`
                        : ""}
                    </dd>
                  </div>
                </dl>
                {describeImpact(transferPreview).length > 0 ? (
                  <ul className="mt-3 list-disc space-y-1 pl-4 text-xs text-[var(--sa-muted)]">
                    {describeImpact(transferPreview).map((line, index) => (
                      <li key={index}>{line}</li>
                    ))}
                  </ul>
                ) : null}
                {transferPreview.warnings?.length ? (
                  <div className="mt-3">
                    <Notice tone="warning" title="Lưu ý">
                      <ul className="list-disc space-y-1 pl-4">
                        {transferPreview.warnings.map((warning, index) => (
                          <li key={index}>{warning}</li>
                        ))}
                      </ul>
                    </Notice>
                  </div>
                ) : null}
              </Panel>
            ) : null}

            <div>
              <label htmlFor="transfer-email" className={SA_LABEL}>Email xác nhận chủ sở hữu mới *</label>
              <input
                id="transfer-email"
                type="email"
                value={transferEmail}
                onChange={(event) => setTransferEmail(event.target.value)}
                placeholder="Phải khớp email tài khoản chủ mới"
                className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
              />
            </div>
            <div>
              <label htmlFor="transfer-reason" className={SA_LABEL}>Lý do chuyển *</label>
              <textarea
                id="transfer-reason"
                value={transferReason}
                onChange={(event) => setTransferReason(event.target.value)}
                rows={2}
                className={cn(SA_INPUT, "mt-1.5 h-auto py-2", SA_FOCUS)}
              />
            </div>

            {transferError ? (
              <Notice tone="danger" role="alert">
                {transferError}
              </Notice>
            ) : null}

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setTransferOpen(false)} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
                Hủy
              </button>
              <button
                type="button"
                onClick={() => void confirmTransfer()}
                disabled={transferBusy || !transferPreview}
                className={cn(SA_BTN, SA_FOCUS)}
                title={!transferPreview ? "Cần xem trước tác động trước khi xác nhận" : undefined}
              >
                {transferBusy ? "Đang chuyển…" : "Xác nhận chuyển chủ"}
              </button>
            </div>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

export default function SuperAdminTenantDetailPage({ params }: { params: Promise<{ tenantId: string }> }) {
  return <TenantDetailContent params={params} />;
}
