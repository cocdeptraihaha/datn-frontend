"use client";

import { useId } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RotateCcw, ShieldCheck, ShoppingBag, ShoppingCart, Truck } from "lucide-react";
import { toast } from "sonner";
import {
  useAddCartItemMutation,
  useBuyNowCheckout,
} from "@/lib/queries";
import { useProductLayoutContext, variantStockQuantity } from "@/page-builder/product/product-context";
import { useStorefrontSuspension } from "@/components/storefront/useStorefrontSuspension";
import { blockStyleClassName } from "@/page-builder/components/block-style";
import type { ProductPurchaseProps } from "@/page-builder/types";

export default function ProductPurchase({
  ctaLabel = "Thêm vào giỏ",
  buyNowLabel = "Mua ngay",
  note = "",
  showQuantity = true,
  showAddToCart = true,
  showBuyNow = true,
  stickyMobile = false,
  spacing,
  alignment,
  size,
  color,
  visibility,
}: ProductPurchaseProps) {
  const router = useRouter();
  const quantityId = useId();
  const {
    product,
    loading,
    error,
    selectedVariant,
    quantity,
    setQuantity,
    isAdminPreview,
  } = useProductLayoutContext();
  const addToCartMutation = useAddCartItemMutation();
  const startBuyNow = useBuyNowCheckout();
  const { suspended, openForSales } = useStorefrontSuspension(!isAdminPreview);
  const cartBlocked = suspended || !openForSales;
  const addingToCart = addToCartMutation.isPending;
  const blockClass = blockStyleClassName({ spacing, alignment, size, color, visibility });

  if (loading) {
    return (
      <div className={`space-y-3 ${blockClass}`.trim()}>
        <div className="h-10 w-32 animate-pulse rounded-xl bg-tenant-background" />
        <div className="h-12 w-full animate-pulse rounded-2xl bg-tenant-background" />
      </div>
    );
  }

  if (error || !product) {
    return (
      <p className={`text-sm sf-muted ${blockClass}`.trim()}>
        {error ? "Không tải được thông tin mua hàng." : isAdminPreview ? "Chọn sản phẩm xem trước để hiển thị nút mua hàng." : "Chưa có sản phẩm."}
      </p>
    );
  }

  const stock = selectedVariant ? variantStockQuantity(selectedVariant) : 0;
  const inStock = Boolean(selectedVariant) && stock > 0;
  const disabled = isAdminPreview || cartBlocked || !inStock || addingToCart;

  const handleAddToCart = (buyNow = false) => {
    if (isAdminPreview) {
      return;
    }
    if (cartBlocked) {
      toast.error("Cửa hàng đang tạm dừng nhận đơn.");
      return;
    }
    if (!selectedVariant) {
      toast.error("Vui lòng chọn biến thể sản phẩm.");
      return;
    }
    if (stock < quantity) {
      toast.error(`Số lượng trong kho không đủ (chỉ còn ${stock} sản phẩm).`);
      return;
    }

    const variantSnapshot = {
      sku: selectedVariant.sku,
      price: selectedVariant.price,
      stock_quantity: stock,
      options_summary: selectedVariant.options_summary ?? null,
      product: {
        id: product.id,
        name: product.name,
        slug: product.slug,
        thumbnail: product.thumbnail?.media?.url
          ? { media: { url: product.thumbnail.media.url } }
          : null,
      },
    };
    const payload = {
      variant_id: selectedVariant.id,
      quantity,
      variant: variantSnapshot,
    };
    const onError = (err: unknown) => {
      const message = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      toast.error(message || "Không thể thêm vào giỏ hàng.");
    };

    if (buyNow) {
      const cartSession = startBuyNow(
        { variant_id: selectedVariant.id, quantity, variant: variantSnapshot },
        { onError },
      );
      router.push(`/checkout?buy_session=${encodeURIComponent(cartSession)}`);
      return;
    }

    void addToCartMutation
      .mutateAsync(payload)
      .then(() => toast.success("Đã thêm sản phẩm vào giỏ hàng."))
      .catch(onError);
  };

  return (
    <div
      className={`space-y-4 ${
        stickyMobile
          ? "sticky bottom-0 z-20 border-t border-tenant-foreground/10 bg-tenant-surface/95 p-4 shadow-lg backdrop-blur sm:static sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none"
          : ""
      } ${blockClass}`.trim()}
    >
      {showQuantity ? (
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-wider sf-muted" htmlFor={quantityId}>
            Số lượng
          </label>
          <div className="flex w-32 max-w-full overflow-hidden rounded-xl border border-tenant-foreground/10">
            <button
              type="button"
              onClick={() => setQuantity(Math.max(1, quantity - 1))}
              disabled={quantity <= 1}
              aria-label="Giảm số lượng"
              className="flex h-10 w-10 items-center justify-center sf-muted hover:bg-tenant-background disabled:opacity-40"
            >
              -
            </button>
            <input
              id={quantityId}
              type="number"
              min={1}
              max={stock > 0 ? stock : undefined}
              value={quantity}
              onChange={(event) => setQuantity(Number(event.target.value))}
              className="min-w-0 flex-1 bg-transparent text-center text-sm font-bold text-tenant-foreground outline-none"
            />
            <button
              type="button"
              onClick={() => setQuantity(quantity + 1)}
              disabled={!selectedVariant || quantity >= stock}
              aria-label="Tăng số lượng"
              className="flex h-10 w-10 items-center justify-center sf-muted hover:bg-tenant-background disabled:opacity-40"
            >
              +
            </button>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {showAddToCart ? (
          <button
            type="button"
            onClick={() => handleAddToCart(false)}
            disabled={disabled}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-tenant-primary/10 px-6 py-4 font-bold text-tenant-foreground transition-colors hover:bg-tenant-primary/20 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {addingToCart ? <Loader2 className="h-5 w-5 animate-spin" /> : <ShoppingCart className="h-5 w-5" />}
            {addingToCart ? "Đang thêm..." : ctaLabel}
          </button>
        ) : null}

        {showBuyNow ? (
          <button
            type="button"
            onClick={() => handleAddToCart(true)}
            disabled={disabled}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-tenant-primary px-6 py-4 font-bold text-tenant-primary-foreground shadow-lg shadow-tenant-primary/25 transition-colors hover:bg-tenant-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {addingToCart ? <Loader2 className="h-5 w-5 animate-spin" /> : <ShoppingBag className="h-5 w-5" />}
            {addingToCart ? "Đang xử lý..." : buyNowLabel}
          </button>
        ) : null}
      </div>

      {note?.trim() ? <p className="text-xs sf-muted">{note}</p> : null}

      {isAdminPreview ? (
        <p className="text-xs sf-muted">Chế độ xem trước: nút mua hàng hoạt động trên storefront.</p>
      ) : null}

      <div className="grid grid-cols-3 gap-2 border-t border-tenant-foreground/10 pt-4 text-center text-[11px] sf-muted">
        <div className="flex flex-col items-center gap-1">
          <Truck className="h-4 w-4 sf-muted" />
          <span>Giao toàn quốc</span>
        </div>
        <div className="flex flex-col items-center gap-1">
          <RotateCcw className="h-4 w-4 sf-muted" />
          <span>Đổi trả 7 ngày</span>
        </div>
        <div className="flex flex-col items-center gap-1">
          <ShieldCheck className="h-4 w-4 sf-muted" />
          <span>Chính hãng 100%</span>
        </div>
      </div>
    </div>
  );
}
