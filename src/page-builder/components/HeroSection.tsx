import Image from "next/image";
import Link from "next/link";
import type { HeroProps } from "@/page-builder/types";

export default function HeroSection({
  eyebrow,
  title,
  description,
  buttonLabel,
  buttonHref,
  image,
}: HeroProps) {
  const imageUrl = image?.media?.url;

  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white shadow-lg shadow-blue-500/10">
      <div className="grid gap-8 p-8 sm:p-12 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
        <div className="relative z-10 max-w-2xl space-y-4">
          {eyebrow ? (
            <span className="inline-flex rounded-full bg-white/20 px-3 py-1 text-xs font-medium backdrop-blur-md">
              {eyebrow}
            </span>
          ) : null}
          <h1 className="text-3xl font-black leading-tight tracking-tight sm:text-5xl">{title}</h1>
          {description ? <p className="text-sm text-blue-100 sm:text-base">{description}</p> : null}
          {buttonLabel && buttonHref ? (
            <Link
              href={buttonHref}
              className="inline-flex items-center rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-blue-700 transition-colors hover:bg-blue-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {buttonLabel}
            </Link>
          ) : null}
        </div>

        {imageUrl ? (
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-white/20 bg-white/10">
            <Image
              src={imageUrl}
              alt={image?.alt || title}
              fill
              unoptimized
              sizes="(min-width: 1024px) 40vw, 100vw"
              className="object-cover"
              priority
            />
          </div>
        ) : (
          <div className="pointer-events-none absolute -bottom-10 -right-10 h-72 w-72 rounded-full bg-white/10 blur-2xl" />
        )}
      </div>
    </section>
  );
}
