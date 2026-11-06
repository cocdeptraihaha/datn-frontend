import { Blocks } from "lucide-react";

export default function MerchantAppsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-[var(--tenant-primary)]">Kho Ứng Dụng</h1>
        <p className="text-muted-foreground mt-2">Khám phá và cài đặt ứng dụng mở rộng cho cửa hàng của bạn.</p>
      </div>

      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-20 text-center">
        <Blocks className="h-12 w-12 text-slate-300" />
        <h2 className="mt-4 text-lg font-semibold text-slate-900">Không có dữ liệu</h2>
        <p className="mt-1 max-w-md text-sm text-slate-500">
          Hiện chưa có ứng dụng nào trong kho.
        </p>
      </div>
    </div>
  );
}
