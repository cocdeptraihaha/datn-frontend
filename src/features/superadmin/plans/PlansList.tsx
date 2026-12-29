"use client";

import { useEffect, useState } from "react";
import { Edit2, Layers, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useSuperAdminList } from "@/lib/superadmin/api";
import { useSuperadminInvalidate } from "@/lib/superadmin-queries";
import { PERMISSIONS } from "@/lib/superadmin/contract";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import {
  AccessDeniedBlock,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  SA_BTN,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_MUTED,
  SA_PANEL,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import type { PlanItem } from "./types";
import { COMMERCIAL_PLAN_LIMITS, MONITORING_PLAN_LIMITS, PLAN_AI_FEATURES, formatPlanLimit, getPlanAiMode, getPlanFeatureLabels, readPlanLimit } from "@/lib/plan-entitlement-display";
import PlanFormDialog from "./PlanFormDialog";
import PlanDeleteDialog from "./PlanDeleteDialog";

export default function PlansList() {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.plansView);
  const canManage = access.can(PERMISSIONS.plansManage);

  const plansQuery = useSuperAdminList<PlanItem>("plans", { extended: 1 }, canView);
  const plans = plansQuery.rows;
  const invalidateSuperadmin = useSuperadminInvalidate();
  const loading = plansQuery.isLoading;

  const [formOpen, setFormOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<PlanItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PlanItem | null>(null);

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
    setFormOpen(true);
  };

  const openEditModal = (plan: PlanItem) => {
    setEditingPlan(plan);
    setFormOpen(true);
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        eyebrow="Gói cước & thanh toán"
        title="Gói cước SaaS (Plans)"
        description="Quản lý gói cước và quyền lợi. Tắt gói đã dùng để giữ lịch sử."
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
                    <dd className="font-semibold">{plan.trial_days ? `${plan.trial_days} ngày` : "Mặc định nền tảng"}</dd>
                  </div>
                  {COMMERCIAL_PLAN_LIMITS.map((field) => (
                    <div key={field.key} className="flex justify-between gap-2">
                      <dt className={SA_MUTED}>{field.label}</dt>
                      <dd className="font-semibold">{formatPlanLimit(readPlanLimit(plan.limits, field.key), field.unit)}</dd>
                    </div>
                  ))}
                  {MONITORING_PLAN_LIMITS.filter((field) => readPlanLimit(plan.limits, field.key) !== undefined).map((field) => (
                    <div key={field.key} className="flex justify-between gap-2">
                      <dt className={SA_MUTED}>{field.label} (chỉ theo dõi)</dt>
                      <dd className="font-medium">{formatPlanLimit(readPlanLimit(plan.limits, field.key), field.unit)}</dd>
                    </div>
                  ))}
                </dl>

                <div className="space-y-1.5 border-t border-[var(--sa-border)] pt-3 text-xs">
                  <span className={cn("block text-[11px] font-semibold uppercase tracking-wider", SA_MUTED)}>Quyền AI theo gói</span>
                  <dl className="space-y-1.5">
                    {PLAN_AI_FEATURES.map(({ key, label }) => {
                      const mode = getPlanAiMode(plan.features, key);
                      return (
                        <div key={key} className="flex justify-between gap-2">
                          <dt className={SA_MUTED}>{label}</dt>
                          <dd className={cn("font-semibold text-right", mode === "disabled" && "text-[var(--sa-danger)]")}>
                            {mode === "default" ? "Mặc định (bật)" : mode === "enabled" ? "Bật" : "Tắt"}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                </div>
                {getPlanFeatureLabels(plan.features).length > 0 ? (
                  <div className="space-y-1.5 border-t border-[var(--sa-border)] pt-3">
                    <span className={cn("block text-[11px] font-semibold uppercase tracking-wider", SA_MUTED)}>
                      Mô tả quyền lợi
                    </span>
                    <ul className="list-disc space-y-1.5 pl-4 text-xs">
                      {getPlanFeatureLabels(plan.features).map((feature, index) => (
                        <li key={feature + "-" + index} className="break-words">{feature}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>

              <div className="mt-5 flex items-center justify-between gap-2 border-t border-[var(--sa-border)] pt-4">
                <div className="text-xs">
                  <strong className="text-[var(--sa-text)]">{plan.subscriptions_count ?? 0}</strong>
                  <span className={SA_MUTED}> cửa hàng dùng</span>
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
                      onClick={() => setDeleteTarget(plan)}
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

      {formOpen ? (
        <PlanFormDialog
          key={editingPlan ? `edit-${editingPlan.id}` : "create"}
          plan={editingPlan}
          onClose={() => setFormOpen(false)}
          onDone={() => {
            setFormOpen(false);
            invalidateSuperadmin("plans");
          }}
        />
      ) : null}

      {deleteTarget ? (
        <PlanDeleteDialog
          key={`delete-${deleteTarget.id}`}
          plan={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onDone={() => {
            setDeleteTarget(null);
            invalidateSuperadmin("plans");
          }}
        />
      ) : null}
    </div>
  );
}
