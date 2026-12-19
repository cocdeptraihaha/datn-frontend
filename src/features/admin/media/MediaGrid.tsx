"use client";

import Image from "next/image";
import {
  Check,
  Copy,
  File,
  Film,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Trash2,
} from "lucide-react";
import { formatFileSize, type MediaItem } from "./types";

export default function MediaGrid({
  mediaList,
  loading,
  isPending,
  copiedId,
  onOpenRename,
  onDelete,
  onCopy,
}: {
  mediaList: MediaItem[];
  loading: boolean;
  isPending: (id: number) => boolean;
  copiedId: number | null;
  onOpenRename: (media: MediaItem) => void;
  onDelete: (media: MediaItem) => void;
  onCopy: (url: string, id: number) => void;
}) {
  return (
    <div className="admin-card p-6">
      {loading && mediaList.length === 0 ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 text-[var(--app-accent-foreground)] animate-spin" />
        </div>
      ) : mediaList.length === 0 ? (
        <div className="text-center py-16 px-4">
          <ImageIcon className="h-12 w-12 text-[var(--app-muted-foreground)] mx-auto mb-3" />
          <p className="text-[var(--app-muted-foreground)] font-medium">
            Thư viện media trống
          </p>
          <p className="text-xs text-[var(--app-muted-foreground)] mt-1">
            Bấm &quot;Tải lên tệp mới&quot; để thêm ảnh đầu tiên vào kho lưu
            trữ.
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
                  <Loader2
                    className="h-6 w-6 animate-spin text-[var(--app-muted-foreground)]"
                    aria-label="Đang tải lên"
                  />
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
                    onClick={() => onOpenRename(media)}
                    disabled={isPending(media.id)}
                    className="p-1.5 rounded-md bg-[var(--app-card)] text-[var(--app-card-foreground)] hover:text-[var(--app-accent-foreground)] shadow-sm"
                    title="Đổi tên ảnh"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => onDelete(media)}
                    disabled={isPending(media.id)}
                    className="p-1.5 rounded-md bg-[var(--app-card)] text-[var(--app-card-foreground)] hover:text-[var(--app-danger)] shadow-sm"
                    title="Xóa ảnh"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <button
                  onClick={() => onCopy(media.url, media.id)}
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
                <div
                  className="font-medium text-[var(--app-card-foreground)] truncate"
                  title={media.alt_text}
                >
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
  );
}
