import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { isExternalHref, safeHref } from "@/page-builder/components/links";
import type { CategoryShowcaseProps } from "@/page-builder/types";

export default function CategoryShowcase({ eyebrow, title, items = [] }: CategoryShowcaseProps) {
  const cards = (Array.isArray(items) ? items : []).filter(
    (item) => item?.title && safeHref(item.href),
  );

  if (!eyebrow && !title && cards.length === 0) {
    return null;
  }

  return (
    <section className="space-y-5 max-sm:space-y-4">
      {eyebrow || title ? (
        <div className="space-y-1.5">
          {eyebrow ? (
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-tenant-accent">
              {eyebrow}
            </p>
          ) : null}
          {title ? (
            <h2 className="break-words text-xl font-bold tracking-tight text-tenant-foreground sm:text-[1.375rem]">
              {title}
            </h2>
          ) : null}
        </div>
      ) : null}

      {cards.length > 0 ? (
        <div className="grid grid-cols-2 gap-4 max-sm:gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {cards.map((item, index) => {
            const href = safeHref(item.href) as string;
            const alt = item.image?.alt || item.image?.media?.alt_text || item.title;
            const cardClass =
              "group relative block aspect-[3/4] overflow-hidden rounded-2xl border border-tenant-foreground/10 bg-tenant-background shadow-sm shadow-tenant-foreground/[0.02] transition-shadow hover:shadow-lg hover:shadow-tenant-foreground/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2";

            const inner = (
              <>
                {item.image?.media?.url ? (
                  <Image
                    src={item.image.media.url}
                    alt={alt}
                    fill
                    unoptimized
                    sizes="(min-width: 1024px) 18vw, (min-width: 640px) 31vw, 46vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-[1.05]"
                  />
                ) : null}
                <div
                  aria-hidden
                  className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent"
                />
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-3">
                  <span className="text-[13px] font-bold leading-tight text-white sm:text-sm">
                    {item.title}
                  </span>
                  <ArrowUpRight
                    className="h-4 w-4 shrink-0 text-white/80 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                    aria-hidden
                  />
                </div>
              </>
            );

            return isExternalHref(href) ? (
              <a
                key={`${item.title}-${index}`}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className={cardClass}
                aria-label={item.title}
              >
                {inner}
              </a>
            ) : (
              <Link key={`${item.title}-${index}`} href={href} className={cardClass} aria-label={item.title}>
                {inner}
              </Link>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
