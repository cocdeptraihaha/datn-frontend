import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import ProductGrid from "@/page-builder/components/ProductGrid";

export default function StorefrontFallback({ tenantName }: { tenantName: string }) {
  return (
    <div className="space-y-8">
      <section className="rounded-3xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 p-8 text-white shadow-lg shadow-blue-500/10 sm:p-12">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-medium backdrop-blur-md">
          <Sparkles className="h-3.5 w-3.5" />
          Chào mừng bạn đến với {tenantName}
        </span>
        <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">
          Khám phá sản phẩm mới nhất
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-blue-100">
          Cửa hàng đang cập nhật nội dung trang chủ. Bạn vẫn có thể xem và mua sản phẩm bên dưới.
        </p>
        <Link
          href="/collections/all"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-blue-700 transition-colors hover:bg-blue-50"
        >
          Xem tất cả sản phẩm
          <ArrowRight className="h-4 w-4" />
        </Link>
      </section>

      <ProductGrid title="Sản phẩm nổi bật" source="latest" limit={8} />
    </div>
  );
}
