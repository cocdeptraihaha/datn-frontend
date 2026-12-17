"use client";

import { ModalOverlay } from "@/components/ui/ModalOverlay";
import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import {
  Package,
  Search,
  RefreshCw,
  MapPin,
  X,
  PlusSquare,
  MinusSquare,
} from "lucide-react";
import FormFieldError from "@/components/admin/FormFieldError";
import {
  inventoryAdjustSchema,
  mapMerchantApiErrors,
  nullableNumberInput,
  pickFieldPaths,
  type InventoryAdjustFormInput,
  type InventoryAdjustFormOutput,
} from "@/lib/merchant-form-schema";
import api from "@/lib/api";
import { useAdminListQuery } from "@/lib/queries";
import { unwrapEntity, unwrapMeta } from "@/lib/apiEnvelope";
import { updateAdminRow, useAdminListMutation, useOptimisticAdminRows } from "@/lib/admin-list-mutations";
import { toast } from "sonner";

interface InventoryLevel {
  id: number;
  location_id: number;
  variant_id: number;
  on_hand: number;
  committed: number;
  available: number;
  incoming: number;
  location?: { id: number; name: string } | null;
  variant?: { id: number; sku: string; product_id: number } | null;
}

interface Location {
  id: number;
  name: string;
}

export default function AdminInventoryPage() {
  const [selectedLocation, setSelectedLocation] = useState<string>("all");
  const [search, setSearch] = useState("");

  const [adjustModal, setAdjustModal] = useState<InventoryLevel | null>(null);
  const [isAdjusting, setIsAdjusting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    setFocus,
    setValue,
    control,
    formState: { errors },
  } = useForm<InventoryAdjustFormInput, unknown, InventoryAdjustFormOutput>({
    resolver: zodResolver(inventoryAdjustSchema),
    defaultValues: { type: "add", qty: null },
    mode: "onTouched",
  });
  const adjustType = useWatch({ control, name: "type" });

  const params: Record<string, string> = {};
  if (selectedLocation !== "all") params.location_id = selectedLocation;
  if (search) params.search = search;

  const inventoryQuery = useAdminListQuery("inventory/levels", params);
  const mutateLevel = useAdminListMutation<InventoryLevel>("inventory/levels", true);
  const { rows: levels, isPending } = useOptimisticAdminRows<InventoryLevel>("inventory/levels", inventoryQuery.data, params);
  // Backend không trả kèm danh sách location trong /admin/inventory/levels;
  // vẫn giữ đọc meta để không vỡ nếu sau này được bổ sung.
  const locations: Location[] = (unwrapMeta(inventoryQuery.data).locations as Location[]) ?? [];
  const loading = inventoryQuery.isLoading;

  useEffect(() => {
    if (inventoryQuery.isError) {
      toast.error(
        (inventoryQuery.error as { response?: { data?: { message?: string } } })
          .response?.data?.message || "Lỗi tải dữ liệu tồn kho",
      );
    }
  }, [inventoryQuery.isError, inventoryQuery.error]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void inventoryQuery.refetch();
  };

  const onSubmitAdjust = async (values: InventoryAdjustFormOutput) => {
    if (!adjustModal || isAdjusting) return;

    const level = adjustModal;
    const quantity = values.type === "add" ? values.qty : -values.qty;
    const onHand = level.on_hand + quantity;
    const preview = updateAdminRow(level.id, (row: InventoryLevel) => ({
      ...row,
      on_hand: onHand,
      available: onHand - row.committed,
    }));
    setIsAdjusting(true);
    setAdjustModal(null);
    try {
      await mutateLevel(level.id, preview, () => api.post("/admin/inventory/adjust", {
        location_id: level.location_id,
        variant_id: level.variant_id,
        qty: quantity,
        type: "on_hand",
        reason: "manual_adjustment",
      }), (response) => {
        const saved = unwrapEntity<Partial<InventoryLevel>>(response.data);
        return saved ? updateAdminRow(level.id, (row: InventoryLevel) => ({ ...row, ...saved })) : undefined;
      });
      toast.success("Điều chỉnh tồn kho thành công!");
      reset({ type: "add", qty: null });
    } catch (error: unknown) {
      setAdjustModal(level);
      const data = (error as {
        response?: { data?: { message?: string; errors?: Record<string, string[] | string> } };
      }).response?.data;
      const mapped = mapMerchantApiErrors(
        data?.errors,
        pickFieldPaths(["qty", "type"]),
      );
      for (const field of mapped.fields) {
        setError(field.path as keyof InventoryAdjustFormInput, {
          type: "server",
          message: field.message,
        });
      }
      if (mapped.fields.length > 0) {
        setFocus(mapped.fields[0].path as keyof InventoryAdjustFormInput);
      }
      toast.error(
        data?.message ||
          (mapped.fields.length > 0
            ? "Vui lòng kiểm tra lại các trường được đánh dấu."
            : "Điều chỉnh tồn kho thất bại"),
      );
    } finally {
      setIsAdjusting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-[var(--app-card-foreground)] flex items-center gap-2.5">
            <Package className="h-7 w-7 text-[var(--app-accent-foreground)]" />
            Tồn Kho Đa Điểm
          </h1>
          <p className="text-sm text-[var(--app-muted-foreground)] mt-1">
            Quản lý số lượng tồn kho theo từng địa điểm, điều chỉnh nhanh chóng.
          </p>
        </div>

        <button
          onClick={() => void inventoryQuery.refetch()}
          className="flex items-center gap-2 px-4 py-2 bg-[var(--app-card)] border border-[var(--app-border)] hover:bg-[var(--app-muted)] rounded-xl text-sm font-semibold text-[var(--app-card-foreground)] transition-colors shadow-sm self-start sm:self-auto"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin text-[var(--app-accent-foreground)]" : ""}`} />
          Làm mới
        </button>
      </div>

      {/* Toolbar */}
      <div className="admin-card p-4 flex flex-col md:flex-row items-center gap-4">
        <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-2 md:pb-0">
          <MapPin className="h-4 w-4 text-[var(--app-muted-foreground)] hidden md:block" />
          <select
            value={selectedLocation}
            onChange={(e) => setSelectedLocation(e.target.value)}
            className="w-full md:w-48 pl-3 pr-8 py-2 bg-[var(--app-muted)] border border-[var(--app-border)] rounded-lg text-sm text-[var(--app-card-foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)] focus:border-[var(--app-focus)]"
          >
            <option value="all">Tất cả chi nhánh</option>
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.name}
              </option>
            ))}
          </select>
        </div>

        <form onSubmit={handleSearchSubmit} className="w-full md:w-96 relative">
          <Search className="h-4 w-4 text-[var(--app-muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Tìm theo mã SKU, tên sản phẩm..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-[var(--app-muted)] border border-[var(--app-border)] rounded-lg text-sm text-[var(--app-card-foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)] focus:border-[var(--app-focus)]"
          />
        </form>
      </div>

      {/* Table */}
      <div className="admin-card overflow-hidden">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <RefreshCw className="h-8 w-8 animate-spin text-[var(--app-accent-foreground)]" />
            <p className="text-sm font-medium text-[var(--app-muted-foreground)]">Đang nạp dữ liệu tồn kho...</p>
          </div>
        ) : levels.length === 0 ? (
          <div className="py-16 text-center text-[var(--app-muted-foreground)] space-y-2">
            <Package className="h-10 w-10 text-[var(--app-muted-foreground)] mx-auto" />
            <p className="text-sm font-semibold text-[var(--app-card-foreground)]">Không tìm thấy dữ liệu</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-[var(--app-muted)] border-b border-[var(--app-border)] text-[var(--app-muted-foreground)] text-xs font-bold uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-6">Sản phẩm / SKU</th>
                  <th className="py-3.5 px-6">Chi nhánh (Location)</th>
                  <th className="py-3.5 px-6 text-right">Available</th>
                  <th className="py-3.5 px-6 text-right">On Hand</th>
                  <th className="py-3.5 px-6 text-right">Committed</th>
                  <th className="py-3.5 px-6 text-right">Incoming</th>
                  <th className="py-3.5 px-6 text-center">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border)]">
                {levels.map((lvl) => (
                  <tr key={lvl.id} aria-busy={isPending(lvl.id)} className="hover:bg-[var(--app-muted)] transition-colors">
                    <td className="py-4 px-6">
                      <div className="font-bold text-[var(--app-card-foreground)]">
                        {lvl.variant?.sku ?? `#${lvl.variant_id}`}
                      </div>
                      <div className="text-xs text-[var(--app-muted-foreground)] mt-0.5 font-mono">
                        variant #{lvl.variant_id}
                      </div>
                    </td>
                    <td className="py-4 px-6 text-[var(--app-card-foreground)] font-medium">
                      {lvl.location?.name ?? `#${lvl.location_id}`}
                    </td>
                    <td className="py-4 px-6 text-right">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-[var(--app-accent)] text-[var(--app-accent-foreground)]">
                        {lvl.available}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right font-semibold text-[var(--app-card-foreground)]">
                      {lvl.on_hand}
                    </td>
                    <td className="py-4 px-6 text-right text-[var(--app-muted-foreground)]">
                      {lvl.committed}
                    </td>
                    <td className="py-4 px-6 text-right text-[var(--app-muted-foreground)]">
                      {lvl.incoming}
                    </td>
                    <td className="py-4 px-6 text-center">
                      <button
                        onClick={() => {
                          reset({ type: "add", qty: null });
                          setAdjustModal(lvl);
                        }}
                        disabled={isAdjusting || isPending(lvl.id)}
                        className="inline-flex items-center px-3 py-1.5 bg-[var(--app-muted)] hover:bg-[var(--app-accent)] hover:text-[var(--app-accent-foreground)] text-[var(--app-card-foreground)] text-xs font-semibold rounded-lg transition-colors"
                      >
                        Điều chỉnh
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Adjust Modal */}
      {adjustModal && (
        <ModalOverlay onClose={() => setAdjustModal(null)} className="bg-[var(--app-overlay)] backdrop-blur-sm">
          <div className="bg-[var(--app-popover)] text-[var(--app-popover-foreground)] rounded-2xl max-w-md w-full p-6 shadow-2xl border border-[var(--app-border)] relative animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => setAdjustModal(null)}
              className="absolute right-4 top-4 p-1.5 text-[var(--app-muted-foreground)] hover:text-[var(--app-muted-foreground)] rounded-lg hover:bg-[var(--app-muted)]"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="text-xl font-bold text-[var(--app-card-foreground)] mb-2">
              Điều chỉnh tồn kho
            </h3>
            <p className="text-sm text-[var(--app-muted-foreground)] mb-6">
              {adjustModal.variant?.sku ?? `variant #${adjustModal.variant_id}`} tại{" "}
              <strong>{adjustModal.location?.name ?? `kho #${adjustModal.location_id}`}</strong>
            </p>

            <form onSubmit={handleSubmit(onSubmitAdjust)} noValidate className="space-y-4">
              <div className="flex gap-2 p-1 bg-[var(--app-muted)] rounded-lg">
                <button
                  type="button"
                  onClick={() => setValue("type", "add")}
                  className={`flex-1 py-2 text-sm font-semibold rounded-md flex items-center justify-center gap-2 transition-colors ${
                    adjustType === "add"
                      ? "bg-[var(--app-card)] text-[var(--app-accent-foreground)] shadow-sm"
                      : "text-[var(--app-muted-foreground)] hover:text-[var(--app-card-foreground)]"
                  }`}
                >
                  <PlusSquare className="h-4 w-4" /> Cộng (+)
                </button>
                <button
                  type="button"
                  onClick={() => setValue("type", "subtract")}
                  className={`flex-1 py-2 text-sm font-semibold rounded-md flex items-center justify-center gap-2 transition-colors ${
                    adjustType === "subtract"
                      ? "bg-[var(--app-card)] text-[var(--app-danger)] shadow-sm"
                      : "text-[var(--app-muted-foreground)] hover:text-[var(--app-card-foreground)]"
                  }`}
                >
                  <MinusSquare className="h-4 w-4" /> Trừ (-)
                </button>
              </div>

              <div>
                <label htmlFor="inventory-adjust-qty" className="block text-xs font-bold uppercase tracking-wider text-[var(--app-muted-foreground)] mb-2">
                  Số lượng
                </label>
                <input
                  id="inventory-adjust-qty"
                  type="number"
                  min="1"
                  required
                  aria-invalid={errors.qty ? true : undefined}
                  aria-describedby={errors.qty ? "inventory-adjust-qty-error" : undefined}
                  {...register("qty", { setValueAs: nullableNumberInput })}
                  placeholder="Nhập số lượng..."
                  className="w-full px-4 py-2.5 bg-[var(--app-muted)] border border-[var(--app-border)] rounded-lg text-[var(--app-card-foreground)] font-medium focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)] focus:border-[var(--app-focus)]"
                />
                <FormFieldError id="inventory-adjust-qty-error" message={errors.qty?.message} className="mt-1 text-xs text-[var(--app-danger)]" />
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setAdjustModal(null)}
                  className="flex-1 px-4 py-2.5 bg-[var(--app-muted)] hover:bg-[var(--app-border)] text-[var(--app-card-foreground)] rounded-lg text-sm font-semibold transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isAdjusting}
                  className="flex-1 px-4 py-2.5 bg-[var(--app-primary)] hover:bg-[var(--app-primary-hover)] text-[var(--app-primary-foreground)] rounded-lg text-sm font-semibold shadow-sm transition-colors flex items-center justify-center disabled:opacity-70"
                >
                  {isAdjusting ? "Đang xử lý..." : "Xác nhận"}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
}
