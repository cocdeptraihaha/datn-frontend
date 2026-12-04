"use client";

import { ModalOverlay } from "@/components/ui/ModalOverlay";
import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { adminRows, useSuperadminInvalidate, useSuperadminListQuery } from "@/lib/queries";
import {
  CreditCard,
  Plus,
  RefreshCw,
  Check,
  Trash2,
  Edit2,
  X,
  Layers,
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

interface PlanItem {
  id: number;
  name: string;
  slug: string;
  price: number;
  interval: string;
  limits: {
    max_products?: number;
    max_storage_mb?: number;
  } | null;
  features: string[] | null;
  is_active: boolean;
  subscriptions_count?: number;
}

export default function SuperAdminPlansPage() {
  const plansQuery = useSuperadminListQuery("plans");
  const invalidateSuperadmin = useSuperadminInvalidate();
  const plans = adminRows<PlanItem>(plansQuery.data);
  const loading = plansQuery.isLoading;

  // Form Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<PlanItem | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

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
    toast.error(
      (plansQuery.error as { response?: { data?: { message?: string } } }).response?.data?.message ||
        "Không thể tải danh sách gói cước",
    );
  }, [plansQuery.isError, plansQuery.error]);

  const openCreateModal = () => {
    setEditingPlan(null);
    reset(createEmptyPlanForm());
    setModalOpen(true);
  };

  const openEditModal = (p: PlanItem) => {
    setEditingPlan(p);
    reset({
      name: p.name,
      slug: p.slug,
      price: String(p.price ?? 0),
      interval: p.interval === "year" ? "year" : "month",
      maxProducts: String(p.limits?.max_products ?? 50),
      maxStorageMb: String(p.limits?.max_storage_mb ?? 500),
      features: p.features ? p.features.join(", ") : "",
      isActive: p.is_active,
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: PlanFormValues) => {
    if (isSubmitting) return;
    setIsSubmitting(true);

    const payload = buildPlanPayload(values);

    try {
      if (editingPlan) {
        await api.put(`/superadmin/plans/${editingPlan.id}`, payload);
        toast.success("Cập nhật gói cước thành công!");
      } else {
        await api.post("/superadmin/plans", payload);
        toast.success("Tạo gói cước SaaS mới thành công!");
      }
      setModalOpen(false);
      invalidateSuperadmin("plans");
    } catch (error: unknown) {
      // Keep the modal open with the entered values so the admin can fix the
      // rejected field instead of re-typing the whole plan.
      const data = (error as {
        response?: { data?: { message?: string; errors?: Record<string, string[] | string> } };
      }).response?.data;

      const mapped = mapPlanApiErrors(data?.errors);
      for (const [field, message] of Object.entries(mapped.fields)) {
        setError(field as keyof PlanFormValues, { type: "server", message });
      }

      toast.error(
        data?.message ||
          mapped.unmapped[0] ||
          (Object.keys(mapped.fields).length > 0
            ? "Vui lòng kiểm tra lại các trường được đánh dấu."
            : "Lỗi lưu gói cước"),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (plan: PlanItem) => {
    if (!window.confirm(`Bạn có chắc muốn xóa gói cước "${plan.name}" không?`)) return;

    try {
      await api.delete(`/superadmin/plans/${plan.id}`);
      toast.success("Đã xóa gói cước!");
      invalidateSuperadmin("plans");
    } catch (error: unknown) {
      toast.error((error as { response?: { data?: { message?: string } } }).response?.data?.message || "Không thể xóa gói cước");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <CreditCard className="h-7 w-7 text-rose-600" />
            Gói Cước Dịch Vụ SaaS (Plans)
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Định nghĩa các bậc gói cước, giới hạn sản phẩm, dung lượng lưu trữ và tính năng cho Tenants.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="flex items-center gap-2 px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-sm font-semibold transition-colors shadow-sm self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          Tạo Gói Mới
        </button>
      </div>

      {/* Grid of Plans */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3">
          <RefreshCw className="h-8 w-8 animate-spin text-rose-600" />
          <p className="text-sm font-medium text-slate-500">Đang tải danh sách gói cước...</p>
        </div>
      ) : plans.length === 0 ? (
        <div className="bg-white p-16 rounded-xl border border-slate-200 text-center space-y-3">
          <Layers className="h-12 w-12 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-slate-800">Chưa có gói cước nào</h3>
          <p className="text-xs text-slate-400">Bấm nút &quot;Tạo Gói Mới&quot; để thiết lập gói cước đầu tiên.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {plans.map((p) => (
            <div
              key={p.id}
              className={`bg-white rounded-2xl border p-6 flex flex-col justify-between shadow-sm relative transition-all ${
                p.is_active
                  ? "border-slate-200 hover:border-rose-300"
                  : "border-slate-200 opacity-60 bg-slate-50/50"
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-1 rounded-md bg-rose-50 text-rose-700 text-xs font-bold uppercase tracking-wider">
                    {p.interval === "year" ? "Hàng năm" : "Hàng tháng"}
                  </span>
                  <span
                    className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                      p.is_active
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {p.is_active ? "Đang mở" : "Tắt"}
                  </span>
                </div>

                <div>
                  <h3 className="text-xl font-bold text-slate-900">{p.name}</h3>
                  <div className="text-xs font-mono text-slate-400 mt-0.5">slug: {p.slug}</div>
                </div>

                <div className="pt-2">
                  <span className="text-3xl font-black text-slate-900">
                    {Number(p.price).toLocaleString("vi-VN")}
                  </span>
                  <span className="text-sm font-medium text-slate-500 ml-1">
                    đ / {p.interval === "year" ? "năm" : "tháng"}
                  </span>
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span className="font-medium">Giới hạn sản phẩm:</span>
                    <strong className="text-slate-900">{p.limits?.max_products ?? "Không giới hạn"}</strong>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span className="font-medium">Dung lượng:</span>
                    <strong className="text-slate-900">{p.limits?.max_storage_mb ?? 500} MB</strong>
                  </div>
                </div>

                {p.features && p.features.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 space-y-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                      Tính năng
                    </span>
                    {p.features.map((feat, idx) => (
                      <div key={idx} className="flex items-center gap-2 text-xs text-slate-700">
                        <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-6 mt-4 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs text-slate-400">
                  <strong className="text-slate-700">{p.subscriptions_count ?? 0}</strong> stores dùng
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => openEditModal(p)}
                    className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                    title="Chỉnh sửa"
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(p)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                    title="Xóa gói"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Create / Edit Plan */}
      {modalOpen && (
        <ModalOverlay onClose={() => setModalOpen(false)} className="bg-slate-900/60 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="plan-modal-title"
            className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 relative animate-in fade-in zoom-in-95 duration-150"
          >
            <button
              onClick={() => setModalOpen(false)}
              className="absolute right-4 top-4 p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 id="plan-modal-title" className="text-lg font-bold text-slate-900 mb-1">
              {editingPlan ? "Chỉnh Sửa Gói Cước" : "Tạo Gói Cước SaaS Mới"}
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Cấu hình thông tin chi phí, thời hạn và phân quyền tính năng cho tenant.
            </p>

            <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="plan-name" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Tên gói cước *
                  </label>
                  <input
                    id="plan-name"
                    type="text"
                    aria-invalid={errors.name ? true : undefined}
                    aria-describedby={errors.name ? "plan-name-error" : undefined}
                    {...register("name")}
                    placeholder="VD: Pro Merchant"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                  />
                  <FormFieldError id="plan-name-error" message={errors.name?.message} />
                </div>
                <div>
                  <label htmlFor="plan-slug" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Slug định danh
                  </label>
                  <input
                    id="plan-slug"
                    type="text"
                    aria-invalid={errors.slug ? true : undefined}
                    aria-describedby={errors.slug ? "plan-slug-error" : undefined}
                    {...register("slug")}
                    placeholder="pro-merchant"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                  />
                  <FormFieldError id="plan-slug-error" message={errors.slug?.message} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="plan-price" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Giá (VNĐ) *
                  </label>
                  <input
                    id="plan-price"
                    type="number"
                    min="0"
                    aria-invalid={errors.price ? true : undefined}
                    aria-describedby={errors.price ? "plan-price-error" : undefined}
                    {...register("price")}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                  />
                  <FormFieldError id="plan-price-error" message={errors.price?.message} />
                </div>
                <div>
                  <label htmlFor="plan-interval" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Chu kỳ thanh toán
                  </label>
                  <select
                    id="plan-interval"
                    {...register("interval")}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                  >
                    <option value="month">Hàng tháng (Month)</option>
                    <option value="year">Hàng năm (Year)</option>
                  </select>
                  <FormFieldError id="plan-interval-error" message={errors.interval?.message} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="plan-max-products" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Max Sản phẩm
                  </label>
                  <input
                    id="plan-max-products"
                    type="number"
                    min="1"
                    aria-invalid={errors.maxProducts ? true : undefined}
                    aria-describedby={errors.maxProducts ? "plan-max-products-error" : undefined}
                    {...register("maxProducts")}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                  />
                  <FormFieldError id="plan-max-products-error" message={errors.maxProducts?.message} />
                </div>
                <div>
                  <label htmlFor="plan-max-storage" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Max Dung lượng (MB)
                  </label>
                  <input
                    id="plan-max-storage"
                    type="number"
                    min="10"
                    aria-invalid={errors.maxStorageMb ? true : undefined}
                    aria-describedby={errors.maxStorageMb ? "plan-max-storage-error" : undefined}
                    {...register("maxStorageMb")}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                  />
                  <FormFieldError id="plan-max-storage-error" message={errors.maxStorageMb?.message} />
                </div>
              </div>

              <div>
                <label htmlFor="plan-features" className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  Tính năng (cách nhau bằng dấu phẩy)
                </label>
                <input
                  id="plan-features"
                  type="text"
                  {...register("features")}
                  placeholder="custom_domain, payment_gateways, priority_support"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                />
                <FormFieldError id="plan-features-error" message={errors.features?.message} />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="isActiveCheck"
                  {...register("isActive")}
                  className="rounded text-rose-600 focus:ring-rose-500 h-4 w-4"
                />
                <label htmlFor="isActiveCheck" className="text-xs font-semibold text-slate-700">
                  Kích hoạt gói dịch vụ (cho phép tenants đăng ký)
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-lg transition-colors shadow-sm disabled:opacity-50"
                >
                  {isSubmitting ? "Đang lưu..." : editingPlan ? "Cập nhật gói" : "Tạo gói cước"}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
}
