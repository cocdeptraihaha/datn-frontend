import Image from "next/image";
import { ImageIcon } from "lucide-react";
import type { ImageSectionProps } from "@/page-builder/types";

export default function ImageSection({ image, caption }: ImageSectionProps) {
  const imageUrl = image?.media?.url;

  return (
    <figure className="overflow-hidden rounded-3xl border border-slate-200/70 bg-white shadow-sm shadow-slate-900/[0.02]">
      {imageUrl ? (
        <div className="relative aspect-[16/9] bg-slate-100">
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
        <div className="flex aspect-[16/9] items-center justify-center bg-slate-50 text-slate-300">
          <ImageIcon className="h-10 w-10" />
        </div>
      )}
      {caption ? (
        <figcaption className="px-4 py-3 text-xs text-slate-500">{caption}</figcaption>
      ) : null}
    </figure>
  );
}
