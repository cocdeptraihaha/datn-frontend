"use client";

interface ProductQuantitySelectorProps {
  quantity: number;
  maxQuantity: number | null;
  onDecrease: () => void;
  onIncrease: () => void;
}

export default function ProductQuantitySelector({
  quantity,
  maxQuantity,
  onDecrease,
  onIncrease,
}: ProductQuantitySelectorProps) {
  return (
    <div className="space-y-2 pt-2 max-sm:space-y-1.5 max-sm:pt-1">
      <label className="text-xs font-bold uppercase tracking-wider sf-muted max-sm:text-sm">Số lượng:</label>
      <div className="flex items-center w-32 border border-tenant-foreground/10 rounded-xl overflow-hidden max-sm:min-h-12 max-sm:w-36">
        <button
          onClick={onDecrease}
          disabled={quantity <= 1 || maxQuantity === 0}
          aria-label="Giảm số lượng"
          className="w-10 h-10 flex items-center justify-center sf-muted hover:bg-tenant-background disabled:opacity-40 max-sm:h-12 max-sm:w-12 max-sm:shrink-0 max-sm:text-lg"
        >
          -
        </button>
        <span className="flex-1 text-center font-bold text-sm text-tenant-foreground max-sm:inline-flex max-sm:min-h-12 max-sm:min-w-0 max-sm:items-center max-sm:justify-center max-sm:text-base">{quantity}</span>
        <button
          onClick={onIncrease}
          disabled={maxQuantity === null || quantity >= maxQuantity}
          aria-label="Tăng số lượng"
          className="w-10 h-10 flex items-center justify-center sf-muted hover:bg-tenant-background disabled:opacity-40 max-sm:h-12 max-sm:w-12 max-sm:shrink-0 max-sm:text-lg"
        >
          +
        </button>
      </div>
    </div>
  );
}
