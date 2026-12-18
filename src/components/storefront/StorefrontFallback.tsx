import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import ProductGrid from "@/page-builder/components/ProductGrid";

export default function StorefrontFallback({ tenantName }: { tenantName: string }) {
  return (
    <div className="space-y-8">
      <section className="sf-hero relative overflow-hidden rounded-[2rem] border border-tenant-foreground/10 p-8 shadow-sm shadow-tenant-foreground/5 sm:p-12">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full bg-tenant-primary/10 blur-3xl"
        />
        <div className="relative max-w-2xl space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-tenant-primary bg-tenant-primary px-3 py-1 text-xs font-semibold text-tenant-primary-foreground shadow-sm shadow-tenant-primary/25">
            <Sparkles className="h-3.5 w-3.5" />
            Chào mừng bạn đến với {tenantName}
          </span>
          <h1 className="text-3xl font-black leading-tight tracking-tight text-tenant-foreground sm:text-4xl">
            Khám phá sản phẩm mới nhất
          </h1>
          <p className="max-w-xl text-sm leading-relaxed sf-muted">
            Cửa hàng đang cập nhật nội dung trang chủ. Bạn vẫn có thể xem và mua sản phẩm bên dưới.
          </p>
          <div className="pt-1">
            <Link
              href="/collections/all"
              className="inline-flex items-center gap-2 rounded-full bg-tenant-primary px-6 py-3 text-sm font-semibold text-tenant-primary-foreground shadow-lg shadow-tenant-primary/25 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-tenant-primary/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface"
            >
              Xem tất cả sản phẩm
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      <ProductGrid title="Sản phẩm nổi bật" source="latest" limit={8} />
    </div>
  );
}
