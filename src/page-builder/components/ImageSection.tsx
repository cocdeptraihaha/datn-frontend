import Image from "next/image";
import { ImageIcon } from "lucide-react";
import type { ImageSectionProps } from "@/page-builder/types";

export default function ImageSection({ image, caption }: ImageSectionProps) {
  const imageUrl = image?.media?.url;

  return (
    <figure className="overflow-hidden rounded-3xl border border-tenant-foreground/10 bg-tenant-surface shadow-sm shadow-tenant-foreground/[0.02]">
      {imageUrl ? (
        <div className="relative aspect-[16/9] bg-tenant-background">
          <Image
            src={imageUrl}
            alt={image?.alt || caption || ""}
            fill
            unoptimized
            sizes="(min-width: 768px) 720px, 100vw"
            className="object-cover"
          />
        </div>
      ) : (
        <div className="flex aspect-[16/9] items-center justify-center bg-tenant-background text-tenant-foreground/40">
          <ImageIcon className="h-10 w-10" />
        </div>
      )}
      {caption ? (
        <figcaption className="px-4 py-3 text-xs sf-muted">{caption}</figcaption>
      ) : null}
    </figure>
  );
}
