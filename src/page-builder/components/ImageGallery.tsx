import Image from "next/image";
import { ImageIcon } from "lucide-react";
import type { ImageGalleryProps } from "@/page-builder/types";

const ratioClass: Record<string, string> = {
  square: "aspect-square",
  portrait: "aspect-[3/4]",
  landscape: "aspect-[4/3]",
};

export default function ImageGallery({
  title,
  images = [],
  layout = "grid",
  ratio = "square",
}: ImageGalleryProps) {
  const safeImages = Array.isArray(images) ? images.filter((image) => image?.media?.url) : [];
  const featured = layout === "featured" && safeImages.length > 1;

  return (
    <section className="space-y-4">
      {title ? (
        <h2 className="text-xl font-bold tracking-tight text-tenant-foreground sm:text-[1.375rem]">{title}</h2>
      ) : null}

      {safeImages.length === 0 ? (
        <div className="flex items-center gap-2 rounded-2xl border border-dashed border-tenant-foreground/10 bg-tenant-surface/70 px-4 py-6 text-sm sf-muted">
          <ImageIcon className="h-4 w-4" />
          Chưa có ảnh nào.
        </div>
      ) : (
        <div
          className={
            featured
              ? "grid grid-cols-2 gap-3 sm:grid-cols-3"
              : "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
          }
        >
          {safeImages.map((image, index) => {
            const isFeature = featured && index === 0;

            return (
              <figure
                key={`${image.mediaId}-${index}`}
                className={`group relative overflow-hidden rounded-2xl border border-tenant-foreground/10 bg-tenant-background shadow-sm shadow-tenant-foreground/[0.02] ${
                  ratioClass[ratio] ?? ratioClass.square
                } ${isFeature ? "col-span-2 row-span-2" : ""}`}
              >
                <Image
                  src={image.media?.url ?? ""}
                  alt={image.alt || image.media?.alt_text || ""}
                  fill
                  unoptimized
                  sizes={isFeature ? "(min-width: 640px) 66vw, 100vw" : "(min-width: 1024px) 25vw, 50vw"}
                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </figure>
            );
          })}
        </div>
      )}
    </section>
  );
}