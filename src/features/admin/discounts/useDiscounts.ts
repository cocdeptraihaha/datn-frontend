"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import api from "@/lib/api";
import { useAdminListQuery } from "@/features/admin/queries";
import { unwrapEntity } from "@/lib/apiEnvelope";
import {
  insertAdminRow,
  removeAdminRow,
  temporaryAdminId,
  updateAdminRow,
  useAdminListMutation,
  useOptimisticAdminRows,
} from "@/lib/admin-list-mutations";
import {
  discountFormSchema,
  mapMerchantApiErrors,
  type DiscountFormInput,
  type DiscountFormOutput,
} from "@/lib/merchant-form-schema";
import {
  DISCOUNT_API_FIELD_MAP,
  createEmptyDiscountForm,
  withStatus,
  type Discount,
} from "./types";

export default function useDiscounts() {
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [invalidDates, setInvalidDates] = useState({ startDate: false, endDate: false });
  const [initialForm] = useState(() => createEmptyDiscountForm());

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<DiscountFormInput, unknown, DiscountFormOutput>({
    resolver: zodResolver(discountFormSchema),
    defaultValues: initialForm,
    mode: "onTouched",
  });

  const discountsQuery = useAdminListQuery("discounts");
  const mutateDiscount = useAdminListMutation<Omit<Discount, "status">>(
    "discounts",
  );
  const { rows, isPending } = useOptimisticAdminRows<
    Omit<Discount, "status">
  >("discounts", discountsQuery.data);
  const discounts = rows.map(withStatus);
  const loading = discountsQuery.isLoading;

  const filteredDiscounts = discounts.filter((d) =>
    d.code.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const setCheckoutVisibility = async (id: number, visible: boolean) => {
    try {
      await mutateDiscount(
        id,
        updateAdminRow(id, (row) => ({ ...row, show_at_checkout: visible })),
        () => api.put(`/admin/discounts/${id}`, { show_at_checkout: visible }),
      );
      toast.success(visible ? "Đã cho phép gợi ý mã tại thanh toán" : "Đã ẩn mã khỏi gợi ý");
    } catch {
      toast.error("Không thể cập nhật hiển thị mã");
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Bạn có chắc chắn muốn xóa mã giảm giá này?")) return;

    try {
      await mutateDiscount(id, removeAdminRow(id), () =>
        api.delete(`/admin/discounts/${id}`),
      );
      toast.success("Xóa mã giảm giá thành công");
    } catch {
      toast.error("Không thể xóa mã giảm giá");
    }
  };

  const onCreate = async (values: DiscountFormOutput) => {
    if (saving || invalidDates.startDate || invalidDates.endDate) return;

    const id = temporaryAdminId();
    const payload = {
      code: values.code.toUpperCase(),
      type: values.type,
      value: values.value,
      min_requirement: values.minOrderValue ?? null,
      usage_limit: values.usageLimit ?? null,
      usage_limit_per_customer: values.usageLimitPerCustomer ?? null,
      start_date: values.startDate || null,
      end_date: values.endDate || null,
    };

    setSaving(true);
    setIsCreateModalOpen(false);

    try {
      await mutateDiscount(
        id,
        insertAdminRow<Omit<Discount, "status">>({ id, ...payload }),
        () => api.post("/admin/discounts", payload),
        (response) => {
          const saved = unwrapEntity<Omit<Discount, "status">>(
            response.data,
          );
          return saved ? insertAdminRow(saved) : undefined;
        },
      );
      toast.success("Tạo mã giảm giá thành công");
      reset(createEmptyDiscountForm());
      setInvalidDates({ startDate: false, endDate: false });
    } catch (error: unknown) {
      setIsCreateModalOpen(true);

      const data = (
        error as {
          response?: {
            data?: {
              message?: string;
              errors?: Record<string, string[]>;
            };
          };
        }
      ).response?.data;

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

  return {
    saving,
    searchQuery,
    setSearchQuery,
    isCreateModalOpen,
    setIsCreateModalOpen,
    register,
    control,
    errors,
    onDateInvalidChange: (field: "startDate" | "endDate", invalid: boolean) => {
      setInvalidDates((prev) =>
        prev[field] === invalid ? prev : { ...prev, [field]: invalid },
      );
    },
    onSubmit: handleSubmit(onCreate),
    loading,
    isPending,
    discounts,
    filteredDiscounts,
    handleDelete,
    setCheckoutVisibility,
  };
}
