import Link from "next/link";
import { Loader2 } from "lucide-react";
import type { ReactNode } from "react";

export default function ProductFormActions({
  submitting,
  submitLabel,
  idleIcon,
}: {
  submitting: boolean;
  submitLabel: string;
  idleIcon?: ReactNode;
}) {
  return (
    <div className="flex justify-end gap-3">
      <Link
        href="/admin/products"
        className="px-5 py-2.5 text-sm font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)] rounded-lg transition-colors"
      >
        Hủy bỏ
      </Link>
      <button
        type="submit"
        disabled={submitting}
        className="px-6 py-2.5 text-sm font-medium text-[var(--app-primary-foreground)] bg-[var(--app-primary)] hover:bg-[var(--app-primary-hover)] rounded-lg transition-colors flex items-center gap-2 disabled:opacity-50 shadow-sm"
      >
        {submitting ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          idleIcon
        )}
        {submitLabel}
      </button>
    </div>
  );
}
