"use client";

import { UploadCloud, X } from "lucide-react";
import type {
  OrderReturnState,
  ReturnableItem,
} from "./useOrderReturnEvidence";

export default function OrderReturnPanel({
  items,
  returnState,
  disabled,
}: {
  items: ReturnableItem[];
  returnState: OrderReturnState;
  disabled: boolean;
}) {
  const {
    rmaFiles,
    rmaInputRef,
    handleRmaFiles,
    removeRmaFile,
    quantities,
    setQuantity,
    reason,
    updateReason,
    formError,
    validationMessage,
    submitReturn,
  } = returnState;

  return (
    <div className="bg-[var(--app-card)] shadow rounded-lg border border-[var(--app-border)] p-6 space-y-4">
      <div>
        <h2 className="text-lg font-medium text-[var(--app-card-foreground)]">
          Trả hàng về kho
        </h2>
        <p className="text-sm text-[var(--app-muted-foreground)] mt-1">
          Chọn số lượng trả cho từng sản phẩm. Số lượng mặc định là 0.
        </p>
      </div>

      <div className="space-y-3">
        {items.map((item) => {
          const remaining = Math.max(0, Number(item.returnable_quantity ?? 0));
          const sold = Number(item.quantity ?? 0);
          const name = String(item.product_name || `#${item.id}`);
          const label = item.sku ? `${name} (${item.sku})` : name;
          return (
            <div
              key={item.id}
              className="rounded-md border border-[var(--app-border)] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <div className="text-sm font-medium text-[var(--app-card-foreground)]">
                  {name}
                </div>
                {item.variant_title ? (
                  <div className="text-sm text-[var(--app-muted-foreground)]">
                    {String(item.variant_title)}
                  </div>
                ) : null}
                {item.sku ? (
                  <div className="text-xs font-mono text-[var(--app-muted-foreground)]">
                    SKU: {String(item.sku)}
                  </div>
                ) : null}
                <div className="text-xs text-[var(--app-muted-foreground)] mt-1">
                  Đã bán: {sold} · Có thể trả: {remaining}
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm text-[var(--app-card-foreground)]">
                <span>Số lượng trả</span>
                <input
                  type="number"
                  min={0}
                  max={remaining}
                  step={1}
                  value={quantities[item.id] ?? "0"}
                  disabled={disabled || remaining <= 0}
                  onChange={(e) => setQuantity(item.id, e.target.value)}
                  aria-label={`Số lượng trả ${label}`}
                  className="w-20 rounded-md border border-[var(--app-input)] bg-[var(--app-card)] px-2 py-1 text-right text-sm text-[var(--app-card-foreground)]"
                />
              </label>
            </div>
          );
        })}
      </div>

      <div>
        <label
          htmlFor="return-reason"
          className="block text-sm font-medium text-[var(--app-card-foreground)] mb-1"
        >
          Lý do trả hàng
        </label>
        <textarea
          id="return-reason"
          value={reason}
          disabled={disabled}
          onChange={(e) => updateReason(e.target.value)}
          rows={2}
          placeholder="Nhập lý do khách trả hàng"
          className="w-full rounded-md border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm text-[var(--app-card-foreground)]"
        />
      </div>

      <div>
        <button
          type="button"
          disabled={disabled}
          onClick={() => rmaInputRef.current?.click()}
          className="px-4 py-2 bg-[var(--app-card)] border border-[var(--app-info-border)] text-[var(--app-info)] rounded-md text-sm font-medium hover:bg-[var(--app-info-bg)] transition-colors inline-flex items-center gap-1.5"
        >
          <UploadCloud className="w-4 h-4" />
          Ảnh minh chứng ({rmaFiles.length})
        </button>
        <input
          ref={rmaInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          disabled={disabled}
          onChange={handleRmaFiles}
          className="hidden"
        />
        {rmaFiles.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {rmaFiles.map((image, index) => (
              <div
                key={image.preview}
                className="relative h-16 w-16 overflow-hidden rounded-lg border border-[var(--app-border)] bg-[var(--app-muted)]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={image.preview}
                  alt={`Ảnh minh chứng ${index + 1}`}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => removeRmaFile(index)}
                  className="absolute top-0.5 right-0.5 rounded bg-[var(--app-card)] p-0.5 text-[var(--app-muted-foreground)] hover:text-[var(--app-danger)]"
                  title="Bỏ ảnh"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {formError ? (
        <p role="alert" className="text-sm text-[var(--app-danger)]">
          {formError}
        </p>
      ) : validationMessage ? (
        <p className="text-sm text-[var(--app-muted-foreground)]">
          {validationMessage}
        </p>
      ) : null}

      <div className="flex justify-end">
        <button
          type="button"
          disabled={disabled || Boolean(validationMessage)}
          onClick={submitReturn}
          className="px-4 py-2 bg-[var(--app-primary)] text-[var(--app-primary-foreground)] rounded-md text-sm font-medium hover:bg-[var(--app-primary-hover)] transition-colors disabled:opacity-50"
        >
          Xác nhận trả về kho
        </button>
      </div>
    </div>
  );
}