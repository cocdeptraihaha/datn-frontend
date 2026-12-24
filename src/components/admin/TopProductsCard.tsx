import { Package } from "lucide-react";
import { AdminCard, EmptyState } from "@/components/admin/AdminUI";

export type TopProductPoint = { name: string; sales: number };

export function TopProductsCard({
  topProducts,
  description = "Bán chạy nhất 30 ngày qua",
}: {
  topProducts: TopProductPoint[];
  description?: string;
}) {
  const max = Math.max(...topProducts.map((product) => product.sales), 1);

  return (
    <AdminCard>
      <div className="border-b border-[var(--app-border)] px-5 py-4">
        <h2 className="text-sm font-semibold text-[var(--app-card-foreground)]">Top sản phẩm</h2>
        <p className="mt-0.5 text-xs text-[var(--app-muted-foreground)]">{description}</p>
      </div>

      <div className="p-5">
        {topProducts.length === 0 ? (
          <EmptyState
            icon={Package}
            title="Chưa có dữ liệu"
            description="Sản phẩm bán chạy sẽ xuất hiện sau khi có đơn hàng."
          />
        ) : (
          <ul className="space-y-4">
            {topProducts.map((product, index) => (
              <li key={product.name}>
                <div className="mb-1.5 flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[var(--app-muted)] text-[10px] font-bold text-[var(--app-muted-foreground)]">
                    {index + 1}
                  </span>
                  <span className="truncate text-xs font-medium text-[var(--app-card-foreground)]">
                    {product.name}
                  </span>
                  <span className="ml-auto shrink-0 text-xs font-semibold text-[var(--app-card-foreground)]">
                    {Number(product.sales).toLocaleString("vi-VN")}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-[var(--app-muted)]">
                  <div
                    className="h-full rounded-full bg-[var(--app-primary)]"
                    style={{ width: `${Math.max(6, (product.sales / max) * 100)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AdminCard>
  );
}
