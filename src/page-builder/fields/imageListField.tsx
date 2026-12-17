"use client";

import { Trash2 } from "lucide-react";
import IconImageField from "./iconImageField";
import type { MediaValue } from "@/page-builder/types";

export type ImageListFieldProps = {
  value?: MediaValue[];
  onChange: (value: MediaValue[]) => void;
  readOnly?: boolean;
};

export default function ImageListField({ value, onChange, readOnly }: ImageListFieldProps) {
  const images = Array.isArray(value) ? value : [];

  const replace = (index: number, next: MediaValue | null) => {
    if (!next) {
      onChange(images.filter((_, itemIndex) => itemIndex !== index));
      return;
    }

    onChange(images.map((image, itemIndex) => (itemIndex === index ? next : image)));
  };

  return (
    <div className="space-y-2">
      {images.map((image, index) => (
        <div key={`${image.mediaId}-${index}`} className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-2">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--app-card-foreground)]">Ảnh {index + 1}</span>
            <button
              type="button"
              onClick={() => replace(index, null)}
              disabled={readOnly}
              aria-label={`Xóa ảnh ${index + 1}`}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--app-border)] text-[var(--app-muted-foreground)] hover:bg-[var(--app-accent)] hover:text-[var(--app-accent-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
          <IconImageField value={image} onChange={(next) => replace(index, next)} readOnly={readOnly} />
        </div>
      ))}

      <div className="rounded-xl border border-dashed border-[var(--app-border)] bg-[var(--app-muted)] p-2">
        <p className="mb-1.5 text-xs font-semibold text-[var(--app-card-foreground)]">Thêm ảnh</p>
        <IconImageField
          key={`add-${images.length}`}
          value={null}
          onChange={(next) => {
            if (next) {
              onChange([...images, next]);
            }
          }}
          readOnly={readOnly}
        />
      </div>
    </div>
  );
}