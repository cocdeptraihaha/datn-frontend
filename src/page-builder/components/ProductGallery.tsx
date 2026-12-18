"use client";

import Image from "next/image";
import { ImageOff } from "lucide-react";
import { useProductLayoutContext } from "@/page-builder/product/product-context";
import { blockStyleClassName } from "@/page-builder/components/block-style";
import type { ProductGalleryProps } from "@/page-builder/types";

const ratioClass: Record<string, string> = {
  square: "aspect-square",
  portrait: "aspect-[3/4]",
  landscape: "aspect-[4/3]",
  auto: "aspect-[4/3]",
};

export default function ProductGallery({
  title,
  layout = "carousel",
  aspectRatio = "square",
  showThumbnails = true,
  showZoom = false,
  spacing,
  alignment,
  size,
  color,
  visibility,
}: ProductGalleryProps) {
  const {
    product,
    loading,
    error,
    selectedImage,
    galleryUrls,
    showGalleryThumbs,
    selectImage,
    isAdminPreview,
  } = useProductLayoutContext();
  const blockClass = blockStyleClassName({ spacing, alignment, size, color, visibility });

  if (loading) {
    return (
      <div className={`space-y-3 ${blockClass}`.trim()}>
        <div className={`w-full animate-pulse rounded-2xl bg-tenant-background ${ratioClass[aspectRatio] ?? ratioClass.square}`} />
        <div className="flex gap-2">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="h-16 w-16 animate-pulse rounded-xl bg-tenant-background" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-tenant-foreground/10 bg-tenant-surface/70 py-10 text-sm sf-muted max-sm:break-words max-sm:text-base ${blockClass}`.trim()}>
        <ImageOff className="h-6 w-6" />
        Không tải được ảnh sản phẩm.
      </div>
    );
  }

  if (!product) {
    return (
      <div className={`flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-tenant-foreground/10 bg-tenant-surface/70 py-10 text-sm sf-muted max-sm:break-words max-sm:text-base ${blockClass}`.trim()}>
        <ImageOff className="h-6 w-6" />
        {isAdminPreview ? "Chọn sản phẩm xem trước để hiển thị ảnh." : "Chưa có ảnh sản phẩm."}
      </div>
    );
  }

  const allUrls = Array.from(
    new Set(
      [product.thumbnail, ...(product.images ?? [])]
        .map((entry) => entry?.media?.url)
        .filter((url): url is string => typeof url === "string" && url.length > 0),
    ),
  );
  const activeUrl = selectedImage ?? allUrls[0] ?? null;
  const ratioValue = ratioClass[aspectRatio] ?? ratioClass.square;
  const zoomClass = showZoom ? "transition-transform duration-300 hover:scale-105" : "";

  const header = title ? (
    <h3 className="mb-3 text-base font-bold text-tenant-foreground max-sm:mb-2 max-sm:break-words">{title}</h3>
  ) : null;

  if (layout === "grid") {
    return (
      <section className={blockClass}>
        {header}
        {allUrls.length === 0 ? (
          <div className={`flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-tenant-foreground/10 bg-tenant-surface/70 text-sm sf-muted max-sm:break-words max-sm:text-base ${ratioValue}`}>
            <ImageOff className="h-6 w-6" />
            Chưa có ảnh sản phẩm.
          </div>
        ) : (
          <div
            className={
              allUrls.length === 1
                ? "grid grid-cols-1 gap-3"
                : "grid grid-cols-2 gap-3 sm:grid-cols-3"
            }
          >
            {allUrls.map((url) => (
              <button
                key={url}
                type="button"
                onClick={() => selectImage(url)}
                className={`relative overflow-hidden rounded-2xl border bg-tenant-background ${
                  activeUrl === url ? "border-tenant-primary ring-2 ring-tenant-primary/20" : "border-tenant-foreground/10"
                } ${ratioValue}`}
                aria-label="Xem ảnh sản phẩm"
              >
                <Image
                  src={url}
                  alt={product.name}
                  fill
                  unoptimized
                  sizes={allUrls.length === 1 ? "100vw" : "(min-width: 640px) 33vw, 50vw"}
                  className={`object-cover ${zoomClass}`}
                />
              </button>
            ))}
          </div>
        )}
      </section>
    );
  }

  if (layout === "stacked") {
    const first = allUrls[0] ?? activeUrl;
    const rest = allUrls.slice(1);
    return (
      <section className={blockClass}>
        {header}
        <div className="space-y-3 max-sm:space-y-2.5">
          {first ? (
            <div className={`relative w-full overflow-hidden rounded-2xl border border-tenant-foreground/10 bg-tenant-background ${ratioValue}`}>
              <Image
                src={first}
                alt={product.name}
                fill
                unoptimized
                sizes="50vw"
                className={`object-cover ${zoomClass}`}
              />
            </div>
          ) : (
            <div className={`flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-tenant-foreground/10 bg-tenant-surface/70 text-sm sf-muted max-sm:break-words max-sm:text-base ${ratioValue}`}>
              <ImageOff className="h-6 w-6" />
              Chưa có ảnh sản phẩm.
            </div>
          )}
          {rest.length > 0 ? (
            <div className="flex gap-3 overflow-x-auto pb-1 max-sm:gap-2.5">
              {rest.map((url) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => selectImage(url)}
                  className={`relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border bg-tenant-background ${
                    activeUrl === url ? "border-tenant-primary ring-2 ring-tenant-primary/20" : "border-tenant-foreground/10"
                  }`}
                  aria-label="Xem ảnh sản phẩm"
                >
                  <Image src={url} alt={product.name} fill unoptimized sizes="80px" className="object-cover" />
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </section>
    );
  }

  return (
    <section className={blockClass}>
      {header}
      <div className="space-y-4 max-sm:space-y-3">
        <div className={`relative w-full overflow-hidden rounded-2xl border border-tenant-foreground/10 bg-tenant-background ${ratioValue}`}>
          {activeUrl ? (
            <Image
              src={activeUrl}
              alt={product.name}
              fill
              unoptimized
              sizes="(min-width: 1024px) 50vw, 100vw"
              className={`object-cover object-center ${zoomClass}`}
              priority
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 sf-muted">
              <ImageOff className="h-8 w-8" />
              <span className="text-sm max-sm:text-base">Chưa có ảnh sản phẩm.</span>
            </div>
          )}
        </div>

        {showThumbnails && showGalleryThumbs ? (
          <div className="flex gap-3 overflow-x-auto pb-1 max-sm:gap-2.5">
            {galleryUrls.map((url) => (
              <button
                key={url}
                type="button"
                onClick={() => selectImage(url)}
                aria-label="Chọn ảnh sản phẩm"
                aria-pressed={activeUrl === url}
                className={`relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 bg-tenant-background transition-colors ${
                  activeUrl === url
                    ? "border-tenant-primary ring-2 ring-tenant-primary/20"
                    : "border-tenant-foreground/10 hover:border-tenant-foreground/20"
                }`}
              >
                <Image src={url} alt={product.name} fill unoptimized sizes="80px" className="object-cover" />
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
