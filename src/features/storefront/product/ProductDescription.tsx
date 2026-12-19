"use client";

import type { ProductDetail } from "./types";

export default function ProductDescription({ product }: { product: ProductDetail }) {
  return (
    <div className="mt-12 pt-10 border-t border-tenant-foreground/10 grid grid-cols-1 md:grid-cols-3 gap-8 max-sm:mt-8 max-sm:pt-6 max-sm:gap-6">
      <div className="md:col-span-2 space-y-4 max-sm:min-w-0 max-sm:space-y-3">
        <h3 className="text-lg font-bold text-tenant-foreground max-sm:break-words">Mô tả sản phẩm</h3>
        <div className="prose prose-sm sf-muted leading-relaxed whitespace-pre-line max-sm:break-words max-sm:text-base">
          {product.description || "Chưa có mô tả chi tiết cho sản phẩm này."}
        </div>
      </div>

      {product.specs && Object.keys(product.specs).length > 0 && (
        <div className="p-6 bg-tenant-background rounded-2xl border border-tenant-foreground/10 space-y-3 max-sm:min-w-0 max-sm:p-4 max-sm:space-y-2.5">
          <h4 className="text-sm font-bold text-tenant-foreground max-sm:break-words">Thông số kỹ thuật</h4>
          <div className="divide-y divide-tenant-foreground/10 text-xs max-sm:text-sm">
            {Object.entries(product.specs).map(([specKey, specVal]) => (
              <div key={specKey} className="py-2 flex justify-between gap-4 max-sm:gap-2 max-sm:py-2.5">
                <span className="sf-muted font-medium max-sm:min-w-0 max-sm:break-words">{specKey}:</span>
                <span className="text-tenant-foreground font-semibold text-right max-sm:min-w-0 max-sm:break-words">{String(specVal)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
