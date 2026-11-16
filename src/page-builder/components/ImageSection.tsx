import Image from "next/image";
import { ImageIcon } from "lucide-react";
import type { ImageSectionProps } from "@/page-builder/types";

export default function ImageSection({ image, caption }: ImageSectionProps) {
  const imageUrl = image?.media?.url;

  return (
    <figure className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
      {imageUrl ? (
        <div className="relative aspect-[16/9] bg-gray-100 dark:bg-gray-800">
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
        <div className="flex aspect-[16/9] items-center justify-center bg-gray-50 text-gray-300 dark:bg-gray-800 dark:text-gray-600">
          <ImageIcon className="h-10 w-10" />
        </div>
      )}
      {caption ? (
        <figcaption className="px-4 py-3 text-xs text-gray-500 dark:text-gray-400">{caption}</figcaption>
      ) : null}
    </figure>
  );
}
