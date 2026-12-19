"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { MAX_PRODUCT_IMAGES } from "./ProductImagesField";

export interface NewProductImage {
  file: File;
  preview: string;
}

export default function useNewProductImages() {
  const [images, setImages] = useState<NewProductImage[]>([]);
  const imagesRef = useRef<NewProductImage[]>([]);

  useEffect(() => {
    imagesRef.current = images;
  }, [images]);

  useEffect(() => {
    return () => {
      imagesRef.current.forEach((image) =>
        URL.revokeObjectURL(image.preview),
      );
    };
  }, []);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const next = [
      ...images,
      ...files.map((file) => ({ file, preview: URL.createObjectURL(file) })),
    ];

    if (next.length > MAX_PRODUCT_IMAGES) {
      toast.warning(`Chỉ chọn tối đa ${MAX_PRODUCT_IMAGES} ảnh.`);
      next
        .slice(MAX_PRODUCT_IMAGES)
        .forEach((image) => URL.revokeObjectURL(image.preview));
    }

    setImages(next.slice(0, MAX_PRODUCT_IMAGES));
    e.target.value = "";
  };

  const removeImage = (index: number) => {
    URL.revokeObjectURL(images[index].preview);
    setImages(images.filter((_, i) => i !== index));
  };

  return { images, handleImageChange, removeImage };
}
