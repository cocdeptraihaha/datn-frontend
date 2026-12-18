import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { IconMedia } from "./IconGlyph";
import { isExternalHref, safeHref } from "./links";
import type { IconCardProps } from "@/page-builder/types";

export default function IconCard({ icon, iconImage, title, description, href }: IconCardProps) {
  const safe = safeHref(href);
  const linkClass =
    "mt-auto inline-flex items-center gap-1 pt-3 text-xs font-semibold text-tenant-primary transition-colors hover:text-tenant-primary/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2";

  return (
    <div className="flex h-full flex-col rounded-2xl border border-tenant-foreground/10 bg-tenant-surface p-5 shadow-sm shadow-tenant-foreground/[0.02] transition-shadow hover:shadow-md">
      <div
        className="sf-tint mb-3 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-tenant-primary ring-1 ring-tenant-primary/10"
        aria-hidden={!iconImage?.media?.url}
      >
        <IconMedia icon={icon} iconImage={iconImage} alt={title} className="h-6 w-6" />
      </div>

      <h3 className="text-sm font-bold text-tenant-foreground">{title}</h3>
      {description ? (
        <p className="mt-1 line-clamp-3 text-xs leading-5 sf-muted">{description}</p>
      ) : null}

      {safe ? (
        isExternalHref(safe) ? (
          <a href={safe} target="_blank" rel="noopener noreferrer" className={linkClass}>
            Xem thêm
            <ArrowRight className="h-3.5 w-3.5" />
          </a>
        ) : (
          <Link href={safe} className={linkClass}>
            Xem thêm
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )
      ) : null}
    </div>
  );
}