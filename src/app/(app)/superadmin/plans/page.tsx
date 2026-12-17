"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import {
  Check,
  Edit2,
  Layers,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import api from "@/lib/api";
import { toast } from "sonner";
import FormFieldError from "@/components/admin/FormFieldError";
import {
  buildPlanPayload,
  createEmptyPlanForm,
  mapPlanApiErrors,
  planFormSchema,
  type PlanFormValues,
} from "@/lib/plan-form-schema";
import {
  describeMutationError,
  getApiFieldErrors,
  useSuperAdminList,
} from "@/lib/superadmin/api";
import { PERMISSIONS, superadminEndpoint } from "@/lib/superadmin/contract";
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
  SA_BTN,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_INPUT,
  SA_LABEL,
  SA_LINK,
  SA_MUTED,
  SA_PANEL,
  SA_SELECT,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";

interface PlanItem {
  id: number;
  name: string;
  slug: string;
  price: number;
  interval: string;
  trial_days?: number | null;
  limits: {
    max_products?: number;
    max_storage_mb?: number;
    max_staff?: number;
    max_domains?: number;
  } | null;
  features: string[] | null;
  is_active: boolean;
  subscriptions_count?: number;
}

const formatLimit = (value?: number | null) => {
  if (value === undefined || value === null) return "Không giới hạn";
  return Number(value).toLocaleString("vi-VN");
};

