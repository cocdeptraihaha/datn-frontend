"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function StoreHomeLink() {
  return (
    <Link
      href="/"
      className="mb-6 inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium text-tenant-foreground underline underline-offset-2 transition-colors hover:bg-tenant-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-background"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      Quay lại cửa hàng
    </Link>
  );
}
