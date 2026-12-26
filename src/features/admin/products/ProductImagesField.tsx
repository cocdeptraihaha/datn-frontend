"use client";

import type { RefObject } from "react";
import { Loader2, UploadCloud } from "lucide-react";

export const PRODUCT_IMAGE_ACCEPT = "image/jpeg,image/png,image/webp";
export const MAX_PRODUCT_IMAGES = 8;

export default function ProductImagesField({
  children,
  canAdd,
  busy = false,
  disabled = false,
  busyLabel = "Đang tải",
  addLabel = "Chọn ảnh",
  hint,
  inputRef,
  onFilesChange,
}: {
  children: React.ReactNode;
  canAdd?: boolean;
  busy?: boolean;
  disabled?: boolean;
  busyLabel?: string;
  addLabel?: string;
  hint: string;
  inputRef: RefObject<HTMLInputElement | null>;
  onFilesChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  const showUpload = canAdd ?? true;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {children}
        {showUpload ? (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy || disabled}
            className="flex h-24 w-24 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-[var(--app-input)] bg-[var(--app-muted)] text-[var(--app-muted-foreground)] hover:border-[var(--app-focus)] hover:text-[var(--app-accent-foreground)] disabled:opacity-50"
          >
            {busy ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <UploadCloud className="h-5 w-5" />
            )}
            <span className="text-xs">{busy ? busyLabel : addLabel}</span>
          </button>
        ) : null}
      </div>
      <p className="mt-2 text-xs text-[var(--app-muted-foreground)]">{hint}</p>
      <input
        ref={inputRef}
        type="file"
        accept={PRODUCT_IMAGE_ACCEPT}
        multiple
        disabled={busy || disabled}
        onChange={(event) => { if (!busy && !disabled) onFilesChange(event); }}
        className="hidden"
      />
    </div>
  );
}