export default function SuperAdminPlansPage() {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.plansView);
  const canManage = access.can(PERMISSIONS.plansManage);

  const plansQuery = useSuperAdminList<PlanItem>("plans", { extended: 1 }, canView);
  const plans = plansQuery.rows;
  const loading = plansQuery.isLoading;

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<PlanItem | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<PlanItem | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<PlanFormValues>({
    resolver: zodResolver(planFormSchema),
    defaultValues: createEmptyPlanForm(),
    mode: "onTouched",
  });

  useEffect(() => {
    if (!plansQuery.isError) return;
    console.error("[superadmin/plans] list error", plansQuery.error);
  }, [plansQuery.isError, plansQuery.error]);

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Gói cước & thanh toán" title="Gói cước SaaS" />
        <AccessDeniedBlock message="Bạn không có quyền xem gói cước (plans.view)." />
      </div>
    );
  }

  const openCreateModal = () => {
    setEditingPlan(null);
    reset(createEmptyPlanForm());
    setModalOpen(true);
  };

  const openEditModal = (plan: PlanItem) => {
    setEditingPlan(plan);
    reset({
      name: plan.name,
      slug: plan.slug,
      price: String(plan.price ?? 0),
      interval: plan.interval === "year" ? "year" : "month",
      trialDays: String(plan.trial_days ?? 0),
      maxProducts: String(plan.limits?.max_products ?? 50),
      maxStorageMb: String(plan.limits?.max_storage_mb ?? 500),
      maxStaff: String(plan.limits?.max_staff ?? 5),
      maxDomains: String(plan.limits?.max_domains ?? 1),
      features: plan.features ? plan.features.join(", ") : "",
      isActive: plan.is_active,
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: PlanFormValues) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    const payload = buildPlanPayload(values);

    try {
      if (editingPlan) {
        await api.put(superadminEndpoint("plans", editingPlan.id), payload);
        toast.success("Cập nhật gói cước thành công.");
      } else {
        await api.post(superadminEndpoint("plans"), payload);
        toast.success("Tạo gói cước SaaS mới thành công.");
      }
      setModalOpen(false);
      void plansQuery.refetch();
    } catch (error: unknown) {
      const data = getApiFieldErrors(error);
      const mapped = mapPlanApiErrors(data);
      for (const [field, message] of Object.entries(mapped.fields)) {
        setError(field as keyof PlanFormValues, { type: "server", message });
      }
      const message = describeMutationError(
        error,
        mapped.unmapped[0] ||
          (Object.keys(mapped.fields).length > 0
            ? "Vui lòng kiểm tra lại các trường được đánh dấu."
            : "Lỗi lưu gói cước."),
      );
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleteBusy) return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      await api.delete(superadminEndpoint("plans", deleteTarget.id));
      toast.success("Đã xóa gói cước.");
      setDeleteTarget(null);
      void plansQuery.refetch();
    } catch (error: unknown) {
      const message = describeMutationError(error, "Không thể xóa gói cước.");
      setDeleteError(message);
      toast.error(message);
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        eyebrow="Gói cước & thanh toán"
        title="Gói cước SaaS (Plans)"
        description="Định nghĩa bậc gói, giá, chu kỳ, dùng thử, giới hạn sản phẩm/nhân viên/dung lượng/tên miền và quyền lợi cho cửa hàng. Không xóa gói đã dùng; hãy tắt hoạt động để giữ lịch sử."
        actions={
          <>
            {canManage ? (
              <button type="button" onClick={openCreateModal} className={cn(SA_BTN, SA_FOCUS)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Tạo Gói Mới
              </button>
            ) : null}
            <button type="button" onClick={() => void plansQuery.refetch()} disabled={plansQuery.isFetching} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
              <RefreshCw className={cn("h-4 w-4", plansQuery.isFetching && "motion-safe:animate-spin")} aria-hidden="true" />
              Làm mới
            </button>
          </>
        }
      />

      {loading ? (
        <LoadingBlock label="Đang tải danh sách gói cước…" />
      ) : plansQuery.isError ? (
        <ErrorBlock
          error={plansQuery.error}
          title="Không tải được danh sách gói cước"
          onRetry={() => void plansQuery.refetch()}
          retrying={plansQuery.isFetching}
        />
      ) : plans.length === 0 ? (
        <EmptyBlock>
          <Layers className="h-8 w-8" aria-hidden="true" />
          <p>Chưa có gói cước nào.</p>
          {canManage ? (
            <button type="button" onClick={openCreateModal} className={cn(SA_BTN, SA_FOCUS)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tạo gói đầu tiên
            </button>
          ) : null}
        </EmptyBlock>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {plans.map((plan) => (
            <article
              key={plan.id}
              className={cn(
                SA_PANEL,
                "flex flex-col justify-between p-5 transition-colors",
                !plan.is_active && "opacity-70",
              )}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-2.5 py-1 text-xs font-semibold uppercase tracking-wider text-[var(--sa-accent)]">
                    {plan.interval === "year" ? "Hàng năm" : "Hàng tháng"}
                  </span>
                  <span
                    className={cn(
                      "rounded-full border px-2 py-0.5 text-xs font-semibold",
                      plan.is_active
                        ? "border-[color:var(--sa-accent)] text-[var(--sa-accent)]"
                        : "border-[var(--sa-border)] text-[var(--sa-muted)]",
                    )}
                  >
                    {plan.is_active ? "Đang mở" : "Đã tắt"}
                  </span>
                </div>

                <div>
                  <h2 className="text-xl font-semibold">{plan.name}</h2>
                  <p className={cn("text-xs font-mono", SA_MUTED)}>slug: {plan.slug}</p>
                </div>

                <div>
                  <span className="text-3xl font-semibold tabular-nums">
                    {Number(plan.price).toLocaleString("vi-VN")}
                  </span>
                  <span className={cn("ml-1 text-sm", SA_MUTED)}>
                    đ / {plan.interval === "year" ? "năm" : "tháng"}
                  </span>
                </div>

                <dl className="space-y-1.5 border-t border-[var(--sa-border)] pt-3 text-xs">
                  <div className="flex justify-between gap-2">
                    <dt className={SA_MUTED}>Dùng thử</dt>
                    <dd className="font-semibold">{plan.trial_days ? `${plan.trial_days} ngày` : "Không có"}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className={SA_MUTED}>Sản phẩm</dt>
                    <dd className="font-semibold">{formatLimit(plan.limits?.max_products)}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className={SA_MUTED}>Nhân viên</dt>
                    <dd className="font-semibold">{formatLimit(plan.limits?.max_staff)}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className={SA_MUTED}>Dung lượng</dt>
                    <dd className="font-semibold">
                      {plan.limits?.max_storage_mb !== undefined && plan.limits?.max_storage_mb !== null
                        ? `${formatLimit(plan.limits.max_storage_mb)} MB`
                        : "Không giới hạn"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className={SA_MUTED}>Tên miền</dt>
                    <dd className="font-semibold">{formatLimit(plan.limits?.max_domains)}</dd>
                  </div>
                </dl>

                {plan.features && plan.features.length > 0 ? (
                  <div className="space-y-1.5 border-t border-[var(--sa-border)] pt-3">
                    <span className={cn("block text-[11px] font-semibold uppercase tracking-wider", SA_MUTED)}>
                      Quyền lợi
                    </span>
                    {plan.features.map((feature, index) => (
                      <div key={`${feature}-${index}`} className="flex items-center gap-2 text-xs">
                        <Check className="h-3.5 w-3.5 shrink-0 text-[var(--sa-accent)]" aria-hidden="true" />
                        <span>{feature}</span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="mt-5 flex items-center justify-between gap-2 border-t border-[var(--sa-border)] pt-4">
                <div className="text-xs">
                  <strong className="text-[var(--sa-text)]">{plan.subscriptions_count ?? 0}</strong>
                  <span className={SA_MUTED}> cửa hàng dùng</span>
                  <div>
                    <Link
                      href={`/superadmin/audit-logs?target_type=plan&target_id=${plan.id}`}
                      className={cn(SA_LINK, "min-h-8 text-xs", SA_FOCUS)}
                    >
                      Lịch sử thay đổi
                    </Link>
                  </div>
                </div>
                {canManage ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(plan)}
                      aria-label={`Chỉnh sửa gói ${plan.name}`}
                      title="Chỉnh sửa"
                      className={cn(
                        "inline-flex h-10 w-10 items-center justify-center rounded-lg text-[var(--sa-muted)] hover:bg-[var(--sa-panel-raised)] hover:text-[var(--sa-accent)]",
                        SA_FOCUS,
                      )}
                    >
                      <Edit2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError(null);
                        setDeleteTarget(plan);
                      }}
                      aria-label={`Xóa gói ${plan.name}`}
                      title="Xóa gói"
                      className={cn(
                        "inline-flex h-10 w-10 items-center justify-center rounded-lg text-[var(--sa-muted)] hover:bg-[var(--sa-panel-raised)] hover:text-[var(--sa-danger)]",
                        SA_FOCUS,
                      )}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}

      {modalOpen ? (
        <Modal
          title={editingPlan ? "Chỉnh Sửa Gói Cước" : "Tạo Gói Cước SaaS Mới"}
          description="Cấu hình chi phí, thời hạn, giới hạn tài nguyên và quyền lợi cho cửa hàng."
          onClose={() => setModalOpen(false)}
          wide
        >
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="plan-name" className={SA_LABEL}>Tên gói cước *</label>
                <input
                  id="plan-name"
                  type="text"
                  aria-invalid={errors.name ? true : undefined}
                  aria-describedby={errors.name ? "plan-name-error" : undefined}
                  {...register("name")}
                  placeholder="VD: Pro Merchant"
                  className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
                />
                <FormFieldError id="plan-name-error" message={errors.name?.message} />
              </div>
              <div>
                <label htmlFor="plan-slug" className={SA_LABEL}>Slug định danh</label>
                <input
                  id="plan-slug"
                  type="text"
                  aria-invalid={errors.slug ? true : undefined}
                  aria-describedby={errors.slug ? "plan-slug-error" : undefined}
                  {...register("slug")}
                  placeholder="pro-merchant"
                  className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
                />
                <FormFieldError id="plan-slug-error" message={errors.slug?.message} />
              </div>
              <div>
                <label htmlFor="plan-price" className={SA_LABEL}>Giá (VNĐ) *</label>
                <input
                  id="plan-price"
                  type="number"
                  min="0"
                  aria-invalid={errors.price ? true : undefined}
                  aria-describedby={errors.price ? "plan-price-error" : undefined}
                  {...register("price")}
                  className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
                />
                <FormFieldError id="plan-price-error" message={errors.price?.message} />
              </div>
              <div>
                <label htmlFor="plan-interval" className={SA_LABEL}>Chu kỳ thanh toán</label>
                <select id="plan-interval" {...register("interval")} className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}>
                  <option value="month">Hàng tháng (Month)</option>
                  <option value="year">Hàng năm (Year)</option>
                </select>
                <FormFieldError id="plan-interval-error" message={errors.interval?.message} />
              </div>
              <div>
                <label htmlFor="plan-trial-days" className={SA_LABEL}>Thời gian dùng thử (ngày)</label>
                <input
                  id="plan-trial-days"
                  type="number"
                  min="0"
                  {...register("trialDays")}
                  className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
                />
                <FormFieldError id="plan-trial-days-error" message={errors.trialDays?.message} />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label htmlFor="plan-max-products" className={SA_LABEL}>Max Sản phẩm</label>
                <input
                  id="plan-max-products"
                  type="number"
                  min="0"
                  aria-invalid={errors.maxProducts ? true : undefined}
                  aria-describedby={errors.maxProducts ? "plan-max-products-error" : undefined}
                  {...register("maxProducts")}
                  className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
                />
                <FormFieldError id="plan-max-products-error" message={errors.maxProducts?.message} />
              </div>
              <div>
                <label htmlFor="plan-max-storage" className={SA_LABEL}>Max Dung lượng (MB)</label>
                <input
                  id="plan-max-storage"
                  type="number"
                  min="0"
                  aria-invalid={errors.maxStorageMb ? true : undefined}
                  aria-describedby={errors.maxStorageMb ? "plan-max-storage-error" : undefined}
                  {...register("maxStorageMb")}
                  className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
                />
                <FormFieldError id="plan-max-storage-error" message={errors.maxStorageMb?.message} />
              </div>
              <div>
                <label htmlFor="plan-max-staff" className={SA_LABEL}>Max Nhân viên</label>
                <input id="plan-max-staff" type="number" min="0" {...register("maxStaff")} className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)} />
                <FormFieldError id="plan-max-staff-error" message={errors.maxStaff?.message} />
              </div>
              <div>
                <label htmlFor="plan-max-domains" className={SA_LABEL}>Max Tên miền</label>
                <input id="plan-max-domains" type="number" min="0" {...register("maxDomains")} className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)} />
                <FormFieldError id="plan-max-domains-error" message={errors.maxDomains?.message} />
              </div>
            </div>

            <div>
              <label htmlFor="plan-features" className={SA_LABEL}>Tính năng (cách nhau bằng dấu phẩy)</label>
              <input
                id="plan-features"
                type="text"
                {...register("features")}
                placeholder="custom_domain, payment_gateways, priority_support"
                className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
              />
              <FormFieldError id="plan-features-error" message={errors.features?.message} />
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" {...register("isActive")} className="h-4 w-4" />
              Kích hoạt gói dịch vụ (cho phép cửa hàng đăng ký)
            </label>

            {Object.keys(errors).length > 0 ? (
              <FieldError id="plan-form-summary" message="Vui lòng kiểm tra lại các trường được đánh dấu." />
            ) : null}

            <div className="flex justify-end gap-2 border-t border-[var(--sa-border)] pt-4">
              <button type="button" onClick={() => setModalOpen(false)} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
                Hủy
              </button>
              <button type="submit" disabled={isSubmitting} className={cn(SA_BTN, SA_FOCUS)}>
                {isSubmitting ? "Đang lưu…" : editingPlan ? "Cập nhật gói" : "Tạo gói cước"}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {deleteTarget ? (
        <ConfirmDialog
          title={`Xóa gói ${deleteTarget.name}`}
          description="Gói đã có cửa hàng dùng sẽ không thể xóa; hãy tắt gói để giữ lịch sử."
          confirmLabel="Xóa gói"
          tone="danger"
          busy={deleteBusy}
          error={deleteError}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => void confirmDelete()}
        />
      ) : null}
    </div>
  );
}
