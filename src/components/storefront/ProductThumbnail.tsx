"use client";

import Image from "next/image";
import { useState } from "react";
import { ImageOff } from "lucide-react";

interface ProductThumbnailProps {
  /** Product image URL; a missing URL renders the local placeholder. */
  url?: string | null;
  /** Accessible name of the image, e.g. the product name. */
  alt: string;
  /** Fixed-size mode: intrinsic pixel size of the image. */
  width?: number;
  height?: number;
  /** Fill mode: the parent must establish a positioned box with explicit size. */
  fill?: boolean;
  sizes?: string;
  /** Shared by the image and the placeholder: rounding, border, sizing. */
  className?: string;
}

/**
 * Storefront product thumbnail for user-uploaded media.
 *
 * - Renders the real product image without the Next.js optimizer
 *   (`unoptimized`), so media URLs stored by the backend (R2, localhost,
 *   relative paths) load the same way as in ProductCard.
 * - A missing URL or a failed load renders a neutral local placeholder
 *   instead of any external stock photo.
 * - A load failure recovers automatically when the URL changes.
 */
export default function ProductThumbnail({
  url,
  alt,
  width,
  height,
  fill = false,
  sizes,
  className = "",
}: ProductThumbnailProps) {
  const [failed, setFailed] = useState(false);
  const [lastUrl, setLastUrl] = useState(url);

  // A different URL may load fine even though the previous one failed.
  if (lastUrl !== url) {
    setLastUrl(url);
    setFailed(false);
  }

  if (!url || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        data-testid="product-thumbnail-placeholder"
        className={`flex items-center justify-center text-tenant-foreground/30 ${
          fill ? "absolute inset-0" : ""
        } ${className}`}
      >
        <ImageOff className="h-5 w-5" aria-hidden="true" />
      </div>
    );
  }

  if (fill) {
    return (
      <Image
        src={url}
        alt={alt}
        fill
        sizes={sizes}
        unoptimized
        className={className}
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <Image
      src={url}
      alt={alt}
      width={width ?? 80}
      height={height ?? 80}
      unoptimized
      className={className}
      onError={() => setFailed(true)}
    />
  );
}
