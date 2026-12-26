"use client";

import { useEffect, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import api from "@/lib/api";
import { compressImageForUpload } from "@/lib/image-compression";
import { useAdminListQuery } from "@/features/admin/queries";
import { unwrapEntity } from "@/lib/apiEnvelope";
import { useMerchantEntitlements } from "@/features/admin/subscription/useMerchantEntitlements";
import { storageUploadReason } from "@/features/admin/subscription/merchant-entitlements";
import {
  insertAdminRow,
  removeAdminRow,
  temporaryAdminId,
  updateAdminRow,
  useAdminListMutation,
  useOptimisticAdminRows,
} from "@/lib/admin-list-mutations";
import {
  buildMediaRenamePayload,
  mediaRenameSchema,
  type MediaRenameFormValues,
} from "@/lib/media-form-schema";
import type { MediaItem } from "./types";

export default function useMediaLibrary() {
  const entitlements = useMerchantEntitlements();
  const uploadGate = entitlements.gate("storage_mb", "media.upload");
  const [uploading, setUploading] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [renameTarget, setRenameTarget] = useState<MediaItem | null>(null);
  const [renaming, setRenaming] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const mediaQuery = useAdminListQuery("media");
  const mutateMedia = useAdminListMutation<MediaItem>("media", true);
  const { rows: mediaList, isPending } = useOptimisticAdminRows<MediaItem>(
    "media",
    mediaQuery.data,
  );
  const loading = mediaQuery.isLoading;

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<MediaRenameFormValues>({
    resolver: zodResolver(mediaRenameSchema),
    defaultValues: { altText: "" },
    mode: "onTouched",
  });

  useEffect(() => {
    if (mediaQuery.isError) toast.error("Không thể tải thư viện Media");
  }, [mediaQuery.isError]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (uploading || !files || files.length === 0) return;
    if (uploadGate.blocked) { toast.error(uploadGate.reason ?? "Không thể tải lên."); if (fileInputRef.current) fileInputRef.current.value = ""; return; }

    setUploading(true);
    const file = files[0];
    const draft: MediaItem = {
      id: temporaryAdminId(),
      url: "",
      mime_type: file.type,
      size_bytes: file.size,
      alt_text: file.name,
      created_at: new Date().toISOString(),
    };

    try {
      await mutateMedia(
        draft.id,
        insertAdminRow(draft),
        async () => {
          const upload = await compressImageForUpload(file);
          const reason = storageUploadReason(entitlements, upload.size);
          if (reason) throw new Error(reason);
          const formData = new FormData();
          formData.append("file", upload);
          formData.append("alt_text", file.name);
          return api.post("/admin/media", formData, {
            headers: { "Content-Type": "multipart/form-data" },
          });
        },
        (response) => {
          const saved = unwrapEntity<MediaItem>(response.data);
          return saved ? insertAdminRow(saved) : undefined;
        },
      );
      toast.success("Tải lên tệp tin thành công!");
    } catch (err: unknown) {
      toast.error(
        (err as { response?: { data?: { message?: string } } }).response?.data
          ?.message || (err instanceof Error ? err.message : "Lỗi tải lên tệp"),
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const openRename = (media: MediaItem) => {
    setRenameTarget(media);
    reset({ altText: media.alt_text ?? "" });
  };

  const closeRename = () => {
    if (renaming) return;
    setRenameTarget(null);
  };

  const handleRename = async (values: MediaRenameFormValues) => {
    if (!renameTarget || renaming) return;
    setRenaming(true);

    const media = renameTarget;
    const payload = buildMediaRenamePayload(values);

    try {
      const preview = updateAdminRow<MediaItem>(media.id, (row) => ({
        ...row,
        alt_text: payload.alt_text,
      }));
      await mutateMedia(
        media.id,
        preview,
        () => api.put(`/admin/media/${media.id}`, payload),
        (response) => {
          const saved = unwrapEntity<MediaItem>(response.data);
          return saved
            ? updateAdminRow(media.id, (row: MediaItem) => ({
                ...row,
                ...saved,
              }))
            : undefined;
        },
      );
      toast.success("Đã cập nhật tên ảnh");
      setRenameTarget(null);
    } catch (err: unknown) {
      const data = (
        err as {
          response?: {
            data?: {
              message?: string;
              errors?: Record<string, string[] | string>;
            };
          };
        }
      ).response?.data;
      const altMessage = data?.errors?.alt_text;
      if (altMessage) {
        setError("altText", {
          type: "server",
          message: Array.isArray(altMessage) ? altMessage[0] : altMessage,
        });
      }
      toast.error(data?.message || "Không cập nhật được media");
    } finally {
      setRenaming(false);
    }
  };

  const handleDelete = async (media: MediaItem) => {
    if (!window.confirm("Xóa ảnh này? Không thể hoàn tác.")) return;

    try {
      await mutateMedia(
        media.id,
        removeAdminRow(media.id),
        () => api.delete(`/admin/media/${media.id}`),
      );
      toast.success("Đã xóa media");
    } catch (err: unknown) {
      const message = (
        err as { response?: { data?: { message?: string } } }
      ).response?.data?.message;
      toast.error(message || "Không xóa được media");
    }
  };

  const copyUrl = (url: string, id: number) => {
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    toast.success("Đã sao chép liên kết ảnh");
    setTimeout(() => setCopiedId(null), 2000);
  };

  return {
    entitlements, uploadGate,
    uploading,
    copiedId,
    renameTarget,
    renaming,
    fileInputRef,
    mediaList,
    isPending,
    loading,
    register,
    handleSubmit,
    errors,
    handleFileUpload,
    openRename,
    closeRename,
    handleRename,
    handleDelete,
    copyUrl,
  };
}
