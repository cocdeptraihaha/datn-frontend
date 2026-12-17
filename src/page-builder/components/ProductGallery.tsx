"use client";

import Image from "next/image";
import { ImageOff } from "lucide-react";
import { useProductLayoutContext } from "@/page-builder/product/product-context";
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

  if (loading) {
    return (
      <div className="space-y-3">
        <div className={`w-full animate-pulse rounded-2xl bg-slate-100 ${ratioClass[aspectRatio] ?? ratioClass.square}`} />
        <div className="flex gap-2">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="h-16 w-16 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-200 bg-white/70 py-10 text-sm text-slate-400">
        <ImageOff className="h-6 w-6" />
        Không tải được ảnh sản phẩm.
      </div>
    );
  }

  if (!product) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-200 bg-white/70 py-10 text-sm text-slate-400">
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
    <h3 className="mb-3 text-base font-bold text-tenant-foreground">{title}</h3>
  ) : null;

  if (layout === "grid") {
    return (
      <section>
        {header}
        {allUrls.length === 0 ? (
          <div className={`flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-200 bg-white/70 text-sm text-slate-400 ${ratioValue}`}>
            <ImageOff className="h-6 w-6" />
            Chưa có ảnh sản phẩm.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {allUrls.map((url) => (
              <button
                key={url}
                type="button"
                onClick={() => selectImage(url)}
                className={`relative overflow-hidden rounded-2xl border bg-slate-50 ${
                  activeUrl === url ? "border-tenant-primary ring-2 ring-tenant-primary/20" : "border-slate-200"
                } ${ratioValue}`}
                aria-label="Xem ảnh sản phẩm"
              >
                <Image
                  src={url}
                  alt={product.name}
                  fill
                  unoptimized
                  sizes="(min-width: 640px) 33vw, 50vw"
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
      <section>
        {header}
        <div className="space-y-3">
          {first ? (
            <div className={`relative w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 ${ratioValue}`}>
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
            <div className={`flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-200 bg-white/70 text-sm text-slate-400 ${ratioValue}`}>
              <ImageOff className="h-6 w-6" />
              Chưa có ảnh sản phẩm.
            </div>
          )}
          {rest.length > 0 ? (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {rest.map((url) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => selectImage(url)}
                  className={`relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border bg-slate-50 ${
                    activeUrl === url ? "border-tenant-primary ring-2 ring-tenant-primary/20" : "border-slate-200"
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
    <section>
      {header}
      <div className="space-y-4">
        <div className={`relative w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 ${ratioValue}`}>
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
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-400">
              <ImageOff className="h-8 w-8" />
              <span className="text-sm">Chưa có ảnh sản phẩm.</span>
            </div>
          )}
        </div>

        {showThumbnails && showGalleryThumbs ? (
          <div className="flex gap-3 overflow-x-auto pb-1">
            {galleryUrls.map((url) => (
              <button
                key={url}
                type="button"
                onClick={() => selectImage(url)}
                aria-label="Chọn ảnh sản phẩm"
                aria-pressed={activeUrl === url}
                className={`relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 bg-slate-50 transition-colors ${
                  activeUrl === url
                    ? "border-tenant-primary ring-2 ring-tenant-primary/20"
                    : "border-slate-200 hover:border-slate-300"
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
