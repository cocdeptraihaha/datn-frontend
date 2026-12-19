"use client";

import { useRef, useState } from "react";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import api from "@/lib/api";
import { unwrapEntity } from "@/lib/apiEnvelope";
import { useAdminInvalidate } from "@/features/admin/queries";

export default function useOrderReturnEvidence() {
  const { identifier } = useParams();
  const [rmaFiles, setRmaFiles] = useState<
    Array<{ file: File; preview: string }>
  >([]);
  const rmaInputRef = useRef<HTMLInputElement>(null);
  const invalidateAdmin = useAdminInvalidate();

  const handleRmaFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    setRmaFiles((prev) =>
      [
        ...prev,
        ...files.map((file) => ({
          file,
          preview: URL.createObjectURL(file),
        })),
      ].slice(0, 5),
    );
    e.target.value = "";
  };

  const removeRmaFile = (index: number) => {
    URL.revokeObjectURL(rmaFiles[index].preview);
    setRmaFiles(rmaFiles.filter((_, i) => i !== index));
  };

  const handleRMA = async (orderNumber: string) => {
    try {
      const imageMediaIds: number[] = [];

      for (const { file } of rmaFiles) {
        const mediaData = new FormData();
        mediaData.append("file", file);
        mediaData.append("alt_text", `Return ${orderNumber}`);
        const mediaRes = await api.post("/admin/media", mediaData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        const mediaId = unwrapEntity<{ id: number }>(mediaRes.data)?.id;
        if (mediaId) imageMediaIds.push(mediaId);
      }

      await api.post(`/admin/orders/${identifier}/returns`, {
        reason: "Customer returned item",
        status: "restocked",
        image_media_ids: imageMediaIds,
      });

      rmaFiles.forEach((image) => URL.revokeObjectURL(image.preview));
      setRmaFiles([]);
      toast.success("RMA processed and items restocked");
      invalidateAdmin("orders", true);
    } catch {
      toast.error("Failed to process RMA");
    }
  };

  return {
    rmaFiles,
    rmaInputRef,
    handleRmaFiles,
    removeRmaFile,
    handleRMA,
  };
}
