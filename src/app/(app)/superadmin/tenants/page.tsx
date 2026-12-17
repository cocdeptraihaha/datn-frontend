"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import {
  Building2,
  Filter,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  CheckCircle2,
} from "lucide-react";
import api from "@/lib/api";
import { toast } from "sonner";
import FormFieldError from "@/components/admin/FormFieldError";
import {
  buildSubscriptionAssignPayload,
  subscriptionAssignSchema,
  type SubscriptionAssignFormValues,
} from "@/lib/subscription-form-schema";
import {
  buildTenantCreatePayload,
  createEmptyTenantForm,
  mapTenantCreateErrors,
  validateTenantCreate,
  type TenantCreateValues,
} from "@/lib/superadmin/tenant-form-schema";
import {
  describeMutationError,
  firstFieldError,
  getApiFieldErrors,
  useSuperAdminList,
} from "@/lib/superadmin/api";
import { PERMISSIONS, superadminEndpoint } from "@/lib/superadmin/contract";
import { newIdempotencyKey } from "@/lib/superadmin/idempotency";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import {
  AccessDeniedBlock,
  ConfirmDialog,
  EmptyBlock,
  ErrorBlock,
  FieldError,
  LoadingBlock,
  Modal,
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
import StorefrontLink from "@/components/superadmin/StorefrontLink";
import { cn } from "@/lib/utils";

interface TenantItem {
  id: string;
  store_name?: string | null;
  data?: { store_name?: string | null } | null;
  status: "active" | "suspended" | string;
  created_at: string;
  domains?: Array<{ id: number; domain: string }> | null;
  users?: Array<{ id: number; name: string; email: string; pivot?: { role?: string | null } | null }> | null;
  active_subscription?: {
    id: number;
    plan_id: number;
    status: string;
    starts_at: string;
    ends_at: string;
    plan?: { id: number; name: string; price: number };
  } | null;
}

interface PlanItem {
  id: number;
  name: string;
  price: number;
}

const PER_PAGE = 15;
const FOCUS = SA_FOCUS;

const tenantLabel = (tenant: TenantItem) =>
  tenant.store_name?.trim() || tenant.data?.store_name?.trim() || tenant.domains?.[0]?.domain?.trim() || tenant.id;

const ownerOf = (tenant: TenantItem) =>
  tenant.users?.find((user) => (user.pivot?.role ?? "owner") === "owner") ?? tenant.users?.[0] ?? null;

function TenantsContent({ initialStatus, initialSubscription }: { initialStatus: string; initialSubscription: string }) {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.tenantsView);
  const canManage = access.can(PERMISSIONS.tenantsManage);
  const canCreate = access.can(PERMISSIONS.tenantsCreate);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [subscriptionFilter, setSubscriptionFilter] = useState(initialSubscription);
  const [page, setPage] = useState(1);

  const [assignTenant, setAssignTenant] = useState<TenantItem | null>(null);
  const [assignKey, setAssignKey] = useState("");
  const [isSubmittingSub, setIsSubmittingSub] = useState(false);

  const [statusTarget, setStatusTarget] = useState<{ tenant: TenantItem; nextStatus: "active" | "suspended" } | null>(null);
  const [statusReason, setStatusReason] = useState("");
  const [statusBusy, setStatusBusy] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [createValues, setCreateValues] = useState<TenantCreateValues>(createEmptyTenantForm());
  const [createKey, setCreateKey] = useState("");
  const [createErrors, setCreateErrors] = useState<Partial<Record<keyof TenantCreateValues, string>>>({});
  const [createBusy, setCreateBusy] = useState(false);
  const [createApiError, setCreateApiError] = useState<string | null>(null);

  const params = useMemo(() => {
    const next: Record<string, string | number> = { page, per_page: PER_PAGE };
    if (search.trim()) next.search = search.trim();
    if (statusFilter) next.status = statusFilter;
    if (subscriptionFilter) next.subscription_status = subscriptionFilter;
    return next;
  }, [page, search, statusFilter, subscriptionFilter]);

  const tenantsQuery = useSuperAdminList<TenantItem>("tenants", params, canView);
  const plansQuery = useSuperAdminList<PlanItem>("plans", undefined, canView);
  const tenants = tenantsQuery.rows;
  const plans = plansQuery.rows;
  const loading = tenantsQuery.isLoading;

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<SubscriptionAssignFormValues>({
    resolver: zodResolver(subscriptionAssignSchema),
    defaultValues: { planId: "" },
    mode: "onTouched",
  });

  useEffect(() => {
    if (!tenantsQuery.isError) return;
    console.error("[superadmin/tenants] list error", tenantsQuery.error);
  }, [tenantsQuery.isError, tenantsQuery.error]);

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Quản lý nền tảng" title="Cửa hàng (Tenants)" />
        <AccessDeniedBlock message="Bạn không có quyền xem danh sách cửa hàng (tenants.view)." />
      </div>
    );
  }

  const refreshAll = () => {
    void tenantsQuery.refetch();
    void plansQuery.refetch();
  };

  const openAssignModal = (tenant: TenantItem) => {
    setAssignTenant(tenant);
    setAssignKey(newIdempotencyKey("sub"));
    const initialPlan = tenant.active_subscription?.plan_id ?? plans[0]?.id ?? "";
    reset({ planId: initialPlan ? String(initialPlan) : "" });
  };

  const handleAssignSubscription = async (values: SubscriptionAssignFormValues) => {
    if (!assignTenant || isSubmittingSub) return;
    setIsSubmittingSub(true);
    try {
      await api.post(superadminEndpoint("tenants", assignTenant.id) + "/subscription", {
        ...buildSubscriptionAssignPayload(values),
        idempotency_key: assignKey || undefined,
      });
      toast.success("Đã gán gói cước cho cửa hàng thành công.");
      setAssignTenant(null);
      setAssignKey("");
      void tenantsQuery.refetch();
    } catch (error: unknown) {
      const data = getApiFieldErrors(error);
      const planMessage = firstFieldError(data, "plan_id");
      if (planMessage) setError("planId", { type: "server", message: planMessage });
      toast.error(describeMutationError(error, "Gán gói cước thất bại."));
    } finally {
      setIsSubmittingSub(false);
    }
  };

  const openStatusDialog = (tenant: TenantItem) => {
    setStatusTarget({ tenant, nextStatus: tenant.status === "active" ? "suspended" : "active" });
    setStatusReason("");
    setStatusError(null);
  };

  const handleConfirmStatus = async () => {
    if (!statusTarget || statusBusy) return;
    if (statusTarget.nextStatus === "suspended" && !statusReason.trim()) {
      setStatusError("Vui lòng nhập lý do tạm khóa cửa hàng.");
      return;
    }
    setStatusBusy(true);
    setStatusError(null);
    try {
      await api.put(superadminEndpoint("tenants", statusTarget.tenant.id) + "/status", {
        status: statusTarget.nextStatus,
        reason: statusReason.trim() || undefined,
      });
      toast.success(
        statusTarget.nextStatus === "suspended"
          ? "Đã tạm khóa cửa hàng."
          : "Đã khôi phục cửa hàng.",
      );
      setStatusTarget(null);
      void tenantsQuery.refetch();
    } catch (error: unknown) {
      const message = describeMutationError(error, "Cập nhật trạng thái thất bại.");
      setStatusError(message);
      toast.error(message);
    } finally {
      setStatusBusy(false);
    }
  };

  const openCreate = () => {
    setCreateValues(createEmptyTenantForm());
    setCreateKey(newIdempotencyKey("tenant"));
    setCreateErrors({});
    setCreateApiError(null);
    setCreateOpen(true);
  };

  const updateCreateField = <K extends keyof TenantCreateValues>(key: K, value: TenantCreateValues[K]) => {
    setCreateValues((prev) => ({ ...prev, [key]: value }));
    setCreateErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const handleCreate = async () => {
    if (createBusy) return;
    const validation = validateTenantCreate(createValues);
    if (Object.keys(validation).length > 0) {
      setCreateErrors(validation);
      return;
    }
    setCreateBusy(true);
    setCreateApiError(null);
    try {
      await api.post(superadminEndpoint("tenants"), buildTenantCreatePayload(createValues, createKey));
      toast.success("Đã tạo cửa hàng.");
      setCreateOpen(false);
      setCreateKey("");
      setPage(1);
      void tenantsQuery.refetch();
    } catch (error: unknown) {
      const mapped = mapTenantCreateErrors(getApiFieldErrors(error));
      if (Object.keys(mapped).length > 0) setCreateErrors(mapped);
      const message = describeMutationError(error, "Tạo cửa hàng thất bại.");
      setCreateApiError(message);
      toast.error(message);
    } finally {
      setCreateBusy(false);
    }
  };

  const filteredPlans = plans.length > 0;

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        eyebrow="Quản lý nền tảng"
        title="Cửa hàng (Tenants)"
        description="Danh sách cửa hàng đã cấp cho chủ sở hữu, tên miền, gói dịch vụ và trạng thái vận hành. Tenant dự phòng trong pool không xuất hiện tại đây."
        actions={
          <>
            {canCreate ? (
              <button type="button" onClick={openCreate} className={cn(SA_BTN, FOCUS)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Tạo cửa hàng
              </button>
            ) : null}
            <button
              type="button"
              onClick={refreshAll}
              disabled={tenantsQuery.isFetching}
              className={cn(SA_BTN_SECONDARY, FOCUS)}
            >
              <RefreshCw className={cn("h-4 w-4", tenantsQuery.isFetching && "motion-safe:animate-spin")} aria-hidden="true" />
              Làm mới
            </button>
          </>
        }
      />

      <Panel title="Tìm kiếm & lọc" description="Lọc theo mã, tên miền, chủ sở hữu, trạng thái cửa hàng và trạng thái đăng ký.">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setPage(1);
              void tenantsQuery.refetch();
            }}
            className="relative md:col-span-2"
          >
            <label htmlFor="tenant-search" className="sr-only">
              Tìm cửa hàng
            </label>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sa-muted)]" aria-hidden="true" />
            <input
              id="tenant-search"
              type="search"
              placeholder="Tìm theo mã, tên miền, email chủ sở hữu…"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              className={cn(SA_INPUT, "pl-9", FOCUS)}
            />
          </form>
          <div>
            <label htmlFor="tenant-status-filter" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[var(--sa-muted)]">
              Trạng thái cửa hàng
            </label>
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 shrink-0 text-[var(--sa-muted)]" aria-hidden="true" />
              <select
                id="tenant-status-filter"
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setPage(1);
                }}
                className={cn(SA_SELECT, FOCUS)}
              >
                <option value="">Tất cả trạng thái</option>
                <option value="active">Đang hoạt động</option>
                <option value="suspended">Tạm khóa</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="tenant-sub-filter" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[var(--sa-muted)]">
              Trạng thái đăng ký
            </label>
            <select
              id="tenant-sub-filter"
              value={subscriptionFilter}
              onChange={(event) => {
                setSubscriptionFilter(event.target.value);
                setPage(1);
              }}
              className={cn(SA_SELECT, FOCUS)}
            >
              <option value="">Tất cả đăng ký</option>
              <option value="trialing">Dùng thử</option>
              <option value="expired">Hết hạn</option>
              <option value="active">Đang hiệu lực</option>
              <option value="none">Chưa gán gói</option>
            </select>
          </div>
        </div>
      </Panel>

      {loading ? (
        <LoadingBlock label="Đang tải danh sách cửa hàng…" />
      ) : tenantsQuery.isError ? (
        <ErrorBlock
          error={tenantsQuery.error}
          title="Không tải được danh sách cửa hàng"
          onRetry={() => void tenantsQuery.refetch()}
          retrying={tenantsQuery.isFetching}
        />
      ) : tenants.length === 0 ? (
        <EmptyBlock>
          <Building2 className="h-8 w-8 text-[var(--sa-muted)]" aria-hidden="true" />
          <p>Không tìm thấy cửa hàng nào.</p>
          <p className="text-xs">Thử từ khóa khác hoặc xóa bộ lọc.</p>
        </EmptyBlock>
      ) : (
        <div className={cn(SA_PANEL, "overflow-hidden")}>
          <TableShell label="Danh sách cửa hàng">
            <table className="w-full min-w-[900px] border-collapse text-left text-sm">
              <thead className="bg-[var(--sa-panel-raised)]">
                <tr>
                  <th scope="col" className={SA_TH}>Cửa hàng</th>
                  <th scope="col" className={SA_TH}>Tên miền</th>
                  <th scope="col" className={SA_TH}>Chủ sở hữu</th>
                  <th scope="col" className={SA_TH}>Gói SaaS</th>
                  <th scope="col" className={SA_TH}>Trạng thái cửa hàng</th>
                  <th scope="col" className={cn(SA_TH, "text-right")}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {tenants.map((tenant) => {
                  const domain = tenant.domains?.[0]?.domain;
                  const owner = ownerOf(tenant);
                  const label = tenantLabel(tenant);
                  const plan = tenant.active_subscription?.plan;
                  return (
                    <tr key={tenant.id} className="border-b border-[var(--sa-border)] last:border-0">
                      <td className={SA_TD}>
                        <Link
                          href={`/superadmin/tenants/${encodeURIComponent(tenant.id)}`}
                          title={label}
                          className={cn("block max-w-[240px] truncate font-medium text-[var(--sa-accent)] hover:underline", FOCUS)}
                        >
                          {label}
                        </Link>
                        <span className={cn("mt-0.5 block text-xs", SA_MUTED)}>
                          Tạo: {tenant.created_at ? new Date(tenant.created_at).toLocaleDateString("vi-VN") : "—"}
                        </span>
                      </td>
                      <td className={cn(SA_TD, SA_MUTED)}>
                        {domain ? (
                          <StorefrontLink domain={domain} />
                        ) : (
                          <span className="text-xs">Chưa gắn domain</span>
                        )}
                      </td>
                      <td className={SA_TD}>
                        {owner ? (
                          <div>
                            <div className="text-xs font-semibold">{owner.name || "Chưa đặt tên"}</div>
                            <div className={cn("text-xs", SA_MUTED)}>{owner.email}</div>
                          </div>
                        ) : (
                          <span className={cn("text-xs", SA_MUTED)}>Chưa liên kết</span>
                        )}
                      </td>
                      <td className={SA_TD}>
                        {plan ? (
                          <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-2.5 py-1 text-xs font-semibold">
                            <CheckCircle2 className="h-3.5 w-3.5 text-[var(--sa-accent)]" aria-hidden="true" />
                            {plan.name}
                          </span>
                        ) : (
                          <span className={cn("text-xs", SA_MUTED)}>Chưa gán gói</span>
                        )}
                        {tenant.active_subscription?.status ? (
                          <div className={cn("mt-1 text-xs", SA_MUTED)}>
                            Đăng ký: {tenant.active_subscription.status}
                          </div>
                        ) : null}
                      </td>
                      <td className={SA_TD}>
                        <StatusBadge status={tenant.status} />
                      </td>
                      <td className={cn(SA_TD, "text-right")}>
                        <div className="flex flex-wrap justify-end gap-2">
                          <Link
                            href={`/superadmin/tenants/${encodeURIComponent(tenant.id)}`}
                            className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", FOCUS)}
                          >
                            Chi tiết
                          </Link>
                          {canManage ? (
                            <>
                              <button
                                type="button"
                                onClick={() => openAssignModal(tenant)}
                                className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", FOCUS)}
                              >
                                Gán Gói
                              </button>
                              <button
                                type="button"
                                onClick={() => openStatusDialog(tenant)}
                                className={cn(
                                  tenant.status === "active" ? SA_BTN_SECONDARY : SA_BTN_SECONDARY,
                                  "min-h-9 border-[color:var(--sa-border)] px-2.5 text-xs",
                                  FOCUS,
                                )}
                              >
                                {tenant.status === "active" ? (
                                  <>
                                    <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" /> Khóa Store
                                  </>
                                ) : (
                                  "Mở Khóa"
                                )}
                              </button>
                            </>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableShell>
          {tenantsQuery.pageInfo ? (
            <SaPagination
              page={tenantsQuery.pageInfo.page}
              lastPage={tenantsQuery.pageInfo.lastPage}
              perPage={tenantsQuery.pageInfo.perPage}
              total={tenantsQuery.pageInfo.total}
              itemLabel="cửa hàng"
              busy={tenantsQuery.isFetching}
              onPageChange={setPage}
            />
          ) : null}
        </div>
      )}

      {assignTenant ? (
        <Modal
          title="Gán Gói Cước SaaS"
          description={`Cập nhật gói cước dịch vụ cho cửa hàng ${tenantLabel(assignTenant)}.`}
          onClose={() => setAssignTenant(null)}
        >
          <form onSubmit={handleSubmit(handleAssignSubscription)} noValidate className="space-y-4">
            <div>
              <label htmlFor="assign-plan" className={SA_LABEL}>
                Chọn Gói Dịch Vụ
              </label>
              <select
                id="assign-plan"
                aria-invalid={errors.planId ? true : undefined}
                aria-describedby={errors.planId ? "assign-plan-error" : undefined}
                {...register("planId")}
                className={cn(SA_SELECT, "mt-1.5", FOCUS)}
              >
                <option value="">-- Chọn gói --</option>
                {plans.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.name} ({Number(plan.price).toLocaleString("vi-VN")} đ)
                  </option>
                ))}
              </select>
              <FormFieldError id="assign-plan-error" message={errors.planId?.message} />
            </div>
            {!filteredPlans ? (
              <p className={cn("text-xs", SA_MUTED)}>
                Chưa có gói dịch vụ nào trong API. Tạo gói trước khi gán.
              </p>
            ) : null}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAssignTenant(null)} className={cn(SA_BTN_SECONDARY, FOCUS)}>
                Hủy
              </button>
              <button type="submit" disabled={isSubmittingSub} className={cn(SA_BTN, FOCUS)}>
                {isSubmittingSub ? "Đang lưu…" : "Xác nhận gán gói"}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {statusTarget ? (
        <ConfirmDialog
          title={statusTarget.nextStatus === "suspended" ? "Tạm khóa cửa hàng" : "Khôi phục cửa hàng"}
          description={`Cửa hàng: ${tenantLabel(statusTarget.tenant)} (${statusTarget.tenant.id})`}
          confirmLabel={statusTarget.nextStatus === "suspended" ? "Tạm khóa" : "Khôi phục"}
          tone={statusTarget.nextStatus === "suspended" ? "danger" : "primary"}
          busy={statusBusy}
          error={statusError}
          onCancel={() => setStatusTarget(null)}
          onConfirm={() => void handleConfirmStatus()}
        >
          <p className={cn("text-sm", SA_MUTED)}>
            {statusTarget.nextStatus === "suspended"
              ? "Cửa hàng sẽ ngừng bán, chặn ghi từ merchant và hiển thị lý do cho chủ cửa hàng. Dữ liệu và lịch sử được giữ nguyên."
              : "Cửa hàng hoạt động trở lại và giữ nguyên dữ liệu hiện có."}
          </p>
          <div>
            <label htmlFor="tenant-status-reason" className={SA_LABEL}>
              Lý do {statusTarget.nextStatus === "suspended" ? "(bắt buộc)" : "(không bắt buộc)"}
            </label>
            <textarea
              id="tenant-status-reason"
              value={statusReason}
              onChange={(event) => setStatusReason(event.target.value)}
              rows={3}
              className={cn(SA_INPUT, "mt-1.5 h-auto py-2", FOCUS)}
              placeholder="Ví dụ: vi phạm điều khoản, quá hạn thanh toán…"
            />
          </div>
        </ConfirmDialog>
      ) : null}

      {createOpen ? (
        <Modal
          title="Tạo cửa hàng thủ công"
          description="Cấp shop cho chủ đã chọn qua luồng cấp shop chung. Backend tự ưu tiên tenant dự phòng trong pool và fallback tạo mới khi pool rỗng."
          onClose={() => setCreateOpen(false)}
          wide
        >
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void handleCreate();
            }}
            noValidate
            className="space-y-4"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="create-store-name" className={SA_LABEL}>Tên cửa hàng *</label>
                <input
                  id="create-store-name"
                  type="text"
                  value={createValues.storeName}
                  onChange={(event) => updateCreateField("storeName", event.target.value)}
                  aria-invalid={createErrors.storeName ? true : undefined}
                  aria-describedby={createErrors.storeName ? "create-store-name-error" : undefined}
                  className={cn(SA_INPUT, "mt-1.5", FOCUS)}
                />
                <FieldError id="create-store-name-error" message={createErrors.storeName} />
              </div>
              <div>
                <label htmlFor="create-owner-email" className={SA_LABEL}>Email chủ sở hữu *</label>
                <input
                  id="create-owner-email"
                  type="email"
                  value={createValues.ownerEmail}
                  onChange={(event) => updateCreateField("ownerEmail", event.target.value)}
                  aria-invalid={createErrors.ownerEmail ? true : undefined}
                  aria-describedby={createErrors.ownerEmail ? "create-owner-email-error" : undefined}
                  className={cn(SA_INPUT, "mt-1.5", FOCUS)}
                />
                <FieldError id="create-owner-email-error" message={createErrors.ownerEmail} />
              </div>
              <div>
                <label htmlFor="create-plan" className={SA_LABEL}>Gói dịch vụ ban đầu</label>
                <select
                  id="create-plan"
                  value={createValues.planId}
                  onChange={(event) => updateCreateField("planId", event.target.value)}
                  aria-invalid={createErrors.planId ? true : undefined}
                  className={cn(SA_SELECT, "mt-1.5", FOCUS)}
                >
                  <option value="">Chưa gán gói</option>
                  {plans.map((plan) => (
                    <option key={plan.id} value={String(plan.id)}>
                      {plan.name}
                    </option>
                  ))}
                </select>
                <FieldError id="create-plan-error" message={createErrors.planId} />
              </div>
              <div>
                <label htmlFor="create-slug" className={SA_LABEL}>Slug cửa hàng *</label>
                <input
                  id="create-slug"
                  type="text"
                  value={createValues.slug}
                  onChange={(event) => updateCreateField("slug", event.target.value)}
                  aria-invalid={createErrors.slug ? true : undefined}
                  aria-describedby={createErrors.slug ? "create-slug-error" : undefined}
                  className={cn(SA_INPUT, "mt-1.5", FOCUS)}
                  placeholder="ten-cua-hang"
                />
                <FieldError id="create-slug-error" message={createErrors.slug} />
              </div>
            </div>
            {createApiError ? <FieldError id="create-api-error" message={createApiError} /> : null}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCreateOpen(false)} className={cn(SA_BTN_SECONDARY, FOCUS)}>
                Hủy
              </button>
              <button type="submit" disabled={createBusy} className={cn(SA_BTN, FOCUS)}>
                {createBusy ? "Đang tạo…" : "Tạo cửa hàng"}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
    </div>
  );
}

function TenantsFallback() {
  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Quản lý nền tảng" title="Cửa hàng (Tenants)" />
      <LoadingBlock label="Đang tải bộ lọc…" />
    </div>
  );
}

function TenantsSearchParams() {
  const searchParams = useSearchParams();
  return (
    <TenantsContent
      initialStatus={searchParams.get("status")?.trim() || ""}
      initialSubscription={searchParams.get("subscription")?.trim() || ""}
    />
  );
}

export default function SuperAdminTenantsPage() {
  return (
    <Suspense fallback={<TenantsFallback />}>
      <TenantsSearchParams />
    </Suspense>
  );
}
