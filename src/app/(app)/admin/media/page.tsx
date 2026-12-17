"use client";

import { useEffect, useState, useRef } from "react";
import {
  UploadCloud,
  Image as ImageIcon,
  Loader2,
  Copy,
  Check,
  Film,
  File,
  Pencil,
  Trash2,
} from "lucide-react";
import api from "@/lib/api";
import { compressImageForUpload } from "@/lib/image-compression";
import { useAdminListQuery } from "@/lib/queries";
import { unwrapEntity } from "@/lib/apiEnvelope";
import { insertAdminRow, removeAdminRow, temporaryAdminId, updateAdminRow, useAdminListMutation, useOptimisticAdminRows } from "@/lib/admin-list-mutations";
import { toast } from "sonner";
import Image from "next/image";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import FormFieldError from "@/components/admin/FormFieldError";
import {
  buildMediaRenamePayload,
  mediaRenameSchema,
  type MediaRenameFormValues,
} from "@/lib/media-form-schema";

interface MediaItem {
  id: number;
  url: string;
  mime_type: string;
  size_bytes: number;
  alt_text?: string;
  created_at: string;
}

export default function AdminMediaPage() {
  const [uploading, setUploading] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [renameTarget, setRenameTarget] = useState<MediaItem | null>(null);
  const [renaming, setRenaming] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const mediaQuery = useAdminListQuery("media");
  const mutateMedia = useAdminListMutation<MediaItem>("media", true);
  const { rows: mediaList, isPending } = useOptimisticAdminRows<MediaItem>("media", mediaQuery.data);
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
      await mutateMedia(draft.id, insertAdminRow(draft), async () => {
        const upload = await compressImageForUpload(file);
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
      });
      toast.success("Tải lên tệp tin thành công!");
    } catch (err: unknown) {
      toast.error((err as { response?: { data?: { message?: string } } }).response?.data?.message || "Lỗi tải lên tệp");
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
      const preview = updateAdminRow<MediaItem>(media.id, (row) => ({ ...row, alt_text: payload.alt_text }));
      await mutateMedia(media.id, preview, () => api.put(`/admin/media/${media.id}`, payload), (response) => {
        const saved = unwrapEntity<MediaItem>(response.data);
        return saved ? updateAdminRow(media.id, (row: MediaItem) => ({ ...row, ...saved })) : undefined;
      });
      toast.success("Đã cập nhật tên ảnh");
      setRenameTarget(null);
    } catch (err: unknown) {
      // Keep the dialog open with the entered value so a 422 can be corrected.
      const data = (err as {
        response?: { data?: { message?: string; errors?: Record<string, string[] | string> } };
      }).response?.data;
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
      await mutateMedia(media.id, removeAdminRow(media.id), () => api.delete(`/admin/media/${media.id}`));
      toast.success("Đã xóa media");
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      toast.error(message || "Không xóa được media");
    }
  };

  const copyUrl = (url: string, id: number) => {
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    toast.success("Đã sao chép liên kết ảnh");
    setTimeout(() => setCopiedId(null), 2000);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-[var(--app-card-foreground)]">Thư viện Media</h1>
          <p className="text-sm text-[var(--app-muted-foreground)] mt-1">
            Quản lý toàn bộ hình ảnh sản phẩm, banner và tệp đính kèm của cửa hàng.
          </p>
        </div>
        <div>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            accept="image/jpeg,image/png,image/webp,image/svg+xml,video/mp4"
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--app-primary)] hover:bg-[var(--app-primary-hover)] text-[var(--app-primary-foreground)] text-sm font-semibold rounded-lg shadow-sm transition-colors disabled:opacity-50"
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <UploadCloud className="h-4 w-4" />
            )}
            Tải lên tệp mới
          </button>
        </div>
      </div>

      <div className="admin-card p-6">
        {loading && mediaList.length === 0 ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-8 w-8 text-[var(--app-accent-foreground)] animate-spin" />
          </div>
        ) : mediaList.length === 0 ? (
          <div className="text-center py-16 px-4">
            <ImageIcon className="h-12 w-12 text-[var(--app-muted-foreground)] mx-auto mb-3" />
            <p className="text-[var(--app-muted-foreground)] font-medium">Thư viện media trống</p>
            <p className="text-xs text-[var(--app-muted-foreground)] mt-1">
              Bấm &quot;Tải lên tệp mới&quot; để thêm ảnh đầu tiên vào kho lưu trữ.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {mediaList.map((media) => (
              <div
                key={media.id}
                aria-busy={isPending(media.id)}
                className="group relative rounded-lg border border-[var(--app-border)] bg-[var(--app-muted)] overflow-hidden flex flex-col justify-between hover:shadow-md transition-shadow"
              >
                <div className="aspect-square w-full overflow-hidden bg-[var(--app-muted)] flex items-center justify-center relative">
                  {!media.url ? (
                    <Loader2 className="h-6 w-6 animate-spin text-[var(--app-muted-foreground)]" aria-label="Đang tải lên" />
                  ) : media.mime_type?.startsWith("image") ? (
                    <Image
                      src={media.url}
                      alt={media.alt_text || "Media"}
                      fill
                      sizes="(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 16vw"
                      className="object-cover group-hover:scale-105 transition-transform"
                    />
                  ) : media.mime_type?.startsWith("video") ? (
                    <Film className="h-8 w-8 text-[var(--app-muted-foreground)]" />
                  ) : (
                    <File className="h-8 w-8 text-[var(--app-muted-foreground)]" />
                  )}

                  <div className="absolute top-2 left-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => openRename(media)}
                      disabled={isPending(media.id)}
                      className="p-1.5 rounded-md bg-[var(--app-card)] text-[var(--app-card-foreground)] hover:text-[var(--app-accent-foreground)] shadow-sm"
                      title="Đổi tên ảnh"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(media)}
                      disabled={isPending(media.id)}
                      className="p-1.5 rounded-md bg-[var(--app-card)] text-[var(--app-card-foreground)] hover:text-[var(--app-danger)] shadow-sm"
                      title="Xóa ảnh"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Copy link overlay button */}
                  <button
                    onClick={() => copyUrl(media.url, media.id)}
                    disabled={isPending(media.id)}
                    className="absolute top-2 right-2 p-1.5 rounded-md bg-[var(--app-card)] text-[var(--app-card-foreground)] hover:text-[var(--app-accent-foreground)] shadow-sm opacity-0 group-hover:opacity-100 transition-opacity"
                    title="Sao chép URL"
                  >
                    {copiedId === media.id ? (
                      <Check className="h-3.5 w-3.5 text-[var(--app-accent-foreground)]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                <div className="p-2 text-[11px] bg-[var(--app-card)] border-t border-[var(--app-border)]">
                  <div className="font-medium text-[var(--app-card-foreground)] truncate" title={media.alt_text}>
                    {media.alt_text || "Không có tên"}
                  </div>
                  <div className="text-[var(--app-muted-foreground)] mt-0.5">
                    {formatFileSize(media.size_bytes)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Dialog
        open={renameTarget !== null}
        onOpenChange={(open) => {
          if (!open) closeRename();
        }}
      >
        <DialogContent className="sm:max-w-[420px]">
          <form onSubmit={handleSubmit(handleRename)} noValidate>
            <DialogHeader>
              <DialogTitle>Đổi tên ảnh</DialogTitle>
              <DialogDescription>
                Cập nhật tên hiển thị (alt text) cho tệp media đã chọn.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-2 py-4">
              <label htmlFor="media-alt-text" className="text-sm font-medium">
                Tên ảnh
              </label>
              <Input
                id="media-alt-text"
                aria-invalid={errors.altText ? true : undefined}
                aria-describedby={errors.altText ? "media-alt-text-error" : undefined}
                {...register("altText")}
              />
              <FormFieldError id="media-alt-text-error" message={errors.altText?.message} />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={closeRename}
                disabled={renaming}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={renaming}>
                {renaming ? "Đang lưu..." : "Lưu tên"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
