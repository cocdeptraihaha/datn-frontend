"use client";

import Link from "next/link";
import { ModalOverlay } from "@/components/ui/ModalOverlay";
import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import {
  adminRows,
  useSuperadminInvalidate,
  useSuperadminListQuery,
} from "@/lib/queries";
import {
  Building2,
  Search,
  Filter,
  RefreshCw,
  CreditCard,
  ExternalLink,
  ShieldAlert,
  CheckCircle2,
  X,
} from "lucide-react";
import api from "@/lib/api";
import { toast } from "sonner";
import FormFieldError from "@/components/admin/FormFieldError";
import {
  buildSubscriptionAssignPayload,
  subscriptionAssignSchema,
  type SubscriptionAssignFormValues,
} from "@/lib/subscription-form-schema";

interface TenantItem {
  id: string;
  store_name?: string | null;
  data?: { store_name?: string | null } | null;
  status: "active" | "suspended";
  created_at: string;
  domains: Array<{ id: number; domain: string }>;
  users: Array<{ id: number; name: string; email: string }>;
  active_subscription?: {
    id: number;
    plan_id: number;
    status: string;
    starts_at: string;
    ends_at: string;
    plan?: {
      id: number;
      name: string;
      price: number;
    };
  };
}

interface PlanItem {
  id: number;
  name: string;
  price: number;
}

