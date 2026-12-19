"use client";

import { Banknote, Landmark } from "lucide-react";

type PaymentMethodSectionProps = {
  paymentMethod: string;
  onSelect: (method: string) => void;
  sepayAvailable: boolean;
};

export default function PaymentMethodSection({
  paymentMethod,
  onSelect,
  sepayAvailable,
}: PaymentMethodSectionProps) {
  return (
    <div className="bg-tenant-surface rounded-3xl border border-tenant-foreground/10 shadow-sm p-6 sm:p-8 max-sm:p-4 space-y-4 max-sm:space-y-5">
      <h2 className="text-lg font-bold text-tenant-foreground">
        2. Phương thức thanh toán
      </h2>

      <div className="space-y-3">
        <label
          onClick={() => onSelect("cod")}
          className={`flex items-center justify-between gap-3 p-4 max-sm:min-h-12 rounded-2xl border cursor-pointer transition-all ${
            paymentMethod === "cod"
              ? "border-tenant-primary bg-tenant-background ring-2 ring-tenant-primary/30"
              : "border-tenant-foreground/10 hover:border-tenant-foreground/25"
          }`}
        >
          <div className="flex min-w-0 items-center gap-3">
            <Banknote className="w-5 h-5 shrink-0 text-tenant-foreground" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-tenant-foreground max-sm:text-base">
                Thanh toán khi nhận hàng (COD)
              </p>
              <p className="text-xs sf-muted max-sm:text-sm">
                Khách trả tiền mặt cho shipper khi nhận hàng
              </p>
            </div>
          </div>
          <input
            type="radio"
            name="payment"
            checked={paymentMethod === "cod"}
            onChange={() => onSelect("cod")}
            className="shrink-0 accent-tenant-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
          />
        </label>

        {sepayAvailable && (
          <label
            onClick={() => onSelect("banking")}
            className={`flex items-center justify-between gap-3 p-4 max-sm:min-h-12 rounded-2xl border cursor-pointer transition-all ${
              paymentMethod === "banking"
                ? "border-tenant-primary bg-tenant-background ring-2 ring-tenant-primary/30"
                : "border-tenant-foreground/10 hover:border-tenant-foreground/25"
            }`}
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="w-8 h-8 shrink-0 rounded-lg bg-tenant-primary text-tenant-primary-foreground flex items-center justify-center">
                <Landmark className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-tenant-foreground max-sm:text-base">
                  Chuyển khoản ngân hàng (SePay)
                </p>
                <p className="text-xs sf-muted max-sm:text-sm">
                  Quét mã VietQR hoặc chuyển khoản đúng nội dung
                </p>
              </div>
            </div>
            <input
              type="radio"
              name="payment"
              checked={paymentMethod === "banking"}
              onChange={() => onSelect("banking")}
              className="shrink-0 accent-tenant-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
            />
          </label>
        )}
      </div>
    </div>
  );
}
