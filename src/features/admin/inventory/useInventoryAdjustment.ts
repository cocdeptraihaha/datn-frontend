"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import api from "@/lib/api";
import { unwrapEntity } from "@/lib/apiEnvelope";
import { updateAdminRow, useAdminListMutation } from "@/lib/admin-list-mutations";
import { useAdminInvalidate } from "@/lib/admin-queries";
import {
  inventoryAdjustSchema,
  mapMerchantApiErrors,
  pickFieldPaths,
  type InventoryAdjustFormInput,
  type InventoryAdjustFormOutput,
} from "@/lib/merchant-form-schema";
import type { InventoryLevel } from "./types";

export default function useInventoryAdjustment() {
  const invalidate = useAdminInvalidate();
  const mutateLevel = useAdminListMutation<InventoryLevel>(
    "inventory/levels",
    true,
  );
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

  const openAdjust = (level: InventoryLevel) => {
    reset({ type: "add", qty: null });
    setAdjustModal(level);
  };

  const closeAdjust = () => setAdjustModal(null);

  const onSubmitAdjust = async (values: InventoryAdjustFormOutput) => {
    if (!adjustModal || isAdjusting) return;

    const level = adjustModal;
    const quantity = values.type === "add" ? values.qty : -values.qty;
    const onHand = level.on_hand + quantity;

    const available = onHand - level.committed;
    if (available < 0) {
      setError("qty", {
        type: "manual",
        message: `Chỉ có thể giảm tối đa ${Math.max(
          0,
          level.on_hand - level.committed
        )} sản phẩm vì đã có ${level.committed} sản phẩm được giữ cho đơn hàng.`,
      });
      setFocus("qty");
      return;
    }

    const preview = updateAdminRow(level.id, (row: InventoryLevel) => ({
      ...row,
      on_hand: onHand,
      available: onHand - row.committed,
    }));
    setIsAdjusting(true);
    setAdjustModal(null);
    try {
      await mutateLevel(
        level.id,
        preview,
        () =>
          api.post("/admin/inventory/adjust", {
            location_id: level.location_id,
            variant_id: level.variant_id,
            qty: quantity,
            type: "on_hand",
            reason: "manual_adjustment",
          }),
        (response) => {
          const saved = unwrapEntity<Partial<InventoryLevel>>(response.data);
          return saved
            ? updateAdminRow(level.id, (row: InventoryLevel) => ({
                ...row,
                ...saved,
              }))
            : undefined;
        },
      );
      invalidate("inventory/movements");
      toast.success("Điều chỉnh tồn kho thành công!");
      reset({ type: "add", qty: null });
    } catch (error: unknown) {
      setAdjustModal(level);
      const data = (
        error as {
          response?: {
            data?: {
              message?: string;
              errors?: Record<string, string[] | string>;
            };
          };
        }
      ).response?.data;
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

  return {
    adjustModal,
    isAdjusting,
    register,
    errors,
    adjustType,
    setValue,
    openAdjust,
    closeAdjust,
    onSubmitAdjust: handleSubmit(onSubmitAdjust),
  };
}
