"use client";

import { useState } from "react";
import { Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { useAddCartItemMutation } from "@/features/cart/queries";
import { useStorefrontSuspension } from "@/components/storefront/useStorefrontSuspension";
import type { CustomerHistoryOrderItem } from "@/features/customer-orders/queries";

type ApiErrorLike = {
  response?: { data?: { message?: string } };
} | null;

const getErrorMessage = (error: unknown) => {
  const message = (error as ApiErrorLike)?.response?.data?.message;
  return typeof message === "string" && message ? message : null;
};

const itemLabel = (item: CustomerHistoryOrderItem) =>
  item.variant_title
    ? `${item.product_name} (${item.variant_title})`
    : item.product_name;
export default function AccountOrderBuyAgain({
  items,
  className,
}: {
  items: CustomerHistoryOrderItem[];
  className?: string;
}) {
  const addToCart = useAddCartItemMutation();
  const { openForSales, suspended, notice } = useStorefrontSuspension();
  const salesBlocked = !openForSales || suspended;
  const [adding, setAdding] = useState(false);
  const buyable = items.filter((item) => Number(item.quantity) > 0);

  if (buyable.length === 0) return null;

  const handleBuyAgain = async () => {
    if (adding || salesBlocked) return;
    setAdding(true);
    let added = 0;
    const failed: string[] = [];
    for (const item of buyable) {
      const variantId = Number(item.variant_id ?? 0);
      const name = itemLabel(item);
      if (!Number.isFinite(variantId) || variantId <= 0) {
        failed.push(`${name}: biến thể đã ngừng bán`);
        continue;
      }
      try {
        await addToCart.mutateAsync({
          variant_id: variantId,
          quantity: Number(item.quantity),
        });
        added += 1;
      } catch (error: unknown) {
        console.error("buy again add to cart failed", error);
        const message = getErrorMessage(error);
        failed.push(`${name}: ${message ?? "không đủ tồn kho hoặc biến thể đã ngừng bán"}`);
      }
    }
    setAdding(false);
    if (added > 0 && failed.length === 0) {
      toast.success(`Đã thêm ${added} sản phẩm vào giỏ hàng.`);
      return;
    }
    if (added > 0) {
      toast.error(
        `Đã thêm ${added} sản phẩm. Không thể thêm: ${failed.join("; ")}.`,
      );
      return;
    }
    toast.error(
      failed.length > 0
        ? `Không thể mua lại: ${failed.join("; ")}.`
        : "Không thể thêm sản phẩm vào giỏ hàng.",
    );
  };
  return (
    <div className={className ?? "contents"}>
      <button
        type="button"
        onClick={() => void handleBuyAgain()}
        disabled={adding || salesBlocked}
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-tenant-primary px-4 py-2 text-sm font-semibold text-tenant-primary-foreground shadow-sm transition hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-tenant-primary focus:ring-offset-2 focus:ring-offset-tenant-surface disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
      >
        {adding ? (
          <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
        ) : (
          <RotateCcw aria-hidden="true" className="h-4 w-4" />
        )}
        {adding ? "Đang thêm vào giỏ..." : "Mua lại"}
      </button>
      <p className="order-last col-span-full mt-1 text-xs leading-relaxed text-tenant-foreground/70 sm:basis-full">
        {salesBlocked ? (notice?.message || "Cửa hàng tạm ngừng nhận đơn mới.") : "Giá và tồn kho hiện tại được kiểm tra lại khi thêm vào giỏ hàng."}
      </p>
    </div>
  );
}