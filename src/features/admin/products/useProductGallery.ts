"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import api from "@/lib/api";
import { compressImageForUpload } from "@/lib/image-compression";
import { unwrapData, unwrapEntity } from "@/lib/apiEnvelope";
import {
  mapProductGallery,
  type AdminProduct,
  type ProductGalleryImage,
} from "./types";

export default function useProductGallery({
  productId,
  productImages,
  setProductImages,
  getProductName,
}: {
  productId: number;
  productImages: ProductGalleryImage[];
  setProductImages: (images: ProductGalleryImage[]) => void;
  getProductName: () => string;
}) {
  const [imageBusy, setImageBusy] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const refreshImages = async (id: number) => {
    const res = await api.get(`/admin/products/${id}`);
    const gallery = mapProductGallery(unwrapData<AdminProduct>(res.data));
    setProductImages(gallery.images);
  };

  const handleUploadImages = async (files: FileList | null) => {
    if (!files?.length || !productId) return;

    setImageBusy(true);
    try {
      const startOrder = productImages.filter(
        (image) => image.variant_id == null,
      ).length;
      const hasThumbnail = productImages.some(
        (image) => image.variant_id == null && image.is_thumbnail,
      );

      for (const [index, file] of Array.from(files).entries()) {
        const upload = await compressImageForUpload(file);
        const mediaData = new FormData();
        mediaData.append("file", upload);
        mediaData.append("alt_text", getProductName() || file.name);
        const mediaRes = await api.post("/admin/media", mediaData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        const mediaId = unwrapEntity<{ id: number }>(mediaRes.data)?.id;

        if (!mediaId) throw new Error("Media upload failed");
        await api.post(`/admin/products/${productId}/images`, {
          media_id: mediaId,
          is_thumbnail: !hasThumbnail && index === 0,
          sort_order: startOrder + index,
        });
      }

      await refreshImages(productId);
      toast.success("Đã thêm ảnh sản phẩm");
    } catch {
      toast.error("Không tải được ảnh lên. Thử lại.");
    } finally {
      setImageBusy(false);
      if (imageInputRef.current) imageInputRef.current.value = "";
    }
  };

  const setMainImage = async (imageId: number) => {
    setImageBusy(true);
    try {
      await api.patch(`/admin/products/${productId}/images/${imageId}`, {
        is_thumbnail: true,
      });
      await refreshImages(productId);
    } catch {
      toast.error("Không đặt được ảnh chính");
    } finally {
      setImageBusy(false);
    }
  };

  const removeProductImage = async (imageId: number) => {
    if (!window.confirm("Xóa ảnh này khỏi sản phẩm?")) return;

    setImageBusy(true);
    try {
      await api.delete(`/admin/products/${productId}/images/${imageId}`);
      await refreshImages(productId);
    } catch {
      toast.error("Không xóa được ảnh");
    } finally {
      setImageBusy(false);
    }
  };

  return {
    imageBusy,
    imageInputRef,
    refreshImages,
    handleUploadImages,
    setMainImage,
    removeProductImage,
  };
}
