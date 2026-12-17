"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Plus, Search, Loader2, Trash2, TicketPercent } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import api from "@/lib/api";
import { useAdminListQuery } from "@/lib/queries";
import { unwrapEntity } from "@/lib/apiEnvelope";
import { insertAdminRow, removeAdminRow, temporaryAdminId, useAdminListMutation, useOptimisticAdminRows } from "@/lib/admin-list-mutations";
import FormFieldError from "@/components/admin/FormFieldError";
import {
  discountFormSchema,
  mapMerchantApiErrors,
  nullableNumberInput,
  type DiscountFormInput,
  type DiscountFormOutput,
} from "@/lib/merchant-form-schema";

const DISCOUNT_API_FIELD_MAP: Record<string, keyof DiscountFormInput> = {
  code: "code",
  type: "type",
  value: "value",
  min_requirement: "minOrderValue",
  usage_limit: "usageLimit",
  start_date: "startDate",
  end_date: "endDate",
};

type DiscountStatus = "active" | "expired" | "scheduled";

interface Discount {
  id: number;
  code: string;
  type: "percentage" | "fixed";
  value: string | number;
  min_requirement: string | number | null;
  usage_limit: number | null;
  start_date: string | null;
  end_date: string | null;
  status: DiscountStatus;
}

const emptyForm: DiscountFormInput = {
  code: "",
  type: "percentage",
  value: null,
  minOrderValue: null,
  usageLimit: null,
  startDate: "",
  endDate: "",
};

const withStatus = (discount: Omit<Discount, "status">): Discount => {
  const now = Date.now();
  let status: DiscountStatus = "active";
  if (discount.end_date && new Date(discount.end_date).getTime() < now) {
    status = "expired";
  } else if (
    discount.start_date &&
    new Date(discount.start_date).getTime() > now
  ) {
    status = "scheduled";
  }
  return { ...discount, status };
};

