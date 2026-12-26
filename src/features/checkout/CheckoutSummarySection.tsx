"use client";

import { CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import ProductThumbnail from "@/components/storefront/ProductThumbnail";
import type { CartItemData } from "@/features/storefront/cart/cart-types";
import type { CheckoutQuote } from "@/features/checkout/queries";
import { formatVnd } from "./checkout-helpers";

type CheckoutSummarySectionProps = {
  items: CartItemData[];
  syncing: boolean;
  subtotal: number;
  total: number;
  activeQuote: CheckoutQuote | null;
  activeQuoteError: string | null;
  repriceNotice: string | null;
  formError: string | null;
  salesBlocked: boolean;
  submitting: boolean;
  quotePending: boolean;
  couponCode: string;
  onCouponChange: (value: string) => void;
  onApplyCoupon: () => void;
  onUseRecommendation?: (code: string) => void;
};

export default function CheckoutSummarySection({
  items,
  syncing,
  subtotal,
  total,
  activeQuote,
  activeQuoteError,
  repriceNotice,
  formError,
  salesBlocked,
  submitting,
  quotePending,
  couponCode,
  onCouponChange,
  onApplyCoupon,
  onUseRecommendation,
}: CheckoutSummarySectionProps) {
  const suggestion = activeQuote?.recommended_coupon;
  return (
    <div className="lg:col-span-5 space-y-6">
      <div className="bg-tenant-surface rounded-3xl border border-tenant-foreground/10 shadow-sm p-6 sm:p-8 max-sm:p-4 space-y-6 sticky top-24">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-tenant-foreground">
            Đơn hàng ({items.length} mặt hàng)
          </h2>
          {syncing && (
            <p
              className="flex items-center gap-1.5 text-xs sf-muted max-sm:text-sm"
              role="status"
            >
              <Loader2 className="w-3.5 h-3.5 animate-spin text-tenant-foreground" />
              Đang cập nhật giá từ cửa hàng...
            </p>
          )}
        </div>

        <div className="divide-y divide-tenant-foreground/10 max-h-60 overflow-y-auto pr-1 space-y-3">
          {items.map((item) => (
            <div key={item.id} className="pt-3 flex gap-3 items-center">
              <div className="relative w-12 h-12 shrink-0">
                <ProductThumbnail
                  url={
                    item.variant?.product?.thumbnail?.media?.url ?? null
                  }
                  alt={item.variant?.product?.name || "Product"}
                  fill
                  className="rounded-xl object-cover bg-tenant-background border border-tenant-foreground/10"
                />
              </div>
              <div className="flex-1 min-w-0 text-xs">
                <p className="font-semibold text-tenant-foreground truncate max-sm:text-base">
                  {item.variant?.product?.name}
                </p>
                <p className="sf-muted max-sm:text-sm">
                  SL: {item.quantity} x{" "}
                  {formatVnd(Number(item.variant?.price || 0))}
                </p>
              </div>
              <div className="font-bold text-xs text-tenant-foreground shrink-0 max-sm:text-base">
                {formatVnd(
                  Number(item.variant?.price || 0) * item.quantity,
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-3 text-sm divide-y divide-tenant-foreground/10 pt-4 border-t border-tenant-foreground/10 max-sm:text-base">
          <div className="flex justify-between sf-muted pt-4">
            <span>Tạm tính</span>
            <span className="font-semibold text-tenant-foreground">
              {formatVnd(activeQuote?.subtotal_dong ?? Math.round(subtotal))}
            </span>
          </div>

          {activeQuote && activeQuote.discount_dong > 0 && (
            <div className="flex justify-between sf-muted pt-3">
              <span>
                Giảm giá{" "}
                {activeQuote.discount ? `(${activeQuote.discount.code})` : ""}
              </span>
              <span className="font-semibold text-emerald-600">
                −{formatVnd(activeQuote.discount_dong)}
              </span>
            </div>
          )}

          <div className="flex justify-between sf-muted pt-3">
            <span>Vận chuyển</span>
            <span className="text-emerald-600 font-semibold">
              {activeQuote
                ? activeQuote.shipping_dong === 0
                  ? "Miễn phí"
                  : formatVnd(activeQuote.shipping_dong)
                : "Miễn phí"}
            </span>
          </div>

          <div className="flex justify-between text-base font-bold text-tenant-foreground pt-4 max-sm:flex-wrap max-sm:gap-x-3">
            <span>Tổng thanh toán</span>
            <span className="text-2xl text-tenant-foreground">
              {formatVnd(activeQuote?.grand_total_dong ?? Math.round(total))}
            </span>
          </div>

          {activeQuote && (
            <p
              className="text-[11px] sf-muted pt-1 break-words max-sm:text-xs"
              data-testid="checkout-seller"
            >
              Người bán:{" "}
              <strong className="text-tenant-foreground">
                {activeQuote.seller.name}
              </strong>
              {" · "}Chính sách vận chuyển: {activeQuote.shipping_policy.label}
              {" · "}Thuế:{" "}
              {activeQuote.tax_profile.status === "unconfigured"
                ? "chưa cấu hình"
                : activeQuote.tax_profile.status}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold text-tenant-foreground max-sm:text-sm">
            Mã giảm giá
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              aria-label="Mã giảm giá"
              value={couponCode}
              onChange={(e) => onCouponChange(e.target.value)}
              placeholder="VD: SAVE10"
              className="min-w-0 flex-1 px-3 py-2 max-sm:min-h-12 max-sm:text-base text-sm bg-tenant-background rounded-xl border border-tenant-foreground/10 text-tenant-foreground placeholder:text-tenant-foreground/50 focus:bg-tenant-surface focus:border-tenant-primary outline-none focus:ring-2 focus:ring-tenant-primary/20"
            />
            <button
              type="button"
              onClick={onApplyCoupon}
              disabled={quotePending || syncing || salesBlocked || submitting}
              className="shrink-0 px-4 py-2 max-sm:min-h-12 max-sm:px-5 max-sm:text-sm text-xs font-semibold rounded-xl border border-tenant-foreground/10 text-tenant-foreground hover:bg-tenant-background disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
            >
              Áp dụng
            </button>
          </div>
          {suggestion && onUseRecommendation && !salesBlocked && !syncing && (
            <div
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-tenant-primary/25 bg-tenant-primary/5 px-3 py-2 text-tenant-foreground"
              data-testid="checkout-coupon-suggestion"
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs sf-muted">Mã giảm tốt nhất cho đơn này</p>
                <p className="text-sm break-all">
                  <strong>{suggestion.code}</strong> · Giảm {formatVnd(suggestion.amount_dong)}
                </p>
                {activeQuote?.discount && (
                  <p className="text-xs sf-muted">Thay mã {activeQuote.discount.code} nếu chọn.</p>
                )}
              </div>
              <button
                type="button"
                disabled={quotePending || submitting}
                onClick={() => onUseRecommendation(suggestion.code)}
                className="shrink-0 rounded-lg bg-tenant-primary px-3 py-2 text-sm font-semibold text-tenant-primary-foreground disabled:opacity-50 max-sm:min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2"
              >
                Sử dụng
              </button>
            </div>
          )}
          {activeQuoteError && (
            <p role="alert" className="text-xs text-rose-600 max-sm:text-sm">
              {activeQuoteError}
            </p>
          )}
          {repriceNotice && (
            <p
              role="status"
              className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 max-sm:text-sm"
              data-testid="checkout-reprice"
            >
              {repriceNotice}
            </p>
          )}
        </div>

        {formError ? (
          <p
            role="alert"
            className="text-xs text-rose-600 max-sm:text-sm"
            data-testid="checkout-form-error"
          >
            {formError}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={submitting || syncing || quotePending || !activeQuote}
          className="w-full py-4 max-sm:min-h-14 bg-tenant-primary text-tenant-primary-foreground font-bold rounded-2xl hover:bg-tenant-primary/90 transition-colors shadow-lg flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface"
        >
          {salesBlocked ? (
            "Cửa hàng tạm dừng nhận đơn"
          ) : submitting || syncing || !activeQuote ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <>
              <CheckCircle2 className="w-5 h-5" />
              Hoàn tất đặt hàng
            </>
          )}
        </button>

        {!activeQuote && !activeQuoteError && (
          <p
            role="status"
            className="text-[11px] text-center sf-muted max-sm:text-xs"
          >
            Đang tải giá chính thức từ cửa hàng…
          </p>
        )}

        <p className="text-[11px] text-center sf-muted flex items-center justify-center gap-1 max-sm:text-xs">
          <ShieldCheck className="w-4 h-4 text-emerald-500" />
          Bảo mật thông tin thanh toán 100%
        </p>
      </div>
    </div>
  );
}
