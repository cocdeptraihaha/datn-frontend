import Link from "next/link";
import { ArrowRight, Store, LayoutDashboard } from "lucide-react";

export default function LandingPage() {
  return (
    <div className="flex flex-col min-h-screen">
      <header className="px-6 py-4 flex items-center justify-between border-b">
        <div className="flex items-center gap-2 font-bold text-xl">
          <Store className="h-6 w-6 text-blue-600" />
          <span>Tenantify</span>
        </div>
        <nav className="flex items-center gap-4">
          <Link href="/auth/login" className="text-sm font-medium hover:text-blue-600 transition-colors">
            Đăng nhập
          </Link>
          <Link
            href="/auth/register"
            className="text-sm font-medium bg-blue-600 text-white px-4 py-2 rounded-full hover:bg-blue-700 transition-colors"
          >
            Đăng ký
          </Link>
        </nav>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center p-6 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-sm font-medium mb-6">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
          </span>
          Nền tảng E-commerce Multi-Tenant
        </div>

        <h1 className="text-5xl sm:text-6xl font-extrabold tracking-tight text-gray-900 max-w-3xl mb-6">
          Tạo cửa hàng trực tuyến của riêng bạn trong <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-purple-600">60 giây</span>
        </h1>

        <p className="text-xl text-gray-600 max-w-2xl mb-10">
          Nền tảng thương mại điện tử Multi-Tenant cho phép bạn khởi tạo và quản lý cửa hàng với tên miền riêng, không giới hạn sản phẩm.
        </p>

        <div className="flex flex-col sm:flex-row gap-4">
          <Link
            href="/auth/register"
            className="flex items-center justify-center gap-2 bg-blue-600 text-white px-8 py-4 rounded-full text-lg font-medium hover:bg-blue-700 transition-colors"
          >
            Bắt đầu miễn phí
            <ArrowRight className="h-5 w-5" />
          </Link>

          <Link
            href="/auth/login"
            className="flex items-center justify-center gap-2 bg-white text-gray-900 border border-gray-200 px-8 py-4 rounded-full text-lg font-medium hover:bg-gray-50 transition-colors"
          >
            <LayoutDashboard className="h-5 w-5" />
            Đến trang quản trị
          </Link>
        </div>
      </main>

      <footer className="py-6 text-center text-gray-500 text-sm border-t">
        <p>© {new Date().getFullYear()} Tenantify. All rights reserved.</p>
      </footer>
    </div>
  );
}