export default function DiscountsPage() {
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<DiscountFormInput, unknown, DiscountFormOutput>({
    resolver: zodResolver(discountFormSchema),
    defaultValues: emptyForm,
    mode: "onTouched",
  });

  const discountsQuery = useAdminListQuery("discounts");
  const mutateDiscount = useAdminListMutation<Omit<Discount, "status">>("discounts");
  const { rows, isPending } = useOptimisticAdminRows<Omit<Discount, "status">>("discounts", discountsQuery.data);
  const discounts = rows.map(withStatus);
  const loading = discountsQuery.isLoading;

  const filteredDiscounts = discounts.filter((d) =>
    d.code.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("vi-VN", {
      style: "currency",
      currency: "VND",
    }).format(value);
  };

  const formatDate = (value: string | null) => {
    if (!value) return "Không giới hạn";
    return new Date(value).toLocaleDateString("vi-VN");
  };

  const getDiscountValueDisplay = (type: string, value: string | number) => {
    if (type === "percentage") return `${Number(value)}%`;
    return formatCurrency(Number(value));
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case "percentage":
        return "Phần trăm (%)";
      case "fixed":
        return "Giảm tiền mặt (VND)";
      default:
        return type;
    }
  };

  const getStatusBadge = (status: DiscountStatus) => {
    switch (status) {
      case "active":
        return <Badge variant="success">Đang hoạt động</Badge>;
      case "expired":
        return <Badge variant="destructive">Đã hết hạn</Badge>;
      case "scheduled":
        return <Badge variant="secondary">Sắp diễn ra</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Bạn có chắc chắn muốn xóa mã giảm giá này?")) return;

    try {
      await mutateDiscount(id, removeAdminRow(id), () => api.delete(`/admin/discounts/${id}`));
      toast.success("Xóa mã giảm giá thành công");
    } catch {
      toast.error("Không thể xóa mã giảm giá");
    }
  };

  const onCreate = async (values: DiscountFormOutput) => {
    if (saving) return;

    const id = temporaryAdminId();
    const payload = {
      code: values.code.toUpperCase(),
      type: values.type,
      value: values.value,
      min_requirement: values.minOrderValue ?? null,
      usage_limit: values.usageLimit ?? null,
      start_date: values.startDate || null,
      end_date: values.endDate || null,
    };

    setSaving(true);
    setIsCreateModalOpen(false);

    try {
      await mutateDiscount(id, insertAdminRow<Omit<Discount, "status">>({ id, ...payload }), () => api.post("/admin/discounts", payload), (response) => {
        const saved = unwrapEntity<Omit<Discount, "status">>(response.data);
        return saved ? insertAdminRow(saved) : undefined;
      });
      toast.success("Tạo mã giảm giá thành công");
      reset(emptyForm);
    } catch (error: unknown) {
      // Keep the dialog open with the entered values so the merchant can fix
      // just the rejected field instead of re-typing the whole form.
      setIsCreateModalOpen(true);

      const data = (error as {
        response?: { data?: { message?: string; errors?: Record<string, string[]> } };
      }).response?.data;

      const mapped = mapMerchantApiErrors(
        data?.errors,
        (path) => DISCOUNT_API_FIELD_MAP[path] ?? null,
      );
      for (const field of mapped.fields) {
        setError(field.path as keyof DiscountFormInput, {
          type: "server",
          message: field.message,
        });
      }

      toast.error(
        data?.message ||
          (mapped.fields.length > 0
            ? "Vui lòng kiểm tra lại các trường được đánh dấu."
            : "Không thể tạo mã giảm giá"),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight">Mã Giảm Giá</h1>
          <p className="text-muted-foreground mt-1">
            Quản lý các chương trình khuyến mãi và mã giảm giá cho khách hàng
          </p>
        </div>

        <Dialog open={isCreateModalOpen} onOpenChange={(open) => { if (!saving) setIsCreateModalOpen(open); }}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" /> Tạo mã giảm giá
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[600px]">
            <form onSubmit={handleSubmit(onCreate)} noValidate>
              <DialogHeader>
                <DialogTitle>Tạo mã giảm giá mới</DialogTitle>
                <DialogDescription>
                  Thiết lập mã khuyến mãi mới để áp dụng cho đơn hàng.
                </DialogDescription>
              </DialogHeader>

              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label htmlFor="discount-code" className="text-sm font-medium">Mã code</label>
                    <Input
                      id="discount-code"
                      placeholder="VD: SUMMER2024"
                      aria-invalid={errors.code ? true : undefined}
                      aria-describedby={errors.code ? "discount-code-error" : undefined}
                      {...register("code")}
                    />
                    <FormFieldError id="discount-code-error" message={errors.code?.message} />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="discount-type" className="text-sm font-medium">Loại giảm giá</label>
                    <select
                      id="discount-type"
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2"
                      {...register("type")}
                    >
                      <option value="percentage">Phần trăm (%)</option>
                      <option value="fixed">Tiền mặt (VND)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label htmlFor="discount-value" className="text-sm font-medium">Mức giảm</label>
                    <Input
                      id="discount-value"
                      type="number"
                      step="0.01"
                      placeholder="VD: 10 hoặc 50000"
                      aria-invalid={errors.value ? true : undefined}
                      aria-describedby={errors.value ? "discount-value-error" : undefined}
                      {...register("value", { setValueAs: nullableNumberInput })}
                    />
                    <FormFieldError id="discount-value-error" message={errors.value?.message} />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="discount-min-order" className="text-sm font-medium">
                      Đơn hàng tối thiểu (VND)
                    </label>
                    <Input
                      id="discount-min-order"
                      type="number"
                      step="0.01"
                      placeholder="VD: 200000"
                      aria-invalid={errors.minOrderValue ? true : undefined}
                      aria-describedby={errors.minOrderValue ? "discount-min-order-error" : undefined}
                      {...register("minOrderValue", { setValueAs: nullableNumberInput })}
                    />
                    <FormFieldError id="discount-min-order-error" message={errors.minOrderValue?.message} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label htmlFor="discount-start-date" className="text-sm font-medium">Ngày bắt đầu</label>
                    <Input
                      id="discount-start-date"
                      type="date"
                      aria-invalid={errors.startDate ? true : undefined}
                      aria-describedby={errors.startDate ? "discount-start-date-error" : undefined}
                      {...register("startDate")}
                    />
                    <FormFieldError id="discount-start-date-error" message={errors.startDate?.message} />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="discount-end-date" className="text-sm font-medium">Ngày kết thúc</label>
                    <Input
                      id="discount-end-date"
                      type="date"
                      aria-invalid={errors.endDate ? true : undefined}
                      aria-describedby={errors.endDate ? "discount-end-date-error" : undefined}
                      {...register("endDate")}
                    />
                    <FormFieldError id="discount-end-date-error" message={errors.endDate?.message} />
                  </div>
                </div>

                <div className="space-y-2">
                  <label htmlFor="discount-usage-limit" className="text-sm font-medium">
                    Giới hạn số lần sử dụng (để trống nếu không giới hạn)
                  </label>
                  <Input
                    id="discount-usage-limit"
                    type="number"
                    step="1"
                    placeholder="VD: 100"
                    aria-invalid={errors.usageLimit ? true : undefined}
                    aria-describedby={errors.usageLimit ? "discount-usage-limit-error" : undefined}
                    {...register("usageLimit", { setValueAs: nullableNumberInput })}
                  />
                  <FormFieldError id="discount-usage-limit-error" message={errors.usageLimit?.message} />
                </div>
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsCreateModalOpen(false)}
                >
                  Hủy
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Đang lưu..." : "Lưu mã giảm giá"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex items-center space-x-2 bg-background p-1 rounded-md">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Tìm kiếm mã code..."
            className="pl-8"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="border rounded-lg bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Mã</TableHead>
              <TableHead>Loại</TableHead>
              <TableHead>Mức giảm</TableHead>
              <TableHead>Điều kiện (Min Order)</TableHead>
              <TableHead>Giới hạn sử dụng</TableHead>
              <TableHead>Thời hạn</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead className="text-right">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && discounts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground mx-auto" />
                </TableCell>
              </TableRow>
            ) : filteredDiscounts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-12">
                  <TicketPercent className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
                  <p className="font-medium text-muted-foreground">
                    Không có dữ liệu
                  </p>
                </TableCell>
              </TableRow>
            ) : (
              filteredDiscounts.map((discount) => (
                <TableRow key={discount.id}>
                  <TableCell className="font-medium">
                    {discount.code}
                  </TableCell>
                  <TableCell>{getTypeLabel(discount.type)}</TableCell>
                  <TableCell className="font-semibold text-[var(--app-accent-foreground)]">
                    {getDiscountValueDisplay(discount.type, discount.value)}
                  </TableCell>
                  <TableCell>
                    {Number(discount.min_requirement) > 0
                      ? `Từ ${formatCurrency(Number(discount.min_requirement))}`
                      : "Không có"}
                  </TableCell>
                  <TableCell>
                    {discount.usage_limit ? discount.usage_limit : "Không giới hạn"}
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">
                      <div>{formatDate(discount.start_date)}</div>
                      <div className="text-muted-foreground">
                        {formatDate(discount.end_date)}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>{getStatusBadge(discount.status)}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      title="Xóa"
                      className="text-destructive hover:text-destructive hover:bg-destructive/10"
                      onClick={() => handleDelete(discount.id)}
                      disabled={isPending(discount.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
