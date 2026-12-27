import Image from "next/image";
import Link from "next/link";
import { Store } from "lucide-react";

export default function StorefrontFooter({ storeName, logoUrl }: { storeName: string; logoUrl?: string | null }) {
  return (
    <footer className="mt-16 border-t border-tenant-foreground/10 bg-tenant-surface max-sm:mt-10">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 max-sm:py-8">
        <div className="flex flex-col items-center gap-5 text-center">
          <span className="flex max-w-full min-w-0 items-center gap-2 text-base font-bold tracking-tight text-tenant-foreground">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-tenant-primary text-tenant-primary-foreground">
              {logoUrl ? <Image src={logoUrl} alt="" width={32} height={32} unoptimized className="size-8 rounded-lg bg-tenant-surface object-contain" /> : <Store className="h-4 w-4" />}
            </span>
            <span className="min-w-0 break-words">{storeName}</span>
          </span>
          <p className="max-w-md text-sm sf-muted">
            Mua sắm trực tuyến với giao hàng toàn quốc và chính sách đổi trả minh bạch.
          </p>
          <nav className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm font-medium text-tenant-foreground/80 max-sm:gap-x-4 max-sm:gap-y-1">
            <Link href="/about" className="transition-colors hover:text-tenant-foreground hover:underline underline-offset-2 max-sm:inline-flex max-sm:min-h-11 max-sm:items-center max-sm:px-1">
              Giới thiệu
            </Link>
            <Link href="/contact" className="transition-colors hover:text-tenant-foreground hover:underline underline-offset-2 max-sm:inline-flex max-sm:min-h-11 max-sm:items-center max-sm:px-1">
              Liên hệ
            </Link>
            <Link
              href="/policies/shipping-policy"
              className="transition-colors hover:text-tenant-foreground hover:underline underline-offset-2 max-sm:inline-flex max-sm:min-h-11 max-sm:items-center max-sm:px-1"
            >
              Giao hàng
            </Link>
            <Link
              href="/policies/return-policy"
              className="transition-colors hover:text-tenant-foreground hover:underline underline-offset-2 max-sm:inline-flex max-sm:min-h-11 max-sm:items-center max-sm:px-1"
            >
              Đổi trả
            </Link>
            <Link
              href="/policies/privacy-policy"
              className="transition-colors hover:text-tenant-foreground hover:underline underline-offset-2 max-sm:inline-flex max-sm:min-h-11 max-sm:items-center max-sm:px-1"
            >
              Bảo mật
            </Link>
          </nav>
        </div>
        <p className="mt-8 break-words border-t border-tenant-foreground/10 pt-6 text-center text-xs sf-muted max-sm:mt-6 max-sm:pt-4 max-sm:text-sm">
          © {new Date().getFullYear()} {storeName}. Powered by Tenantify Multi-Tenant SaaS.
        </p>
      </div>
    </footer>
  );
}
