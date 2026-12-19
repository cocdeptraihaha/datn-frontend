import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function EditPageLink({
  href,
  label = "Chỉnh sửa",
}: {
  href: string;
  label?: string;
}) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)]"
    >
      {label}
      <ArrowRight className="h-4 w-4" />
    </Link>
  );
}