export default function SuperAdminTenantsPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // Modal State for Subscription Assignment
  const [selectedTenant, setSelectedTenant] = useState<TenantItem | null>(null);
  const [isSubmittingSub, setIsSubmittingSub] = useState(false);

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

  const params: Record<string, string> = {};
  if (search) params.search = search;
  if (statusFilter) params.status = statusFilter;

  const tenantsQuery = useSuperadminListQuery("tenants", params);
  const plansQuery = useSuperadminListQuery("plans");
  const invalidateSuperadmin = useSuperadminInvalidate();
  const tenants = adminRows<TenantItem>(tenantsQuery.data);
  const plans = adminRows<PlanItem>(plansQuery.data);
  const loading = tenantsQuery.isLoading;

  useEffect(() => {
    if (!tenantsQuery.isError) return;
    toast.error(
      (tenantsQuery.error as { response?: { data?: { message?: string } } }).response?.data
        ?.message || "Không thể tải danh sách Tenants",
    );
  }, [tenantsQuery.isError, tenantsQuery.error]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void tenantsQuery.refetch();
  };

  const handleToggleStatus = async (tenant: TenantItem) => {
    const nextStatus = tenant.status === "active" ? "suspended" : "active";
    const confirmMsg =
      nextStatus === "suspended"
        ? `Bạn có chắc chắn muốn TẠM KHÓA cửa hàng "${tenant.id}" không?`
        : `Bạn có muốn MỞ KHÓA cửa hàng "${tenant.id}" hoạt động trở lại?`;

    if (!window.confirm(confirmMsg)) return;

    try {
      await api.put(`/superadmin/tenants/${tenant.id}/status`, {
        status: nextStatus,
      });
      toast.success(`Đã cập nhật trạng thái tenant thành "${nextStatus}"`);
      invalidateSuperadmin("tenants");
    } catch (error: unknown) {
      toast.error((error as { response?: { data?: { message?: string } } }).response?.data?.message || "Cập nhật trạng thái thất bại");
    }
  };

  const handleAssignSubscription = async (values: SubscriptionAssignFormValues) => {
    if (!selectedTenant) return;

    setIsSubmittingSub(true);
    try {
      await api.post(
        `/superadmin/tenants/${selectedTenant.id}/subscription`,
        buildSubscriptionAssignPayload(values),
      );

      toast.success("Đã gán gói cước cho tenant thành công!");
      setSelectedTenant(null);
      invalidateSuperadmin("tenants");
    } catch (error: unknown) {
      // Keep the modal open so the admin can retry the rejected selection.
      const data = (error as {
        response?: { data?: { message?: string; errors?: Record<string, string[] | string> } };
      }).response?.data;
      const planMessage = data?.errors?.plan_id;
      if (planMessage) {
        setError("planId", {
          type: "server",
          message: Array.isArray(planMessage) ? planMessage[0] : planMessage,
        });
      }
      toast.error(data?.message || "Gán gói cước thất bại");
    } finally {
      setIsSubmittingSub(false);
    }
  };

  const openAssignModal = (tenant: TenantItem) => {
    setSelectedTenant(tenant);
    const initialPlan = tenant.active_subscription?.plan_id ?? plans[0]?.id ?? "";
    reset({ planId: initialPlan ? String(initialPlan) : "" });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <Building2 className="h-7 w-7 text-rose-600" />
            Quản Lý Cửa Hàng (Tenants)
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Danh sách toàn bộ các merchant stores, tên miền, chủ sở hữu và gói cước SaaS.
          </p>
        </div>

        <button
          onClick={() => void tenantsQuery.refetch()}
          className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl text-sm font-semibold text-slate-700 transition-colors shadow-sm self-start sm:self-auto"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin text-rose-600" : ""}`} />
          Làm mới
        </button>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-3 items-center justify-between">
        <form onSubmit={handleSearchSubmit} className="w-full md:w-96 relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Tìm theo Tenant ID, Domain, Email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
          />
        </form>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <Filter className="h-4 w-4" />
            Lọc trạng thái:
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="active">Đang hoạt động</option>
            <option value="suspended">Tạm khóa (Suspended)</option>
          </select>
        </div>
      </div>

      {/* Tenants Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <RefreshCw className="h-8 w-8 animate-spin text-rose-600" />
            <p className="text-sm font-medium text-slate-500">Đang tải danh sách Tenant...</p>
          </div>
        ) : tenants.length === 0 ? (
          <div className="py-16 text-center text-slate-500 space-y-2">
            <Building2 className="h-10 w-10 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-700">Không tìm thấy cửa hàng nào</p>
            <p className="text-xs text-slate-400">Thử tìm kiếm với từ khóa khác hoặc bỏ bộ lọc</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 text-xs font-bold uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-6">Cửa hàng</th>
                  <th className="py-3.5 px-6">Subdomain / URL</th>
                  <th className="py-3.5 px-6">Chủ sở hữu</th>
                  <th className="py-3.5 px-6">Gói SaaS</th>
                  <th className="py-3.5 px-6">Trạng thái</th>
                  <th className="py-3.5 px-6 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tenants.map((t) => {
                  const domain = t.domains?.[0]?.domain || `${t.id}.localhost`;
                  const owner = t.users?.[0];
                  const subPlan = t.active_subscription?.plan;
                  const storeName = t.store_name?.trim() || t.data?.store_name?.trim();
                  const label = storeName || t.domains?.[0]?.domain?.trim() || t.id;

                  return (
                    <tr key={t.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-4 px-6">
                        <Link
                          href={`/superadmin/tenants/${encodeURIComponent(t.id)}`}
                          title={label}
                          className="inline-block min-h-11 max-w-[220px] truncate rounded py-3 font-medium leading-5 text-[var(--sa-accent)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sa-accent)]"
                        >
                          {label}
                        </Link>
                      </td>
                      <td className="py-4 px-6">
                        <a
                          href={`http://${domain}:3000`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-mono font-medium text-indigo-600 hover:text-indigo-800 hover:underline"
                        >
                          {domain}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </td>
                      <td className="py-4 px-6">
                        {owner ? (
                          <div>
                            <div className="font-semibold text-slate-800 text-xs">{owner.name}</div>
                            <div className="text-slate-500 text-xs">{owner.email}</div>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Chưa liên kết</span>
                        )}
                      </td>
                      <td className="py-4 px-6">
                        {subPlan ? (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-semibold">
                            <CreditCard className="h-3.5 w-3.5" />
                            {subPlan.name}
                          </div>
                        ) : (
                          <span className="text-xs font-medium text-slate-400">Chưa gán gói</span>
                        )}
                      </td>
                      <td className="py-4 px-6">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                            t.status === "active"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-rose-50 text-rose-700 border border-rose-200"
                          }`}
                        >
                          {t.status === "active" ? (
                            <>
                              <CheckCircle2 className="h-3 w-3" /> Hoạt động
                            </>
                          ) : (
                            <>
                              <ShieldAlert className="h-3 w-3" /> Tạm khóa
                            </>
                          )}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-right space-x-2">
                        <button
                          onClick={() => openAssignModal(t)}
                          className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors"
                        >
                          Gán Gói
                        </button>
                        <button
                          onClick={() => handleToggleStatus(t)}
                          className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                            t.status === "active"
                              ? "bg-rose-50 text-rose-600 hover:bg-rose-100"
                              : "bg-emerald-50 text-emerald-600 hover:bg-emerald-100"
                          }`}
                        >
                          {t.status === "active" ? "Khóa Store" : "Mở Khóa"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Assign Subscription */}
      {selectedTenant && (
        <ModalOverlay onClose={() => setSelectedTenant(null)} className="bg-slate-900/60 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="assign-plan-title"
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 relative animate-in fade-in zoom-in-95 duration-150"
          >
            <button
              onClick={() => setSelectedTenant(null)}
              className="absolute right-4 top-4 p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 id="assign-plan-title" className="text-lg font-bold text-slate-900 mb-1">Gán Gói Cước SaaS</h3>
            <p className="text-xs text-slate-500 mb-4">
              Cập nhật gói cước dịch vụ cho cửa hàng <strong className="text-slate-800">{selectedTenant.id}</strong>.
            </p>

            <form onSubmit={handleSubmit(handleAssignSubscription)} noValidate className="space-y-4">
              <div>
                <label htmlFor="assign-plan" className="block text-xs font-bold uppercase text-slate-600 mb-1.5">
                  Chọn Gói Dịch Vụ
                </label>
                <select
                  id="assign-plan"
                  aria-invalid={errors.planId ? true : undefined}
                  aria-describedby={errors.planId ? "assign-plan-error" : undefined}
                  {...register("planId")}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                >
                  <option value="">-- Chọn gói --</option>
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({Number(p.price).toLocaleString("vi-VN")} đ)
                    </option>
                  ))}
                </select>
                <FormFieldError id="assign-plan-error" message={errors.planId?.message} />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedTenant(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingSub}
                  className="px-4 py-2 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-lg transition-colors shadow-sm disabled:opacity-50"
                >
                  {isSubmittingSub ? "Đang lưu..." : "Xác nhận gán gói"}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
}
