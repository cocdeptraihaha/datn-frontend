"use client";

import Image from "next/image";

interface ProductGalleryProps {
  productId: number;
  productName: string;
  imageUrl: string;
  galleryUrls: string[];
  showGalleryThumbs: boolean;
  selectedVariantId: number | null;
  selectedImage: string;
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
        <Image
          src={imageUrl}
          alt={productName}
          fill
          className="object-cover object-center"
        />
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
