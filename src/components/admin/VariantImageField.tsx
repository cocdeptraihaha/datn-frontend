"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ChangeEvent } from "react";

export { persistVariantImages, type VariantImageDraft } from "./variant-images";

const ACCEPTED = ["image/jpeg", "image/png", "image/webp"] as const;
const MIN_BYTES = 1;
const MAX_BYTES = 10 * 1024 * 1024;
const BTN = "rounded-md px-3 py-1.5 text-sm min-h-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]";
const PRIMARY = `${BTN} bg-[var(--app-primary)] font-medium text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)]`;
const OUTLINE = `${BTN} border border-[var(--app-border)] bg-[var(--app-card)] text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)]`;

export type VariantImageFieldProps = {
  sku: string;
  file?: File | null;
  currentUrl?: string;
  onChange: (file: File | null | undefined) => void;
  disabled?: boolean;
  canUpload?: boolean;
};

function BlobPreview({ file }: { file: File }) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (ref.current) ref.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={ref} alt="Ảnh xem trước" className="h-full w-full object-cover" />;
}

export default function VariantImageField({
  sku,
  file,
  currentUrl,
  onChange,
  disabled = false,
  canUpload = true,
}: VariantImageFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const removing = file === null;
  const pending = file instanceof File;
  const hasExisting = Boolean(currentUrl);
  const previewUrl = pending || removing ? undefined : currentUrl;
  const canRemove = !disabled && (pending || (file === undefined && hasExisting));

  const handleSelect = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0];
    event.target.value = "";
    if (!selected) return;
    if (!ACCEPTED.includes(selected.type as (typeof ACCEPTED)[number])) {
      setError("Chỉ hỗ trợ ảnh JPEG, PNG hoặc WebP.");
      return;
    }
    if (selected.size < MIN_BYTES || selected.size > MAX_BYTES) {
      setError("Ảnh phải có dữ liệu và không vượt quá 10 MB.");
      return;
    }
    setError("");
    onChange(selected);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-3">
        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-[var(--app-border)] bg-[var(--app-muted)]">
          {file instanceof File ? (
            <BlobPreview file={file} />
          ) : previewUrl ? (
            <Image src={previewUrl} alt={`Ảnh cho SKU ${sku}`} fill unoptimized className="object-cover" sizes="80px" />
          ) : (
            <span className="flex h-full w-full items-center justify-center px-1 text-center text-xs text-[var(--app-muted-foreground)]">
              {removing ? "Đã xoá" : "Chưa có ảnh"}
            </span>
          )}
        </div>
        <div className="relative flex flex-wrap gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            aria-label={`Tệp ảnh cho SKU ${sku}`}
            disabled={disabled || !canUpload}
            onChange={handleSelect}
          />
          {canUpload && !disabled ? (
            <button type="button" onClick={() => inputRef.current?.click()} className={PRIMARY}>
              {pending || hasExisting ? "Thay ảnh" : "Chọn ảnh"}
            </button>
          ) : null}
          {canRemove ? (
            <button type="button" onClick={() => onChange(hasExisting ? null : undefined)} className={OUTLINE}>
              Xoá ảnh
            </button>
          ) : null}
          {file !== undefined && !disabled ? (
            <button type="button" onClick={() => onChange(undefined)} className={OUTLINE}>
              Hoàn tác
            </button>
          ) : null}
        </div>
      </div>
      {error ? (
        <p role="alert" className="text-xs text-[var(--app-danger)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
