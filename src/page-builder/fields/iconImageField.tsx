"use client";

import { useId, useState } from "react";
import Image from "next/image";
import { ImagePlus, Loader2, Upload, X } from "lucide-react";
import api from "@/lib/api";
import { compressImageForUpload } from "@/lib/image-compression";
import { unwrapData, unwrapList } from "@/lib/apiEnvelope";
import { useMerchantEntitlements, useRefreshMerchantEntitlements } from "@/features/admin/subscription/useMerchantEntitlements";
import { storageUploadReason } from "@/features/admin/subscription/merchant-entitlements";
import type { MediaValue } from "@/page-builder/types";

const MAX_ICON_BYTES = 2048 * 1024;
const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/webp"];

type MediaRow = {
  id: number;
  url: string;
  alt_text?: string | null;
  mime_type?: string | null;
  path?: string | null;
};

export type IconImageFieldProps = {
  value?: MediaValue | null;
  onChange: (value: MediaValue | null) => void;
  readOnly?: boolean;
};

const toMediaValue = (row: MediaRow, alt?: string): MediaValue => ({
  mediaId: row.id,
  alt: alt || row.alt_text || undefined,
  media: {
    url: row.url,
    alt_text: row.alt_text ?? null,
    mime_type: row.mime_type ?? null,
  },
});
export default function IconImageField({ value, onChange, readOnly }: IconImageFieldProps) {
  const inputId = useId();
  const entitlements = useMerchantEntitlements(!readOnly);
  const refreshQuota = useRefreshMerchantEntitlements();
  const mediaGate = entitlements.gate("storage_mb", "media.upload");
  const [uploading, setUploading] = useState(false);
  const [loadingLibrary, setLoadingLibrary] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [library, setLibrary] = useState<MediaRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadLibrary = async () => {
    if (libraryOpen) {
      setLibraryOpen(false);
      return;
    }

    setLibraryOpen(true);
    if (library) {
      return;
    }

    setLoadingLibrary(true);
    setError(null);
    try {
      const res = await api.get("/admin/media", { params: { per_page: 100 } });
      const rows = unwrapList<MediaRow>(res.data);
      setLibrary(rows.filter((row) => ACCEPTED_TYPES.includes(row.mime_type ?? "")));
    } catch (err) {
      console.error("[icon-library]", err);
      setError("Không tải được thư viện ảnh. Kiểm tra quyền media và thử lại.");
    } finally {
      setLoadingLibrary(false);
    }
  };
  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    if (readOnly || mediaGate.blocked) { setError(mediaGate.reason ?? "Không thể tải ảnh."); input.value = ""; return; }

    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError("Chỉ hỗ trợ ảnh PNG, JPEG hoặc WebP.");
      input.value = "";
      return;
    }

    setUploading(true);
    setError(null);
    try {
      const upload = await compressImageForUpload(file);
      if (upload.size > MAX_ICON_BYTES) {
        setError("Ảnh icon tối đa 2 MiB.");
        return;
      }

      const reason = storageUploadReason(entitlements, upload.size);
      if (reason) { setError(reason); return; }
      const form = new FormData();
      form.append("file", upload);
      form.append("purpose", "site_icon");
      form.append("alt_text", value?.alt || file.name);

      const res = await api.post("/admin/media", form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const row = unwrapData<MediaRow>(res.data);
      if (!row?.id || !row.url) {
        throw new Error("Phản hồi media không hợp lệ");
      }

      onChange(toMediaValue(row, value?.alt));
      void refreshQuota();
    } catch (err) {
      console.error("[icon-upload]", err);
      setError("Tải ảnh thất bại. Giá trị trước đó vẫn được giữ.");
    } finally {
      setUploading(false);
      input.value = "";
    }
  };

  const updateAlt = (alt: string) => {
    if (!value) {
      return;
    }

    onChange({
      ...value,
      alt,
      media: value.media ? { ...value.media, alt_text: alt } : value.media,
    });
  };
  const previewUrl = value?.media?.url;
  const buttonClass =
    "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-2.5 py-1.5 text-xs font-medium text-[var(--app-card-foreground)] transition-colors hover:bg-[var(--app-accent)] hover:text-[var(--app-accent-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--app-border)] bg-[var(--app-muted)] text-[var(--app-muted-foreground)]">
          {previewUrl ? (
            <Image src={previewUrl} alt={value?.alt || "Icon"} fill unoptimized sizes="56px" className="object-contain p-1" />
          ) : (
            <ImagePlus className="h-5 w-5" />
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          <label htmlFor={inputId} className={buttonClass}>
            {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
            {uploading ? "Đang tải..." : "Tải ảnh"}
            <input
              id={inputId}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFile}
              disabled={readOnly || uploading || mediaGate.blocked}
              className="sr-only"
            />
          </label>

          <button type="button" onClick={loadLibrary} disabled={readOnly} className={buttonClass}>
            {loadingLibrary ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />}
            Chọn từ thư viện
          </button>

          {value ? (
            <button type="button" onClick={() => onChange(null)} disabled={readOnly} className={buttonClass}>
              <X className="h-3.5 w-3.5" />
              Dùng icon mặc định
            </button>
          ) : null}
        </div>
      </div>
      {previewUrl ? (
        <label className="block text-xs text-[var(--app-card-foreground)]">
          Mô tả ảnh (alt)
          <input
            type="text"
            value={value?.alt ?? ""}
            onChange={(event) => updateAlt(event.target.value)}
            disabled={readOnly}
            placeholder="Mô tả ngắn cho ảnh icon"
            className="mt-1 w-full rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-2.5 py-1.5 text-xs text-[var(--app-card-foreground)] outline-none placeholder:text-[var(--app-muted-foreground)] focus:border-[var(--app-primary)] focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:bg-[var(--app-muted)] disabled:text-[var(--app-muted-foreground)]"
          />
        </label>
      ) : (
        <p className="text-xs text-[var(--app-muted-foreground)]">
          Đang dùng biểu tượng mặc định. Tải ảnh hoặc chọn từ thư viện để thay thế.
        </p>
      )}

      {!readOnly && mediaGate.reason ? <p className="text-xs text-[var(--app-muted-foreground)]">{mediaGate.reason}</p> : null}

      {error ? (
        <p role="alert" className="rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-2.5 py-1.5 text-xs text-[var(--app-danger)]">
          {error}
        </p>
      ) : null}

      {libraryOpen ? (
        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-muted)] p-2">
          {loadingLibrary ? (
            <div className="flex items-center justify-center py-6 text-[var(--app-muted-foreground)]">
              <Loader2 className="h-4 w-4 animate-spin" />
            </div>
          ) : (library ?? []).length === 0 ? (
            <p className="py-4 text-center text-xs text-[var(--app-muted-foreground)]">Thư viện chưa có ảnh phù hợp.</p>
          ) : (
            <div className="grid max-h-56 grid-cols-4 gap-2 overflow-y-auto sm:grid-cols-6">
              {(library ?? []).map((row) => (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => {
                    onChange(toMediaValue(row, value?.alt));
                    setLibraryOpen(false);
                  }}
                  className="group relative aspect-square overflow-hidden rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
                  title={row.alt_text || row.path || `Media #${row.id}`}
                >
                  <Image src={row.url} alt={row.alt_text || ""} fill unoptimized sizes="64px" className="object-contain p-1.5" />
                </button>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}