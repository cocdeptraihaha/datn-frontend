"use client";

import Image from "next/image";
import { ImageOff } from "lucide-react";
import { EMPTY_PRODUCT_IMAGE_TEXT } from "./product-images";

interface ProductGalleryProps {
  productId: number;
  productName: string;
  imageUrl: string | null;
  galleryUrls: string[];
  showGalleryThumbs: boolean;
  selectedVariantId: number | null;
  selectedImage: string | null;
  onSelectImage: (choice: { productId: number; variantId: number | null; url: string }) => void;
}

export default function ProductGallery({
  productId,
  productName,
  imageUrl,
  galleryUrls,
  showGalleryThumbs,
  selectedVariantId,
  selectedImage,
  onSelectImage,
}: ProductGalleryProps) {
  return (
    <div className="space-y-4 max-sm:space-y-3">
      <div className="aspect-square w-full rounded-2xl overflow-hidden bg-tenant-background border border-tenant-foreground/10 relative">
        {imageUrl ? (
          <Image
            src={imageUrl}
            alt={productName}
            fill
            className="object-cover object-center"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 sf-muted">
            <ImageOff className="h-8 w-8" />
            <span className="text-sm max-sm:text-base">{EMPTY_PRODUCT_IMAGE_TEXT}</span>
          </div>
        )}
      </div>

      {showGalleryThumbs && (
        <div className="flex gap-3 overflow-x-auto pb-2 max-sm:gap-2.5 max-sm:pb-1">
          {galleryUrls.map((imgUrl) => (
            <button
              key={imgUrl}
              onClick={() => onSelectImage({ productId, variantId: selectedVariantId, url: imgUrl })}
              className={`relative w-20 h-20 rounded-xl overflow-hidden bg-tenant-background border-2 shrink-0 transition-all ${
                selectedImage === imgUrl
                  ? "border-tenant-primary ring-2 ring-tenant-primary/20"
                  : "border-tenant-foreground/10 hover:border-tenant-foreground/20"
              }`}
            >
              <Image src={imgUrl} alt="gallery" fill className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
