import type { FormEventHandler, ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function ProductFormLayout({
  title,
  description,
  onSubmit,
  children,
}: {
  title: string;
  description: string;
  onSubmit: FormEventHandler<HTMLFormElement>;
  children: ReactNode;
}) {
  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-4">
        <Link
          href="/admin/products"
          aria-label="Quay lại danh sách sản phẩm"
          className="p-2 text-[var(--app-muted-foreground)] hover:text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)] rounded-lg transition-colors"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-[var(--app-card-foreground)]">
            {title}
          </h1>
          <p className="text-sm text-[var(--app-muted-foreground)] mt-0.5">
            {description}
          </p>
        </div>
      </div>

      <form onSubmit={onSubmit} noValidate className="space-y-6">
        {children}
      </form>
    </div>
  );
}
