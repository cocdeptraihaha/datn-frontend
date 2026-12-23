import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { IconMedia } from "./IconGlyph";
import { isExternalHref, safeHref } from "./links";
import type { IconCardProps } from "@/page-builder/types";

const categoryHrefPattern =
  /^\/collections\/(?!all(?:\/|\?|#|$))([^/?#]+)\/?(?:\?[^#]*)?(?:#.*)?$/;

const normalizeCategoryKey = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

const lowerFocalCategoryKeys = new Set(["quan"]);

const getImagePositionClass = (slug: string | undefined, title: string) => {
  const keys = [slug, title]
    .filter((value): value is string => Boolean(value))
    .map(normalizeCategoryKey);

  return keys.some((key) => lowerFocalCategoryKeys.has(key)) ? "object-[50%_68%]" : "object-top";
};

export default function IconCard({ icon, iconImage, title, description, href }: IconCardProps) {
  const safe = safeHref(href);
  const imageUrl = iconImage?.media?.url;
  const categoryMatch =
    safe && imageUrl && !isExternalHref(safe) ? categoryHrefPattern.exec(safe) : null;

  if (categoryMatch && safe && imageUrl) {
    const imagePositionClass = getImagePositionClass(categoryMatch[1], title);
    const customAlt = iconImage?.alt?.trim();
    const imageAlt = customAlt && customAlt !== title.trim() ? customAlt : "";

    return (
      <Link
        href={safe}
        className="group relative isolate flex h-full min-h-64 flex-col justify-end overflow-hidden rounded-2xl border border-tenant-foreground/10 bg-tenant-surface shadow-sm shadow-tenant-foreground/[0.02] transition-shadow hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface lg:min-h-72"
      >
        <Image
          src={imageUrl}
          alt={imageAlt}
          fill
          unoptimized
          sizes="(min-width: 1024px) 20vw, (min-width: 640px) 33vw, 50vw"
          className={`object-cover ${imagePositionClass} transition-transform duration-500 ease-out motion-safe:group-hover:scale-105 motion-reduce:transition-none`}
        />

        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/90 via-black/50 to-transparent"
        />

        <div className="relative z-10 flex flex-col p-4 sm:p-5">
          <h3 className="break-words text-base font-bold leading-snug text-white drop-shadow-sm sm:text-lg">
            {title}
          </h3>
          {description ? (
            <p className="mt-1 line-clamp-2 break-words text-xs leading-5 text-white/90 sm:text-sm">
              {description}
            </p>
          ) : null}
          <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-white underline-offset-4 motion-safe:group-hover:underline sm:text-sm">
            Xem thêm
            <ArrowRight
              aria-hidden
              className="h-3.5 w-3.5 shrink-0 transition-transform duration-300 ease-out motion-safe:group-hover:translate-x-0.5 motion-reduce:transition-none"
            />
          </span>
        </div>
      </Link>
    );
  }

  const linkClass =
    "mt-auto inline-flex items-center gap-1 pt-3 text-xs font-semibold text-tenant-foreground underline-offset-4 transition-colors hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2";

  return (
    <div className="flex h-full flex-col rounded-2xl border border-tenant-foreground/10 bg-tenant-surface p-5 shadow-sm shadow-tenant-foreground/[0.02] transition-shadow hover:shadow-md">
      <div
        className="mb-3 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-tenant-primary text-tenant-primary-foreground"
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
